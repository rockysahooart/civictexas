"""PDF fallback for placeholder bill text, against an official TLC PDF."""
from pathlib import Path

import pytest

from civictexas_ingest.documents import html_source_url, is_placeholder, pdf_source_url
from civictexas_ingest.pdf_text import pdf_to_text, validate
from civictexas_ingest.text import decode_html, html_to_text

OFFICIAL = Path(__file__).parent / "fixtures" / "official"


@pytest.fixture(scope="module")
def hb1344():
    return pdf_to_text((OFFICIAL / "90R_HB01344I.pdf").read_bytes())


def test_official_placeholder_is_detected():
    plain = html_to_text(decode_html((OFFICIAL / "90R_HB01344I.htm").read_bytes()))
    assert is_placeholder(plain)


def test_real_bill_text_is_not_a_placeholder():
    plain = html_to_text(decode_html((OFFICIAL / "90R_HB00101I.htm").read_bytes()))
    assert not is_placeholder(plain)
    # A long document quoting the phrase is still not a placeholder.
    assert not is_placeholder("SYNTHETIC " * 200 + "this version is not currently available")


def test_pdf_url_mapping():
    html = "ftp://ftp.legis.state.tx.us/bills/90R/billtext/HTML/house_bills/HB01300_HB01399/HB01344I.HTM"
    pdf = "ftp://ftp.legis.state.tx.us/bills/90R/billtext/pdf/house_bills/HB01300_HB01399/HB01344I.pdf"
    assert pdf_source_url(html) == pdf
    assert html_source_url(pdf) == html


def test_pdf_text_reads_as_the_bill(hb1344):
    assert validate(hb1344, "HB", 1344) is None
    lines = hb1344.splitlines()
    assert lines[0].startswith("By: ") and lines[0].endswith("H.B. No. 1344")
    assert "A BILL TO BE ENTITLED" in hb1344
    assert "BE IT ENACTED BY THE LEGISLATURE OF THE STATE OF TEXAS:" in hb1344
    # No line numbers, page numbers, drafting codes or spacing glyphs.
    assert not any(line.strip().isdigit() for line in lines)
    assert "AAA" not in hb1344 and "_" not in hb1344
    assert "SECTION 1." in hb1344


def test_pdf_text_marks_additions(hb1344):
    assert "{+" in hb1344 and "+}" in hb1344
    assert hb1344.count("{+") == hb1344.count("+}")
    assert hb1344.count("[-") == hb1344.count("-]")


def test_validate_rejects_wrong_bill_and_junk(hb1344):
    assert validate(hb1344, "HB", 1345) is not None
    assert validate(hb1344, "SB", 1344) is not None
    assert validate("SYNTHETIC short", "HB", 1) == "too short to be bill text"
