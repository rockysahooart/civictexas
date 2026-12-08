"""Calendar sources, parsed from saved copies of the real pages (tests/fixtures/calendar, fetched December 2026)."""
from datetime import date, time
from pathlib import Path

from civictexas_ingest.calendar_sources import (bill_identifiers, effective_date, history_effective_date,
                                                law_events, parse_committee_links, parse_enacted_report,
                                                parse_meeting_list, parse_notice, parse_sunset)

FIX = Path(__file__).parent / "fixtures" / "calendar"
NOTICE = "https://capitol.texas.gov/tlodocs/89R/schedules/html/{}.HTM"


def notice(name, **kw):
    return parse_notice((FIX / f"notice_{name}.htm").read_bytes(), NOTICE.format(name), **kw)


def test_interim_hearing_notice():
    e = notice("C4502026091510001")
    assert (e.id, e.kind, e.chamber, e.session_id) == ("tlo-89R-C4502026091510001", "hearing", "house", "89R")
    assert e.body == "House Committee on State Affairs"
    assert (e.starts_on, e.starts_at, e.meeting) == (date(2026, 9, 15), time(10, 0), "Public hearing")
    assert (e.location, e.chair) == ("JHR 140", "Rep. Ken King")
    assert e.status == "revised"
    # The interim charge is the agenda, joined back into whole sentences.
    assert e.agenda[0] == "The committee will meet to hear invited and public testimony on the following interim charge:"
    assert e.agenda[1].startswith("Protecting Minors on Online Gaming Platforms: Study")
    # How to take part, each with its link.
    links = {p["label"]: p["url"] for p in e.participation if "url" in p}
    assert links["Submit a comment online"] == "https://comments.house.texas.gov/home?c=c450"
    assert links["Register as a witness"] == "https://mytxlegis.capitol.texas.gov/HWRSPublic/About.aspx"
    assert "Watch the live broadcast" in links
    assert not any("public access" in a.lower() for a in e.agenda)


def test_senate_notice_keeps_charges_in_agenda_and_testimony_rules_in_participation():
    e = notice("C5402026072809001")
    assert (e.body, e.chamber, e.chair) == ("Senate Committee on Finance", "senate", "Senator Joan Huffman")
    assert any(a.startswith("Higher Education Transparency:") for a in e.agenda)
    texts = [p.get("text", "") for p in e.participation]
    assert "Public testimony is limited to 2 minutes." in texts
    assert not any("Higher Education" in t for t in texts)


def test_cancelled_notice():
    e = notice("C5402026090210001")
    assert e.status == "cancelled" and "CANCELED" in e.status_note
    assert e.starts_on == date(2026, 9, 2)


def test_listed_cancellation_wins_and_old_windows_1252_notice_parses():
    e = notice("C0102025032015001", listed_canceled=True)
    assert e.status == "cancelled"
    e = notice("C0102025032015001")
    assert e.body == "House Committee on Appropriations - S/C on Article II"
    assert (e.meeting, e.starts_at) == ("Formal meeting", time(15, 0))
    assert e.time_note == "or upon final adjourn./recess or bill referral if permission granted"
    assert e.location == "E1.030"


def test_meeting_lists():
    rows = parse_meeting_list((FIX / "meetings_by_committee_C540.html").read_text())
    assert rows[0].url == NOTICE.format("C5402026090210001") and rows[0].canceled
    assert rows[0].pdf_url.endswith("/schedules/pdf/C5402026090210001.PDF")
    assert not rows[1].canceled
    assert parse_meeting_list((FIX / "upcoming_house_empty.html").read_text()) == []


def test_committee_links():
    page = '<a href="MeetingsByCmte.aspx?Leg=89&Chamber=H&CmteCode=C450">State Affairs</a>' \
           '<a href="MeetingsByCmte.aspx?Leg=88&Chamber=H&CmteCode=C450">old</a>'
    assert parse_committee_links(page, "89") == [
        "https://capitol.texas.gov/Committees/MeetingsByCmte.aspx?Leg=89&Chamber=H&CmteCode=C450"]


def test_bill_identifiers():
    assert bill_identifiers(["H.B. 12 by Smith; SB 3 and HJR 4", "Senate Bill 3", "HB 0012"]) == ["HB 12", "SB 3", "HJR 4"]


def test_sunset_meetings_page():
    events = {e.id: e for e in parse_sunset((FIX / "sunset_meetings.html").read_text(), date(2026, 12, 7))}
    nxt = events["sunset-2026-12-15"]
    assert (nxt.starts_at, nxt.location, nxt.status) == (time(9, 0), "E1.036, Senate Finance Committee Room", "scheduled")
    assert nxt.meeting == "Public hearing and decisions"
    assert nxt.agenda[0].startswith("Hearing public testimony on: Texas Juvenile Justice Department; Texas Funeral")
    assert any(d["label"] == "See Full Agenda" for d in nxt.documents)
    # December 16 happens only if business is unfinished: conditional, in the Commission's own words.
    follow = events["sunset-2026-12-16"]
    assert follow.status == "conditional" and "ONLY if there is unfinished business" in follow.status_note
    # Recent meetings, with their documents.
    assert {"sunset-2026-12-02", "sunset-2026-12-03", "sunset-2026-08-12"} <= set(events)
    assert any(d["label"] == "Webcast" for d in events["sunset-2026-12-02"].documents)
    # The comment deadline: "Tuesday, December 8" read on December 7, 2026 is December 8, 2026, at 5 p.m.
    due = events["sunset-comments-2026-12-08"]
    assert (due.starts_at, due.meeting) == (time(17, 0), "Written comments due")
    # No tentative meetings are listed, so none are invented.
    assert not any(e.status == "tentative" for e in events.values())


def test_effective_dates_from_reports():
    laws = {l.identifier: l for l in parse_enacted_report((FIX / "signedbygov_89R_excerpt.htm").read_text(encoding="latin-1"))}
    assert effective_date(laws["HB 12"].last_action) == (date(2025, 9, 1), "stated")
    assert effective_date(laws["HB 22"].last_action) == (date(2026, 1, 1), "stated")
    assert effective_date(laws["SB 2774"].last_action) == (None, "remarks")
    assert effective_date(laws["SB 9"].last_action) == (None, "unknown")  # "See remarks": no date on the record
    assert effective_date("06/20/2025 E Effective immediately") == (date(2025, 6, 20), "immediately")
    assert effective_date("06/20/2025 E Effective in 90 days -- 9/1/25") == (date(2025, 9, 1), "stated")


def test_effective_date_from_history_remarks():
    xml = b"""<billhistory><actions><action><date>5/24/2025</date><description>Effective on . . . . . .</description>
      <comment>January 1, 2027</comment></action></actions></billhistory>"""  # SYNTHETIC, the shape of SB 2774's file
    assert history_effective_date(xml) == date(2027, 1, 1)


def test_law_events_group_by_day():
    laws = parse_enacted_report((FIX / "signedbygov_89R_excerpt.htm").read_text(encoding="latin-1"))
    dated = [(l, effective_date(l.last_action)[0], "stated") for l in laws if effective_date(l.last_action)[0]]
    events = law_events("89R", dated, known_session=True)
    assert [e.id for e in events] == ["laws-89R-2025-09-01", "laws-89R-2026-01-01"]
    assert events[0].bills[0]["identifier"] == "HB 12" and events[0].bills[0]["caption"].startswith("Relating to")
    assert law_events("892", dated, known_session=False)[0].session_id is None


def test_newer_report_layout():
    """Reports regenerated since 2026 use divs, not tables; the same fields are read."""
    laws = parse_enacted_report((FIX / "signedbygov_892_excerpt.htm").read_text())
    assert [l.identifier for l in laws] == ["HB 1", "HB 4", "HB 7"]
    assert laws[0].caption == "Relating to youth camp emergency plans and preparedness; authorizing penalties."
    assert effective_date(laws[0].last_action) == (date(2025, 9, 5), "immediately")
    assert effective_date(laws[1].last_action) == (None, "remarks")


def test_field_hearing_address_is_the_location():
    page = (b"<p>HOUSE OF REPRESENTATIVES</p><p>NOTICE OF PUBLIC HEARING</p><p>COMMITTEE: Agriculture &amp; Livestock</p>"
            b"<p>TIME &amp; DATE: 2:00 PM, Monday, October 6, 2025</p>"
            b"<p>PLACE: El Campo, Texas (see details below) CHAIR: Rep. Ryan Guillen</p>"
            b"<p>Public Access to Meeting Location at:</p><p>El Campo Civic Center</p><p>2350 N Mechanic St.</p>"
            b"<p>El Campo, TX 77437</p><p>The Committee will meet to hear invited testimony on:</p>"
            b"<p>New World Screwworm</p><p>For those persons who will be testifying, please see the clerk.</p>")  # the shape of C0202025100614001
    e = parse_notice(page, NOTICE.format("C0202025100614001"))
    assert e.location == "El Campo Civic Center, 2350 N Mechanic St., El Campo, TX 77437"
    assert e.agenda == ["The Committee will meet to hear invited testimony on:", "New World Screwworm"]
    assert e.participation == [{"text": "For those persons who will be testifying, please see the clerk."}]
