import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

from civictexas_summarize.impact import population_ids, subject_matches, taxonomy  # noqa: E402
from civictexas_summarize.prompt import SYSTEM_PROMPT  # noqa: E402
from civictexas_summarize.schema import SchemaError, parse_summary  # noqa: E402
from civictexas_summarize.validate import reading_grade, validate_summary  # noqa: E402

import pytest  # noqa: E402

TEXT = """SECTION 1. Section 54.001, Education Code, is amended to read:
Sec. 54.001. A student whose family income is at or below 200 percent of the federal poverty level is exempt from tuition.
SECTION 2. A person who owns a residence homestead may receive an exemption.
SECTION 3. This Act takes effect September 1, 2027."""


def _summary(impacts):
    st = {"text": "The bill would waive tuition for some students.",
          "citations": [{"section": "SECTION 1", "quote": "is exempt from tuition"}]}
    return {"overview": st, "key_provisions": [st], "changes_to_existing_law": [], "exceptions_and_conditions": [],
            "affected_groups": [], "effective_dates": [], "fiscal_information": None, "uncertainties": [],
            "population_impacts": impacts}


def test_taxonomy_ids_are_unique_and_levels_known():
    ids = population_ids()
    assert len(ids) == len(set(ids))
    assert [lvl["id"] for lvl in taxonomy()["levels"]] == ["direct", "conditional", "indirect", "general",
                                                           "undetermined"]
    cats = {c["id"] for c in taxonomy()["categories"]}
    assert all(p["category"] in cats for p in taxonomy()["populations"])


def test_subject_codes_match_named_and_related():
    m = subject_matches(["Education--Higher--Tuition (I0233)", "HIGHER EDUCATION COORDINATING BOARD, TEXAS (V4280)",
                         "Retirement Systems--Teachers (I0726)"])
    assert m["college_students"] == {"named": ["Education--Higher--Tuition (I0233)"],
                                     "related": ["HIGHER EDUCATION COORDINATING BOARD, TEXAS (V4280)"]}
    assert m["retirees"]["named"] == ["Retirement Systems--Teachers (I0726)"]
    assert "older_adults" not in m


def test_prompt_lists_every_population():
    for pid in population_ids():
        assert f"- {pid}:" in SYSTEM_PROMPT
    assert "{populations}" not in SYSTEM_PROMPT


def test_unknown_population_or_level_is_rejected():
    with pytest.raises(SchemaError):
        parse_summary(_summary([{"population": "voters", "applicability": "direct", "explanation": "x",
                                 "condition": None, "citations": []}]))
    with pytest.raises(SchemaError):
        parse_summary(_summary([{"population": "renters", "applicability": "undetermined", "explanation": "x",
                                 "condition": None, "citations": []}]))


def test_income_classification_needs_quoted_income_test():
    ok = parse_summary(_summary([{"population": "income_limited", "applicability": "conditional",
                                  "explanation": "Students from families under an income limit would not pay tuition.",
                                  "condition": "family income at or below 200 percent of the federal poverty level",
                                  "citations": [{"section": "SECTION 1",
                                                 "quote": "family income is at or below 200 percent of the federal poverty level"}]}]))
    assert validate_summary(ok, TEXT, "filed").passed
    bad = parse_summary(_summary([{"population": "income_limited", "applicability": "direct",
                                   "explanation": "Homeowners would get a break.", "condition": None,
                                   "citations": [{"section": "SECTION 2",
                                                  "quote": "owns a residence homestead may receive an exemption"}]}]))
    codes = [i.code for i in validate_summary(bad, TEXT, "filed").issues]
    assert "income_not_established" in codes


def test_identity_and_condition_rules():
    s = parse_summary(_summary([
        {"population": "immigrants", "applicability": "direct", "explanation": "x could apply.", "condition": None,
         "citations": [{"section": "SECTION 1", "quote": "is exempt from tuition"}]},
        {"population": "college_students", "applicability": "conditional", "explanation": "y could apply.",
         "condition": None, "citations": [{"section": "SECTION 1", "quote": "is exempt from tuition"}]},
        {"population": "homeowners", "applicability": "direct", "explanation": "z could apply.", "condition": None,
         "citations": []},
    ]))
    codes = [i.code for i in validate_summary(s, TEXT, "filed").issues]
    assert "identity_not_in_text" in codes
    assert "missing_condition" in codes
    assert "missing_citation" in codes


def test_older_summaries_without_impacts_still_parse():
    data = _summary([])
    del data["population_impacts"]
    assert parse_summary(data).population_impacts == []


def test_reading_grade_is_low_for_plain_text():
    assert reading_grade("The bill would cut tuition. Some students would pay less.") < 6
    assert reading_grade("The comprehensive legislation establishes administrative requirements regarding "
                         "postsecondary institutional accountability determinations.") > 12


def test_subsection_labels_cite_their_section():
    from civictexas_summarize.sections import canonical_section
    assert canonical_section("SECTION 1(b)") == "SECTION 1"
    assert canonical_section("SECTION 2(a)(3)(B)") == "SECTION 2"
    assert canonical_section("Sec. 54.001(a)") == "Sec. 54.001"


def test_citations_fall_back_to_the_containing_section():
    from civictexas_summarize.sections import split_sections
    from civictexas_summarize.validate import _resolve_section
    text = """SECTION 1. Section 1-b-2(a), Article VIII, Texas Constitution, is amended to read:
Sec. 1-b-2. (a) The legislature may set a lower limit.
SECTION 2. Section 11.43(c), Tax Code, is amended to read:
(c) An exemption, once allowed, need not be claimed again.
SECTION 3. This Act takes effect January 1, 2028."""
    sections = split_sections(text)
    assert _resolve_section("Sec. 1-b-2(a)", sections) == "SECTION 1"
    assert _resolve_section("SECTION 2 (Sec. 11.43(c), Tax Code)", sections) == "SECTION 2"
    assert _resolve_section("Sec. 99.1", sections) == "Sec. 99.1"


def test_describing_current_law_is_not_presenting_the_bill_as_law():
    st = lambda t: {"text": t, "citations": [{"section": "SECTION 1", "quote": "is exempt from tuition"}]}
    data = _summary([])
    data["changes_to_existing_law"] = [st("Section 54.001, Education Code, now requires enrollment by age 27."),
                                       st("Current law now prohibits the fee.")]
    codes = [i.code for i in validate_summary(parse_summary(data), TEXT, "filed").issues]
    assert "presented_as_law" not in codes
    data["changes_to_existing_law"] = [st("The bill now requires every student to enroll.")]
    codes = [i.code for i in validate_summary(parse_summary(data), TEXT, "filed").issues]
    assert "presented_as_law" in codes


def test_the_printed_caption_is_citable():
    from civictexas_summarize.sections import canonical_section, split_sections
    text = "H.B. No. 106\nA BILL TO BE ENTITLED\nAN ACT\nrelating to the minimum wage.\nSECTION 1. Text.\n"
    assert canonical_section("Official caption") == "Caption"
    assert "relating to the minimum wage" in split_sections(text)["Caption"]
    assert "Caption" not in split_sections("SECTION 1. Text without a caption.")


def test_pathways_and_downstream_effects():
    homestead = [{"section": "SECTION 2", "quote": "owns a residence homestead may receive an exemption"}]
    stated = parse_summary(_summary([{"population": "homeowners", "applicability": "direct", "pathway": "household_costs",
                                      "explanation": "Homeowners with a homestead could get a property tax exemption.",
                                      "condition": None, "citations": homestead}]))
    assert stated.population_impacts[0].pathway == "household_costs"
    assert validate_summary(stated, TEXT, "filed").passed
    with pytest.raises(SchemaError):
        parse_summary(_summary([{"population": "homeowners", "applicability": "direct", "pathway": "guaranteed_savings",
                                 "explanation": "x", "condition": None, "citations": homestead}]))
    # A wider economic effect is never direct, and is always phrased as a possibility.
    direct = parse_summary(_summary([{"population": "renters", "applicability": "direct", "pathway": "economic_downstream",
                                      "explanation": "Rents will fall because landlords pay less tax.",
                                      "condition": None, "citations": homestead}]))
    codes = [i.code for i in validate_summary(direct, TEXT, "filed").issues]
    assert "downstream_as_direct" in codes and "downstream_as_certain" in codes
    possible = parse_summary(_summary([{"population": "renters", "applicability": "indirect", "pathway": "economic_downstream",
                                        "explanation": "Landlords who get the exemption could pass some savings to renters.",
                                        "condition": None, "citations": homestead}]))
    codes = [i.code for i in validate_summary(possible, TEXT, "filed").issues]
    assert "downstream_as_direct" not in codes and "downstream_as_certain" not in codes
