"""Automated checks run on every generated summary before human review.

These checks catch mechanical problems: fabricated or misquoted citations,
describing a bill as law when it isn't, advocacy language and unlabeled
inferences. Passing them does NOT mean a summary is accurate. A person decides
whether each summary is published; not every approval included a reading
against the official text (docs/summarization.md, "Human review").
"""
import re
from dataclasses import asdict, dataclass, field
from typing import Dict, Iterable, List, Tuple

from .impact import INCOME_EVIDENCE, income_ids, sensitive_ids
from .language import findings as language_findings, plain_strings
from .schema import AffectedGroup, Citation, Statement, Summary
from .sections import canonical_section, normalize, split_sections, views

ENACTED_STATUSES = {"signed", "became_law_without_signature"}

# Phrases that present a measure as current law.
_ENACTED_LANGUAGE = re.compile(
    r"\b(is now (?:the )?law|became law|has become law|was signed into law|new law (?:requires|says)"
    r"|the law now|now requires|now prohibits|has been enacted|was enacted)\b", re.I)
# Advocacy, endorsements and motive attribution.
_ADVOCACY = re.compile(
    r"\b(you should|we (?:recommend|urge|support|oppose)|should (?:support|oppose|pass|reject)"
    r"|(?:you|we|voters|readers|people|everyone|texans)\s+(?:should|must|need to|ought to)\s+vote (?:for|against)"
    r"|(?:^|[.!?]\s+)vote (?:for|against)|(?:a )?(?:good|bad|great|terrible|dangerous|common[- ]sense|radical|extreme) (?:bill|law|policy)"
    r"|in order to (?:punish|reward|help (?:their|his|her) )|politically motivated|the author wants to|aims to score)\b",
    re.I)
# "Section 62.051, Labor Code, now requires ...", "Current law now prohibits ...": a description of existing law,
# not a claim that the bill is law.
_EXISTING_LAW = re.compile(
    r"(?:\b(?:code|constitution|current law|existing law|current rules?|state law|today)\b[^.;]{0,80}?|^\s*(?:it|the law)\s+)"
    r"\b(?:now requires|now prohibits|the law now)\b", re.I)
# "if it became law", "unless the bill becomes law": conditional, not a claim that it is law.
_CONDITIONAL_LAW = re.compile(
    r"\b(?:if|once|unless|until|when|whether)\s+(?:it|the bill|this bill|the measure|the act|this act)\s+"
    r"(?:became|becomes|were to become|was enacted|is enacted)(?:\s+law)?\b", re.I)
MAX_QUOTE_WORDS = 60

# A characteristic-based group may be classified only when a quoted passage names the characteristic.
_IDENTITY_EVIDENCE = {
    "women": re.compile(r"\b(women|woman|female|sex|pregnan\w*|mother)\b", re.I),
    "gender_identity": re.compile(r"\b(gender|biological sex|sex|transgender|nonbinary|LGBTQ?\w*)\b", re.I),
    "sexual_orientation": re.compile(r"\b(sexual orientation|lesbian|gay|bisexual|queer|LGBTQ?\w*)\b", re.I),
    "race_ethnicity": re.compile(r"\b(race|racial\w*|ethnic\w*|color|national origin|minority)\b", re.I),
    "religion": re.compile(r"\b(religio\w*|worship\w*|church\w*|clergy|faith-based|sincerely held)\b", re.I),
    "immigrants": re.compile(r"\b(alien\w*|citizen\w*|immigra\w*|lawful(?:ly)? present|noncitizen\w*|visa|"
                             r"federal immigration|undocumented)\b", re.I),
}
# Plain-language target: a sixth-grade reading level. Measured with the Flesch-Kincaid grade formula, which
# official names, section numbers and code titles push up, so the threshold leaves room for them.
READING_GRADE_LIMIT = 9.0


def _syllables(word: str) -> int:
    word = word.lower()
    if len(word) <= 3:
        return 1
    word = re.sub(r"(?:[^laeiouy]es|ed|[^laeiouy]e)$", "", word)
    word = re.sub(r"^y", "", word)
    return max(1, len(re.findall(r"[aeiouy]{1,2}", word)))


def reading_grade(text: str) -> float:
    """Flesch-Kincaid grade level of plain text. Official terms in quotes still count."""
    sentences = [s for s in re.split(r"(?<=[.!?])\s+", text.strip()) if re.search(r"[A-Za-z]", s)]
    words = re.findall(r"[A-Za-z][A-Za-z'-]*", text)
    if not sentences or not words:
        return 0.0
    syllables = sum(_syllables(w) for w in words)
    return 0.39 * len(words) / len(sentences) + 11.8 * syllables / len(words) - 15.59


@dataclass
class Issue:
    code: str
    message: str
    where: str
    severity: str = "error"  # 'error' blocks publication; 'warning' needs reviewer attention


@dataclass
class ValidationResult:
    issues: List[Issue] = field(default_factory=list)
    citations_checked: int = 0
    reading_grade: float = 0.0

    @property
    def passed(self) -> bool:
        return not any(i.severity == "error" for i in self.issues)

    def to_json(self) -> Dict:
        return {"passed": self.passed, "citations_checked": self.citations_checked, "reading_grade": self.reading_grade,
                "issues": [asdict(i) for i in self.issues]}


def _all_statements(summary: Summary) -> Iterable[Tuple[str, Statement]]:
    yield "overview", summary.overview
    for name in ("key_provisions", "changes_to_existing_law", "exceptions_and_conditions", "effective_dates"):
        for i, s in enumerate(getattr(summary, name)):
            yield f"{name}[{i}]", s
    if summary.fiscal_information:
        yield "fiscal_information", summary.fiscal_information


def _resolve_section(label: str, sections: Dict[str, str]) -> str:
    """The citable passage a label points to. A label that names a code or constitutional section the text doesn't
    split out (an amended subsection shown without its heading, or "Sec. 1-b-2" of the Texas Constitution) falls
    back to the bill SECTION it names, or to the one SECTION that contains that section's heading. The quote must
    still be found in that passage."""
    key = canonical_section(label)
    if key in sections:
        return key
    named = re.search(r"\bSECTION\s+(\d+[A-Z]?)\b", label, re.I)
    if named and f"SECTION {named.group(1).upper()}" in sections:
        return f"SECTION {named.group(1).upper()}"
    sec = re.search(r"(?:\bsec\.?|§)\s*([0-9][0-9a-z.-]*?)(?:\(|,|\s|$)", label, re.I)
    if sec:
        heading = re.compile(rf"\bSec\.\s+{re.escape(sec.group(1))}[.,]", re.I)
        holders = [k for k, v in sections.items() if k.startswith("SECTION") and heading.search(v)]
        if len(holders) == 1:
            return holders[0]
    return key


def _check_citation(c: Citation, where: str, sections: Dict[str, str], full_text: str,
                    result: ValidationResult) -> None:
    result.citations_checked += 1
    key = _resolve_section(c.section, sections)
    if key not in sections:
        result.issues.append(Issue("unknown_section", f"cites {c.section!r}, which is not in this bill version", where))
        return
    if not c.quote:
        result.issues.append(Issue("empty_quote", f"citation to {key} has no supporting quote", where))
        return
    if len(c.quote.split()) > MAX_QUOTE_WORDS:
        result.issues.append(Issue("quote_too_long", f"quote from {key} exceeds {MAX_QUOTE_WORDS} words", where,
                                   "warning"))
    quote = normalize(c.quote)
    if not any(quote in view for view in views(sections[key])):
        if any(quote in view for view in views(full_text)):
            result.issues.append(Issue("quote_wrong_section", f"quote exists in the bill but not in {key}", where))
        else:
            result.issues.append(Issue("quote_not_found", f"quote not found in the official text: {c.quote[:80]!r}",
                                       where))


def validate_summary(summary: Summary, source_text: str, bill_status: str,
                     has_fiscal_note: bool = False) -> ValidationResult:
    result = ValidationResult()
    sections = split_sections(source_text)
    if not sections:
        result.issues.append(Issue("no_sections", "could not find any SECTION headings in the source text", "source"))

    for where, statement in _all_statements(summary):
        if not statement.citations:
            result.issues.append(Issue("missing_citation", "factual statement has no citation", where))
        for c in statement.citations:
            _check_citation(c, where, sections, source_text, result)

    for i, group in enumerate(summary.affected_groups):
        where = f"affected_groups[{i}]"
        if group.basis == "stated" and not group.citations:
            result.issues.append(Issue("missing_citation", "an effect described as stated in the bill needs a citation",
                                       where))
        for c in group.citations:
            _check_citation(c, where, sections, source_text, result)

    seen = set()
    incomes, identities = income_ids(), sensitive_ids()
    for i, impact in enumerate(summary.population_impacts):
        where = f"population_impacts[{i}]"
        if impact.population in seen:
            result.issues.append(Issue("duplicate_population", f"{impact.population} is listed twice", where, "warning"))
        seen.add(impact.population)
        if not impact.citations:
            result.issues.append(Issue("missing_citation", "a population classification needs a citation", where))
        for c in impact.citations:
            _check_citation(c, where, sections, source_text, result)
        if impact.pathway == "economic_downstream" and impact.applicability == "direct":
            result.issues.append(Issue("downstream_as_direct",
                                       "a possible downstream effect cannot be classified as direct", where))
        if impact.pathway == "economic_downstream" and not re.search(r"\b(could|might|may)\b", impact.explanation, re.I):
            result.issues.append(Issue("downstream_as_certain",
                                       "a possible downstream effect must be phrased as a possibility", where))
        if impact.applicability == "conditional" and not impact.condition:
            result.issues.append(Issue("missing_condition", "a conditional classification must state the condition",
                                       where))
        quotes = " ".join(c.quote for c in impact.citations)
        if impact.population in incomes and not INCOME_EVIDENCE.search(quotes):
            result.issues.append(Issue("income_not_established",
                                       "classified by income, but no quoted text sets an income or need test", where))
        evidence = _IDENTITY_EVIDENCE.get(impact.population)
        if impact.population in identities and evidence and not evidence.search(quotes):
            result.issues.append(Issue("identity_not_in_text",
                                       f"{impact.population} is classified, but no quoted text names it", where))

    plain = " ".join([summary.overview.text] + [s.text for s in summary.key_provisions]
                     + [p.explanation for p in summary.population_impacts])
    grade = reading_grade(plain)
    result.reading_grade = round(grade, 1)
    if grade > READING_GRADE_LIMIT:
        result.issues.append(Issue("reading_level", f"reads at about grade {grade:.1f}; aim for grade 6",
                                   "overview", "warning"))

    if summary.fiscal_information and not has_fiscal_note:
        result.issues.append(Issue("fiscal_without_source",
                                   "fiscal information given but no official fiscal note is available", "fiscal_information",
                                   "warning"))

    texts = [(w, s.text) for w, s in _all_statements(summary)]
    texts += [(f"affected_groups[{i}]", f"{g.group}: {g.effect}") for i, g in enumerate(summary.affected_groups)]
    texts += [(f"uncertainties[{i}]", u) for i, u in enumerate(summary.uncertainties)]
    texts += [(f"population_impacts[{i}]", p.explanation) for i, p in enumerate(summary.population_impacts)]
    for where, text in texts:
        if bill_status not in ENACTED_STATUSES and _ENACTED_LANGUAGE.search(_EXISTING_LAW.sub("", _CONDITIONAL_LAW.sub("", text))):
            result.issues.append(Issue("presented_as_law",
                                       f"describes the measure as law, but its status is {bill_status!r}", where))
        if _ADVOCACY.search(text):
            result.issues.append(Issue("not_neutral", f"advocacy or motive language: {_ADVOCACY.search(text).group(0)!r}",
                                       where))

    # People-first, respectful wording in our own sentences (docs/editorial-guidelines.md, "People first"). Quoted
    # bill text is never checked. Context-dependent terms (a statutory category, a program's name) are warnings for
    # the reviewer; terms with no acceptable plain-language use are errors.
    for f in language_findings(plain_strings(summary.to_json())):
        result.issues.append(Issue("language", f"{f['match']!r}: prefer {f['preferred']}", f["path"],
                                   "warning" if f["review"] else "error"))
    return result
