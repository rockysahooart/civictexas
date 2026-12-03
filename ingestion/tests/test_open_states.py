"""Open States parsing and matching. Person and API payloads here are SYNTHETIC,
shaped like the published formats (github.com/openstates/people, v3.openstates.org)."""
from datetime import date

import pytest

from civictexas_ingest.fetch import Fetcher
from civictexas_ingest.providers.open_states import (FloorVote, MemberVote, OpenStatesVotes, PersonTerm, legislature_for, legislature_start,
                                                     legislatures_served, match_member, parse_bill_votes,
                                                     parse_person, session_identifier)

PERSON = """
id: ocd-person/aaaa
name: Vince Perez
given_name: Vince
family_name: Perez
party:
- name: Democratic
roles:
- start_date: 2023-01-10
  end_date: 2025-01-13
  type: lower
  jurisdiction: ocd-jurisdiction/country:us/state:tx/government
  district: '77'
- start_date: 2025-01-14
  type: lower
  jurisdiction: ocd-jurisdiction/country:us/state:tx/government
  district: '77'
other_names:
- name: Perez, Vince
"""


def term(name, family, given, chamber="house", district="1", others=(), pid=None):
    return PersonTerm(person_id=pid or f"ocd-person/{name}", full_name=name, family_name=family, given_name=given,
                      other_names=list(others), chamber=chamber, district=district, party="X", legislature_number=89)


def test_legislature_calendar():
    assert legislature_start(89) == date(2025, 1, 14)
    assert legislature_start(90) == date(2027, 1, 12)
    assert legislature_for(date(2025, 1, 14)) == 89
    assert legislature_for(date(2025, 1, 13)) == 88
    assert legislature_for(date(2026, 12, 3)) == 89
    assert legislature_for(date(2027, 1, 12)) == 90
    # Future Legislatures are never assumed.
    assert legislatures_served(date(2025, 1, 14), None, today=date(2026, 12, 3)) == [89]
    assert legislatures_served(date(2023, 1, 10), None, today=date(2027, 2, 1)) == [88, 89, 90]


def test_parse_person_terms_per_legislature():
    terms = parse_person(PERSON, today=date(2026, 12, 3))
    assert [(t.legislature_number, t.district, t.party) for t in terms] == [(88, "77", "Democratic"), (89, "77", "Democratic")]
    with pytest.raises(ValueError):
        parse_person("name: no id")


def test_matching_real_ambiguity_cases():
    # Names below mirror real 89th Legislature cases.
    cody = term("Cody Harris", "Harris", "Cody", district="8")
    caroline = term("Caroline Harris Davila", "Harris Davila", "Caroline", district="52", others=["Harris, C."])
    vince = term("Vince Perez", "Perez", "Vince", district="77")
    mary = term("Mary Ann Perez", "Perez", "Mary Ann", district="144")
    cecil = term("Cecil Bell", "Bell", "Cecil")
    keith = term("Keith Bell", "Bell", "Keith")
    chuy = term("Juan Chuy Hinojosa", "Hinojosa", "Juan", chamber="senate")
    adam = term("Adam Hinojosa", "Hinojosa", "Adam", chamber="senate")
    pool = [cody, caroline, vince, mary, cecil, keith, chuy, adam]
    assert match_member("Harris", "house", pool) is cody                    # exact surname beats alternate name
    assert match_member("Harris Davila", "house", pool) is caroline
    assert match_member("Perez, Vincent", "house", pool) is vince           # nickname prefix
    assert match_member("Perez, Mary Ann", "house", pool) is mary
    assert match_member("Bell, Cecil", "house", pool) is cecil
    assert match_member('Hinojosa, Juan "Chuy"', "senate", pool) is chuy
    assert match_member("Perez", "house", pool) is None                     # ambiguous: no guess
    assert match_member("Bell", "senate", pool) is None                     # wrong chamber
    assert match_member("González, Jessica", "house", [term("Jessica Gonzalez", "González", "Jessica")]) is not None


VOTES = {
    "votes": [
        {"id": "ocd-vote/1", "motion_text": "passage", "start_date": "2025-04-17", "result": "pass",
         "organization": {"classification": "lower"},
         "counts": [{"option": "yes", "value": 2}, {"option": "no", "value": 1}, {"option": "absent", "value": 1}],
         "votes": [{"option": "yes", "voter_name": "Bell, Cecil", "voter": {"id": "ocd-person/c"}},
                   {"option": "yes", "voter_name": "Harris", "voter": None},
                   {"option": "no", "voter_name": "Perez, Mary Ann", "voter": {"id": "ocd-person/m"}},
                   {"option": "absent", "voter_name": "Bonnen", "voter": None}],
         "sources": [{"url": "https://journals.house.texas.gov/example"}]},
        {"id": "ocd-vote/2", "motion_text": "", "organization": {"classification": "committee"}, "votes": []},
    ]
}


def test_parse_bill_votes():
    votes = parse_bill_votes(VOTES)
    assert len(votes) == 1                                                  # committee events ignored
    v = votes[0]
    assert (v.source_ref, v.chamber, str(v.vote_date), v.result) == ("openstates:ocd-vote/1", "house", "2025-04-17", "pass")
    assert v.counts == {"yea": 2, "nay": 1, "absent": 1}
    assert [(m.voter_name, m.choice) for m in v.member_votes][2] == ("Perez, Mary Ann", "nay")
    # Open States: '88' for the 88th regular session, '89R' from the 89th on; called sessions unchanged.
    assert [session_identifier(s) for s in ("88R", "89R", "90R", "891", "883")] == ["88", "89R", "90R", "891", "883"]


def test_api_key_is_sent_as_header_not_url():
    seen = {}

    def opener(url, timeout, headers=None):
        seen["url"], seen["headers"] = url, headers
        return b'{"votes": []}'

    fetcher = Fetcher(min_interval=0, opener=opener, headers={"X-API-KEY": "secret-key"})
    OpenStatesVotes(fetcher, "secret-key").bill_votes("89R", "HB 2")
    assert seen["url"] == "https://v3.openstates.org/bills/tx/89R/HB%202?include=votes"
    assert "secret-key" not in seen["url"] and seen["headers"]["X-API-KEY"] == "secret-key"
    with pytest.raises(RuntimeError):
        OpenStatesVotes(Fetcher(min_interval=0), "secret-key")             # key must travel as a header


def _http_error(code, retry_after=None):
    import email.message
    import urllib.error
    headers = email.message.Message()
    if retry_after is not None:
        headers["Retry-After"] = retry_after
    return urllib.error.HTTPError("https://v3.openstates.org/x", code, "err", headers, None)


def test_429_waits_for_retry_after_then_succeeds():
    sleeps, calls = [], []

    def opener(url, timeout, headers=None):
        calls.append(url)
        if len(calls) == 1:
            raise _http_error(429, "30")
        return b"{}"

    fetcher = Fetcher(min_interval=0, opener=opener, sleep=sleeps.append, headers={"X-API-KEY": "k"})
    assert fetcher.get("https://v3.openstates.org/x") == b"{}"
    assert len(calls) == 2 and max(sleeps) >= 30


def test_429_that_persists_raises_rate_limited_and_retry_after_is_capped():
    from civictexas_ingest.fetch import MAX_RETRY_AFTER_SECONDS, RateLimitedError
    sleeps = []

    def opener(url, timeout, headers=None):
        raise _http_error(429, "999999")

    fetcher = Fetcher(min_interval=0, max_retries=2, opener=opener, sleep=sleeps.append, headers={"X-API-KEY": "k"})
    with pytest.raises(RateLimitedError) as caught:
        fetcher.get("https://v3.openstates.org/x")
    assert caught.value.status == 429 and len(sleeps) == 2 and max(sleeps) <= MAX_RETRY_AFTER_SECONDS + 1
    assert "k" not in str(caught.value).replace("https://v3.openstates.org/x", "")   # key never in errors


def test_auth_failure_is_permanent_and_keeps_status():
    from civictexas_ingest.fetch import PermanentFetchError

    def opener(url, timeout, headers=None):
        raise _http_error(401)

    with pytest.raises(PermanentFetchError) as caught:
        Fetcher(min_interval=0, opener=opener, headers={"X-API-KEY": "secret-key"}).get("https://v3.openstates.org/x")
    assert caught.value.status == 401 and "secret-key" not in str(caught.value)


def test_check_vote_conflicts_duplicates_and_totals():
    from civictexas_ingest.enrich import check_vote
    vote = FloorVote("openstates:v", "house", None, "passage", "pass", {"yea": 2, "nay": 1, "excused": 1}, [
        MemberVote("Able", None, "yea"), MemberVote("Able", None, "yea"),           # duplicate, same choice
        MemberVote("Baker", None, "yea"), MemberVote("Baker", None, "nay"),         # conflict
        MemberVote("Cole", None, "nay"), MemberVote("Diaz", None, "excused"),
    ])
    records, warnings = check_vote(vote)
    assert [(r.voter_name, r.choice) for r in records] == [("Able", "yea"), ("Cole", "nay"), ("Diaz", "excused")]
    assert any("conflicting choices for Baker" in w for w in warnings)
    assert any(w.startswith("yea: total 2 but 1 names") for w in warnings)
    clean = FloorVote("openstates:w", "house", None, "passage", "pass", {"yea": 1, "absent": 1},
                      [MemberVote("Able", None, "yea"), MemberVote("Cole", None, "absent")])
    assert check_vote(clean)[1] == []
    assert "no totals published" in check_vote(FloorVote("openstates:z", "house", None, "x", None, {}, []))[1]
