"""House Journal record votes: parsing real journal excerpts and locating day files."""
import re
from datetime import date
from pathlib import Path

from civictexas_ingest.fetch import Fetcher, PermanentFetchError
from civictexas_ingest.journal_votes import HouseNames
from civictexas_ingest.providers.house_journal import (HouseJournal, JournalVote, day_url, parse_record_votes,
                                                       title_date)

OFFICIAL = Path(__file__).parent / "fixtures" / "official"


def _read(name):
    return (OFFICIAL / name).read_text(encoding="utf-8")


def test_hb2_final_passage_matches_the_journal():
    # Journal of the House, 46th Day (April 17, 2025): HB 2 passed by Record 303.
    votes = parse_record_votes(_read("89RDAY46_excerpt.HTM"))
    v = votes[303]
    assert (v.yeas, v.nays, v.present_not_voting, v.absent) == (142, 5, 0, 3)
    assert v.lists["nay"] == ["Cain", "Harrison", "Lowe", "Money", "Olcott"]
    assert v.lists["excused"] == ["Jones, V.", "Morales Shaw"] and v.lists["absent"] == ["Kerwin"]
    names = [n for names in parse_record_votes(_read("89RDAY45_excerpt.HTM"))[230].lists.values() for n in names]
    assert not [n for n in names if re.fullmatch(r".+, [A-Z]", n)]        # "Davis, A." keeps its period at list end
    assert v.lists["yea"][0] == "Mr. Speaker"                     # "(C)" (presiding) is removed
    assert "Bell, C." in v.lists["yea"] and "Rodríguez Ramos" in v.lists["yea"]   # entities decoded
    assert len(v.lists["yea"]) == 142 and v.problems() == []
    assert "HB 2 was passed" in v.motion_text
    assert title_date(_read("89RDAY46_excerpt.HTM")) == date(2025, 4, 17)


def test_committee_meeting_absences_and_present_not_voting():
    votes = parse_record_votes(_read("89RDAY45_excerpt.HTM"))
    v = votes[230]
    assert (v.yeas, v.nays, v.present_not_voting) == (113, 21, 1)
    assert len(v.lists["present_not_voting"]) == 1
    # "Absent, Excused" and "Absent, Excused, Committee Meeting" are both excused absences.
    assert len(v.lists["excused"]) == 8 and len(v.lists["absent"]) == 7 and v.absent == 15
    assert v.problems() == []
    assert (votes[240].yeas, votes[240].nays, votes[240].absent) == (144, 4, 2)   # HB 2 to engrossment


def test_verified_tie_vote_after_midnight_is_in_the_previous_day_file():
    votes = parse_record_votes(_read("89RDAY42_excerpt.HTM"))
    assert (votes[143].yeas, votes[143].nays) == (72, 72)        # a verified tie on SB 1
    assert title_date(_read("89RDAY42_excerpt.HTM")) == date(2025, 4, 10)   # TLC dates RV#143 April 11


def test_lists_that_do_not_add_up_are_flagged():
    v = JournalVote(1, 3, 1, 0, "x", {"yea": ["A", "B"], "nay": ["C"]})
    assert v.problems() == ["yea: journal total 3 but 2 names listed"]
    dup = JournalVote(2, 1, 1, 0, "x", {"yea": ["A"], "nay": ["A"]})
    assert "a name appears in more than one list" in dup.problems()


def test_names_resolve_only_when_unique():
    names = HouseNames([("1", "Bell, Cecil"), ("2", "Bell, Keith"), ("3", "Harris"), ("4", "Harris Davila"),
                        ("5", "González, Jessica"), ("6", "Garcia, Josey"), ("7", "Garcia, Liz")])
    assert names.resolve("Bell, C.") == "1" and names.resolve("Bell, K.") == "2"
    assert names.resolve("Harris") == "3" and names.resolve("Harris Davila") == "4"
    assert names.resolve("González, J.") == "5" and names.resolve("Gonzalez, J.") == "5"
    assert names.resolve("Bell") is None                        # two Bells: never guess
    assert names.resolve("Mr. Speaker") is None and names.resolve("Alders") is None


class FakeDays:
    """Serves day files by number; days after `last` don't exist yet."""

    def __init__(self, dates, texts=None):
        self.dates, self.texts, self.requests = dates, texts or {}, []

    def opener(self, url, timeout, headers=None):
        self.requests.append(url)
        day = int(url.split("DAY")[1][:-len("FINAL.HTM")])
        if day not in self.dates:
            import urllib.error
            raise urllib.error.HTTPError(url, 404, "Not Found", None, None)
        body = self.texts.get(day, "")
        return (f"<html><head><title>{self.dates[day]:%A, %B %-d, %Y} &#x2014; Day</title></head>"
                f"<body>{body}</body></html>").encode()


def test_day_search_and_previous_day_fallback():
    record_143 = _read("89RDAY42_excerpt.HTM").split("<body>", 1)[1]
    days = FakeDays({40: date(2025, 4, 8), 41: date(2025, 4, 9), 42: date(2025, 4, 10), 43: date(2025, 4, 14)},
                    texts={42: record_143})
    journal = HouseJournal(Fetcher(min_interval=0, opener=days.opener), "89R", max_day=160)
    assert journal.find_day(date(2025, 4, 10)) == 42
    assert journal.find_day(date(2025, 4, 11)) == 42                      # no sitting that day: latest before
    vote, url = journal.find_vote(date(2025, 4, 11), 143)
    assert (vote.yeas, vote.nays) == (72, 72) and url == day_url("89R", 42)
    assert journal.find_vote(date(2025, 4, 14), 99999) is None
    assert len(days.requests) < 20                                        # cached, logarithmic


def test_day_search_in_a_session_with_few_published_days_is_cheap():
    days = FakeDays({1: date(2027, 1, 12), 2: date(2027, 1, 13)})
    journal = HouseJournal(Fetcher(min_interval=0, opener=days.opener), "90R", max_day=160)
    assert journal.find_day(date(2027, 1, 13)) == 2
    assert journal.find_day(date(2027, 2, 1)) == 2
    assert len(days.requests) <= 10
    assert day_url("90R", 2) == "https://journals.house.texas.gov/hjrnl/90r/html/90RDAY02FINAL.HTM"
