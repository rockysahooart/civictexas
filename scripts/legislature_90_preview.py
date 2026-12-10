#!/usr/bin/env python3
"""Build the 90th Legislature preview from the Secretary of State's 2026 returns.

    python3 scripts/legislature_90_preview.py SOS_RESULTS_HTML ROSTER_89_JSON

SOS_RESULTS_HTML is a saved copy of https://electionresults.sos.state.tx.us/results.html
(the November 3, 2026 general election). ROSTER_89_JSON is the 89th Legislature's member
terms ([{chamber, district, name, party}]), used only to name re-elected incumbents the way
the rest of the site does and to find senators whose seats weren't on the ballot.

Writes web/src/data/legislature-90-preview.json. Nothing here is certified: the Texas House
canvasses its members' returns on the first day of the session (January 12, 2027), and the
Senate does the same for its own. The preview therefore names a member-elect only where the
leading candidate's margin is at least 1% of the votes cast; closer races, and any race
named in RECOUNTS, are shown as "not yet confirmed" with no name or party.
"""
import hashlib
import html
import json
import re
import sys
import unicodedata
from pathlib import Path

SOURCE_URL = "https://electionresults.sos.state.tx.us/results.html"
CLOSE_MARGIN = 0.01

# Races with a reported recount. Each entry names its public source.
RECOUNTS = {
    ("house", 61): "https://communityimpact.com/mckinney/election/recount-underway-in-collin-county-for-texas-house-district-61-race-decided-by-7-votes/",
}

# Members seated during the 89th Legislature whom our 89th records don't show yet. Each names its source.
SEATED_MID_TERM = {
    ("senate", 9): {"name": "Taylor Rehmet", "party": "Democratic",
                    "source": "https://www.texastribune.org/2026/01/30/texas-senate-district-9-runoff-rehmet-wambsganss-special-election/"},
}

# Sitting senators whose seats weren't on the 2026 ballot but who won statewide office on
# the same returns, so their Senate seats are expected to open. Filled in from the returns
# by statewide_wins() below and checked by hand.
STATEWIDE_OFFICES = ["GOVERNOR", "LIEUTENANT GOVERNOR", "ATTORNEY GENERAL", "COMPTROLLER OF PUBLIC ACCOUNTS",
                     "COMMISSIONER OF THE GENERAL LAND OFFICE", "COMMISSIONER OF AGRICULTURE", "RAILROAD COMMISSIONER",
                     "U. S. SENATOR"]

PARTIES = {"REPUBLICAN": "Republican", "DEMOCRATIC": "Democratic", "LIBERTARIAN": "Libertarian", "GREEN": "Green",
           "INDEPENDENT": "Independent"}

ROW = re.compile(r'<td class="party">([^<]*)</td><td class="candidate">([^<]*)</td><td class="ballot">([^<]*)</td>')


def races(page: str):
    for m in re.finditer(r'<div class="election">([^<]+)</div><div class="polling">([^<]*)</div><div><table class="election">(.*?)</table>', page, re.S):
        title, polling, table = (html.unescape(x).strip() for x in m.groups())
        cands = []
        for party, name, votes in ROW.findall(table):
            name = html.unescape(name).strip()
            incumbent = name.endswith("(I)")
            cands.append({"party": PARTIES.get(html.unescape(party).strip().upper(), html.unescape(party).strip().title()),
                          "name": re.sub(r"\s*\(I\)$", "", name), "incumbent": incumbent,
                          "votes": int(votes.replace(",", "") or 0)})
        yield title, polling, sorted(cands, key=lambda c: -c["votes"])


def title_case(name: str) -> str:
    def word(w: str) -> str:
        w = w.lower()
        w = re.sub(r"(^|[-'’\"(])([a-zà-ÿ])", lambda m: m.group(1) + m.group(2).upper(), w)
        w = re.sub(r"^(Mc)([a-z])", lambda m: m.group(1) + m.group(2).upper(), w)
        if re.fullmatch(r"(ii|iii|iv|jr\.?|sr\.?)", w, re.I):
            w = w.upper() if w.lower() in ("ii", "iii", "iv") else w.capitalize()
        return w
    return " ".join(word(w) for w in name.split())


def surname_key(name: str) -> str:
    plain = unicodedata.normalize("NFKD", name).encode("ascii", "ignore").decode().lower()
    parts = [p for p in re.sub(r"[^a-z ]", " ", plain).split() if p not in ("jr", "sr", "ii", "iii", "iv")]
    return parts[-1] if parts else ""


def main(results_html: str, roster_json: str) -> None:
    raw = Path(results_html).read_bytes()
    page = raw.decode("utf-8", "replace")
    updated = re.search(r"\(Updated ([^)]+)\)", page)
    roster = json.loads(Path(roster_json).read_text())
    sitting = {(r["chamber"], int(r["district"])): r for r in roster if r.get("district")}

    seats, statewide = [], {}
    for title, polling, cands in races(page):
        m = re.fullmatch(r"STATE (REPRESENTATIVE DISTRICT|SENATOR, DISTRICT) (\d+)", title)
        if not m:
            if title.strip() in STATEWIDE_OFFICES and cands:
                statewide[title.strip()] = cands[0]
            continue
        chamber = "house" if m.group(1).startswith("REP") else "senate"
        district = int(m.group(2))
        total = sum(c["votes"] for c in cands)
        lead = cands[0] if cands else None
        margin = (lead["votes"] - cands[1]["votes"]) / total if len(cands) > 1 and total else 1.0
        prev = sitting.get((chamber, district))
        seat = {"chamber": chamber, "district": str(district), "previous": prev and {"name": prev["name"], "party": prev["party"]},
                "contested": len(cands) > 1, "reporting": polling.replace("Polling Locations Reporting:", "").strip()}
        if (chamber, district) in RECOUNTS:
            seat.update(status="unconfirmed", reason="recount", note_source=RECOUNTS[(chamber, district)])
        elif not lead or margin < CLOSE_MARGIN:
            seat.update(status="unconfirmed", reason="close")
        else:
            # The returns mark the incumbent "(I)". Re-elected members keep the name the rest of the site uses
            # when the 89th record is theirs (same surname); otherwise the ballot name.
            holder = SEATED_MID_TERM.get((chamber, district), prev)
            same = holder and surname_key(holder["name"]) == surname_key(lead["name"]) \
                and holder["name"][0].lower() == lead["name"][0].lower()
            if (chamber, district) in SEATED_MID_TERM:
                seat["seatedMidTerm"] = SEATED_MID_TERM[(chamber, district)]
            # The "(I)" mark in the returns isn't applied consistently, so a winner who is the seat's sitting member
            # by name counts as returning too.
            seat.update(status="returning" if lead["incumbent"] or same else "member_elect",
                        name=holder["name"] if same else title_case(lead["name"]), party=lead["party"])
        seats.append(seat)

    on_ballot = {(s["chamber"], int(s["district"])) for s in seats}
    winners = {surname_key(c["name"]): (office, c) for office, c in statewide.items()}
    for (chamber, district), prev in sorted(sitting.items()):
        if chamber != "senate" or (chamber, district) in on_ballot:
            continue
        seat = {"chamber": "senate", "district": str(district), "previous": {"name": prev["name"], "party": prev["party"]},
                "contested": False, "status": "continuing", "name": prev["name"], "party": prev["party"]}
        hit = winners.get(surname_key(prev["name"]))
        if hit and surname_key(hit[1]["name"].split()[0]) == surname_key(prev["name"].split()[0]):
            seat.update(status="opening", reason="statewide", office=title_case(hit[0]).replace("U. S.", "U.S."))
            del seat["name"], seat["party"]
        seats.append(seat)

    seats.sort(key=lambda s: (s["chamber"] != "house", int(s["district"])))
    out = {
        "legislature": 90,
        "source": {"label": "Texas Secretary of State, November 3, 2026 general election returns", "url": SOURCE_URL,
                   "updated": updated.group(1) if updated else None,
                   "sha256": hashlib.sha256(raw).hexdigest()},
        "closeMargin": CLOSE_MARGIN,
        "takesOffice": "2027-01-12",
        "seats": seats,
    }
    dest = Path(__file__).resolve().parent.parent / "web/src/data/legislature-90-preview.json"
    dest.parent.mkdir(parents=True, exist_ok=True)
    dest.write_text(json.dumps(out, indent=1, ensure_ascii=False) + "\n")
    from collections import Counter
    print(dest, Counter((s["chamber"], s["status"]) for s in seats))
    for s in seats:
        if s["status"] in ("unconfirmed", "opening"):
            print("  ", s["chamber"], s["district"], s["status"], s.get("reason"), s.get("office", ""))


if __name__ == "__main__":
    main(*sys.argv[1:3])
