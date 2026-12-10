"""People-first language (docs/editorial-guidelines.md, "People first"): our sentences, never the law's quotes."""
import copy
import json
import sys
from pathlib import Path

import pytest

ROOT = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(ROOT / "summarization"))

from civictexas_summarize.evaluate import DATASET, source_text  # noqa: E402
from civictexas_summarize.language import RULES, findings, plain_strings, suggest  # noqa: E402
from civictexas_summarize.pipeline import _skeleton  # noqa: E402
from civictexas_summarize.prompt import SYSTEM_PROMPT  # noqa: E402
from civictexas_summarize.schema import parse_summary  # noqa: E402
from civictexas_summarize.validate import validate_summary  # noqa: E402

CASES = json.loads(DATASET.read_text())["cases"]
HB101 = next(c for c in CASES if c["id"] == "90R-HB101-I")
REFERENCE = HB101["candidates"][0]["output"]


def rules_for(text):
    return {f["rule"] for f in findings([("t", text)])}


@pytest.mark.parametrize("text,rule", [
    ("The bill would help the homeless find shelter.", "the_homeless"),
    ("Homeless individuals could get a free birth record.", "homeless_people"),
    ("It sets rules for the disabled.", "the_disabled"),
    ("A program for disabled veterans.", "disabled_people"),
    ("Screenings for inmates who are pregnant.", "inmate"),
    ("Victims could see offenders get longer sentences.", "felon"),
    ("A benefit for the elderly.", "the_elderly"),
    ("A person who committed suicide.", "committed_suicide"),
    ("It would protect unborn children.", "unborn"),
    ("Services for illegal aliens.", "illegal_immigrant"),
])
def test_flags_terms_in_our_own_sentences(text, rule):
    assert rule in rules_for(text)


@pytest.mark.parametrize("text", [
    'The bill defines a "homeless individual" by federal law.',
    'It covers an "unborn child" at every stage of development.',
    "The Texas Interagency Council for the Homeless would do the study.",
    "The state schools for the deaf and blind could get it.",
    "Under the disabled veteran exemption in Section 11.22.",
    "It uses the federal Systematic Alien Verification for Entitlements program.",
    "People experiencing homelessness could get a free birth record.",
    "Veterans with a disability rating of 100 percent would not pay the tax.",
    "A person held in jail would not count unless they met the homeless definition.",
])
def test_quotes_and_official_names_are_left_alone(text):
    assert rules_for(text) == set()


def test_quotes_and_citations_are_never_checked():
    content = copy.deepcopy(REFERENCE)
    content["overview"]["citations"][0]["quote"] = "the homeless and the disabled"
    assert findings(plain_strings(content)) == []


def test_validation_reports_language_errors_and_warnings():
    content = copy.deepcopy(REFERENCE)
    content["overview"]["text"] += " It could also help the homeless."
    content["key_provisions"][0]["text"] += " This includes inmates."
    issues = validate_summary(parse_summary(content), source_text(HB101), "filed").issues
    language = {(i.severity, i.where) for i in issues if i.code == "language"}
    assert ("error", "overview.text") in language
    assert ("warning", "key_provisions[0].text") in language


def test_suggest_rewrites_only_safe_terms_outside_quotes():
    assert suggest('The council helps the homeless, as "the homeless" says.') == \
        'The council helps people experiencing homelessness, as "the homeless" says.'
    assert suggest("Services for inmates.") == "Services for inmates."  # context-dependent: a person decides


def test_every_rule_names_a_preferred_term_and_a_reason():
    assert len({r.id for r in RULES}) == len(RULES)
    assert all(r.preferred and r.why for r in RULES)


def test_prompt_states_the_language_rules():
    assert "people experiencing homelessness" in SYSTEM_PROMPT
    assert "Quotes are the law's own words" in SYSTEM_PROMPT


def test_a_wording_revision_may_not_touch_quotes_or_classifications():
    revised = copy.deepcopy(REFERENCE)
    revised["overview"]["text"] = "Different wording."
    assert _skeleton(revised) == _skeleton(REFERENCE)
    revised["overview"]["citations"][0]["quote"] = "changed"
    assert _skeleton(revised) != _skeleton(REFERENCE)
    moved = copy.deepcopy(REFERENCE)
    if moved.get("population_impacts"):
        moved["population_impacts"][0]["population"] = "students"
        assert _skeleton(moved) != _skeleton(REFERENCE)


def test_identity_additions_may_only_append_cited_identity_groups():
    from civictexas_summarize.pipeline import _identity_additions
    base = copy.deepcopy(REFERENCE)
    base["population_impacts"] = [{"population": "workers", "applicability": "direct", "pathway": "rights_duties",
                                   "condition": None, "explanation": "x", "citations": []}]
    religion = {"population": "religion", "applicability": "direct", "pathway": "rights_duties", "condition": None,
                "explanation": "x", "citations": []}
    added = copy.deepcopy(base)
    added["population_impacts"].append(religion)
    assert _identity_additions(base, added) == [religion]
    changed = copy.deepcopy(added)
    changed["population_impacts"][0]["applicability"] = "indirect"
    with pytest.raises(ValueError):
        _identity_additions(base, changed)
    not_identity = copy.deepcopy(base)
    not_identity["population_impacts"].append({**religion, "population": "renters"})
    with pytest.raises(ValueError):
        _identity_additions(base, not_identity)


def test_a_religion_classification_needs_a_quote_that_names_religion():
    from civictexas_summarize.impact import sensitive_ids
    assert "religion" in sensitive_ids()
    content = copy.deepcopy(REFERENCE)
    quote = content["overview"]["citations"][0]
    content["population_impacts"] = [{"population": "religion", "applicability": "direct", "pathway": "rights_duties",
                                      "condition": None, "explanation": "It could apply.", "citations": [quote]}]
    issues = validate_summary(parse_summary(content), source_text(HB101), "filed").issues
    assert any(i.code == "identity_not_in_text" for i in issues)
