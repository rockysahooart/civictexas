"""Respectful, person-first language in plain-language text (docs/language-standards.md).

Applies to what TexCivic writes: summaries' overviews, provisions, groups, conditions and explanations, headlines,
previews and personalization labels. It never applies to quoted bill text: statutory wording is kept exactly as
enacted inside quotes and citations, and the plain-language sentence around it explains it.

Each rule names a term, why it is a problem, and the preferred wording. Rules marked `review` are context-dependent
(legally significant terms, contested framing): the validator reports them as warnings for a person to decide, and
no automatic rewrite is attempted. The rest are errors, and `suggest()` proposes the replacement.
"""
import re
from dataclasses import dataclass
from typing import Iterable, Iterator, List, Optional, Tuple


@dataclass(frozen=True)
class Rule:
    id: str
    pattern: str
    preferred: str
    why: str
    review: bool = False
    replace: Optional[str] = None  # regex replacement for an automatic, meaning-preserving rewrite

    @property
    def rx(self) -> "re.Pattern[str]":
        return re.compile(self.pattern, re.I)


RULES: List[Rule] = [
    # Immigration status
    Rule("illegal_immigrant", r"\billegal (immigrant|alien)s?\b|\billegals\b",
         "undocumented immigrants, or people without legal immigration status",
         "Describes a person as illegal rather than their status.",
         replace=None),
    Rule("alien", r"\b(?<!illegal )(?<!Systematic )aliens?\b",
         "noncitizens, or the bill's own category (\"lawful permanent residents\")",
         "\"Alien\" is statutory language; outside a quote, say noncitizen and explain the legal category.",
         review=True),
    # Housing
    Rule("the_homeless", r"(?<!Council for )\bthe homeless\b(?! (definition|individual))", "people experiencing homelessness",
         "Reduces people to a circumstance.", replace="people experiencing homelessness"),
    Rule("homeless_people", r"\bhomeless (people|persons?|individuals?|adults|youths?|students|children|veterans|families|population)\b",
         "people experiencing homelessness (students, veterans, families experiencing homelessness)",
         "Person-first: the circumstance is something people experience.", review=True),
    # Disability
    Rule("the_disabled", r"\bthe disabled\b(?! veterans? exemption)", "people with disabilities", "Reduces people to a condition.",
         replace="people with disabilities"),
    Rule("disabled_people", r"\b(partially |100 percent )?disabled (people|persons?|individuals?|adults|children|students|residents|veterans?|texans)\b(?! exemption)",
         "people (students, veterans) with disabilities",
         "Person-first unless a community prefers identity-first; \"disabled veteran\" is a statutory category.",
         review=True),
    Rule("handicapped", r"\bhandicapped\b", "people with disabilities; accessible (parking, entrances)",
         "Outdated. Keep only inside quotes of statutory names (\"handicapped parking\").", review=True),
    Rule("wheelchair_bound", r"\b(wheelchair[- ]bound|confined to a wheelchair)\b", "who use(s) a wheelchair",
         "Describes a mobility aid as confinement.", replace="who use a wheelchair"),
    Rule("suffers_from", r"\b(suffer(s|ing)? from|afflicted (with|by)|stricken (with|by))\b",
         "has, lives with, was diagnosed with", "Assumes how a person experiences a condition.", review=True),
    Rule("mentally_ill", r"\b(the )?mentally ill\b", "people with mental illness, or with a mental health condition",
         "Reduces people to a diagnosis.", replace=None),
    Rule("retarded", r"\b(mentally )?retard(ed|ation)\b", "intellectual disability",
         "A slur; replaced in Texas law by \"intellectual disability\".", replace=None),
    Rule("insane", r"\b(insane|lunatics?|crazy|deranged)\b", "the bill's legal standard (\"not guilty by reason of insanity\" is a defense)",
         "Stigmatizing outside a cited legal standard.", review=True),
    Rule("the_blind_deaf", r"(?<!schools for )(?<!school for )\bthe (blind|deaf)\b", "blind people, deaf people, people who are blind or deaf",
         "Names a group by a condition; blind and Deaf communities prefer \"blind people\", \"deaf people\".", review=True),
    Rule("special_needs", r"\bspecial[- ]needs\b", "students (children) with disabilities",
         "A euphemism many disability advocates reject; keep only for a program's official name.", review=True),
    Rule("able_bodied", r"\bable[- ]bodied\b", "people without disabilities; for SNAP's ABAWD rule, say so and explain",
         "Implies others' bodies aren't able.", review=True),
    Rule("committed_suicide", r"\bcommit(ted|s)? suicide\b", "died by suicide", "\"Committed\" implies a crime.",
         replace="died by suicide"),
    # Substance use
    Rule("addict", r"\b(drug |substance )?(addicts?|junkies?|abusers?)\b|\bsubstance abuser\b",
         "people with (a) substance use disorder; people who use drugs",
         "Reduces people to a condition and implies blame.", review=True),
    Rule("alcoholic", r"\balcoholics\b", "people with alcohol use disorder", "Reduces people to a condition.",
         review=True),
    # Justice system
    Rule("felon", r"\b(ex-)?(felons|convicts|offenders|criminals)\b",
         "people with a felony conviction; people convicted of (the offense)",
         "Defines people by a conviction. Keep statutory categories (\"sex offender registration\") as named programs.",
         review=True),
    Rule("inmate", r"\b(inmates?|prisoners?)\b", "people in prison, people in custody, incarcerated people",
         "Person-first. Statutory terms stay inside quotes.", review=True),
    Rule("juvenile_delinquent", r"\bjuvenile delinquents?\b", "young people in the juvenile justice system",
         "Labels children by conduct.", replace="young people in the juvenile justice system"),
    # Age and income
    Rule("the_elderly", r"\bthe elderly\b", "older adults, people 65 and older",
         "Groups people by age as dependent; use the bill's age threshold where it has one.", replace="older adults"),
    Rule("elderly_people", r"\belderly (people|persons?|individuals?|texans)\b", "older adults, people 65 and older",
         "Use the bill's age threshold; \"elderly individual\" is a Penal Code category, quoted when it matters.",
         review=True),
    Rule("the_poor", r"\bthe poor\b|\bpoor (people|families|texans|households)\b", "people (families) with low incomes",
         "Reduces people to income; use the bill's income test where it has one.", replace=None),
    # Sexual orientation and gender
    Rule("homosexual", r"\bhomosexuals?\b", "gay and lesbian people; LGBTQ people", "Clinical, outdated label.",
         review=True),
    Rule("sexual_preference", r"\bsexual preference\b", "sexual orientation", "Implies choice.",
         replace="sexual orientation"),
    Rule("transgendered", r"\btransgendered\b|\b(a |the )?transgenders\b", "transgender people",
         "Transgender is an adjective.", review=True),
    # Contested framing: name what the bill does, attribute the bill's own terms
    Rule("abortion_labels", r"\b(pro-life|pro-choice|pro-abortion|abortionists?)\b",
         "describe the measure (\"restricts abortion\", \"protects access to abortion\")",
         "Advocates' labels; neutral wording describes what the bill does.", review=True),
    Rule("unborn", r"\b(unborn (child|children|baby|babies)|preborn)\b",
         "the bill's term in quotes, or \"embryo or fetus\" with the bill's definition",
         "Contested framing; attribute the bill's term rather than adopting it.", review=True),
]


def plain_strings(content, path: str = "") -> Iterator[Tuple[str, str]]:
    """Every plain-language string in a summary, with its path. Quotes and section labels are skipped."""
    if isinstance(content, dict):
        for k, v in content.items():
            if k in ("quote", "section", "citations", "pathway", "population", "level", "basis", "date"):
                continue
            yield from plain_strings(v, f"{path}.{k}" if path else k)
    elif isinstance(content, list):
        for i, v in enumerate(content):
            yield from plain_strings(v, f"{path}[{i}]")
    elif isinstance(content, str):
        yield path, content


def _outside_quotes(text: str, m: "re.Match[str]") -> bool:
    """True unless the match sits inside a quotation ("…" or “…”) in the sentence: quoted bill wording stays."""
    before = text[: m.start()]
    straight = before.count('"') % 2 == 0
    curly = before.count("“") <= before.count("”")
    return straight and curly


def findings(texts: Iterable[Tuple[str, str]]) -> List[dict]:
    out = []
    for path, text in texts:
        for r in RULES:
            for m in r.rx.finditer(text):
                if not _outside_quotes(text, m):
                    continue
                out.append({"rule": r.id, "path": path, "match": m.group(0), "preferred": r.preferred,
                            "review": r.review, "context": text[max(0, m.start() - 60): m.end() + 60]})
    return out


def suggest(text: str) -> str:
    """Apply only the automatic, meaning-preserving rewrites. Context-dependent rules are left for a person."""
    for r in RULES:
        if r.replace is None or r.review:
            continue

        def sub(m: "re.Match[str]") -> str:
            if not _outside_quotes(text, m):
                return m.group(0)
            rep = r.replace
            return rep[0].upper() + rep[1:] if m.group(0)[0].isupper() else rep

        text = r.rx.sub(sub, text)
    return text
