# Document availability

How bill text is retrieved when the Legislature hasn't published it as a web page, and how each state is shown.
Code: `ingestion/civictexas_ingest/documents.py`, `ingestion/civictexas_ingest/pdf_text.py`, the Documents section of
`web/src/app/bills/[session]/[billId]/page.tsx`.

## The problem

The Texas Legislative Council (TLC) sometimes publishes an HTML file for a bill version that only says the version
isn't available ("This version is not currently available… please see the PDF", or, for some appropriations bills,
"The HTML and Word versions of this bill are not available"). Until December 2026 that file was stored and shown as if
it were the bill text. HB 1365 (90R) was the reported case.

## Retrieval

For every bill text version, at sync and on each scheduled run (`recover-documents` in `.github/workflows/sync.yml`):

1. Fetch the official HTML. If it is real text, store it. Done.
2. If it is a placeholder (one of the known phrasings, in a document under 1,000 characters), keep it as a snapshot
   only when nothing is stored for that version yet. It is what was published.
3. Fetch the official PDF from the same TLC server (`/billtext/pdf/…pdf`). Skip it if larger than
   `INGEST_MAX_DOCUMENT_BYTES` (5 MB by default).
4. Extract its text with pdfminer.six (MIT licence, no paid service). TLC PDFs have a real text layer, so **OCR is not
   used**; a PDF that needed OCR would fail validation and fall back to the PDF reader.
5. Validate: at least 200 characters, mostly letters, real words, names the bill ("H.B. No. 1344") and has an enacting
   clause (or "RESOLVED" for resolutions). If any check fails, nothing is stored from the PDF.
6. Store validated text as a new snapshot with the PDF as its `source_url`. The placeholder stays, not current.
7. On later runs, if the HTML becomes real text, it becomes current and supersedes both. Nothing is deleted.

A placeholder that can't be recovered is logged as a warning; it doesn't fail the sync.

### What extraction preserves

| Feature | How |
| --- | --- |
| Section numbers, headings, line order | Read in printed order, one printed line per line |
| Added text (underlined) | Thin rule at the baseline → `{+…+}`, shown as inserted text |
| Removed text (struck through) | Thin rule through mid-height → `[-…-]`, shown as deleted text |
| Line numbers, page numbers, running headers, drafting codes | Removed |
| Fixed-width spaces TLC draws as "A" glyphs | Removed |
| Fill-in underscores on filed forms | Removed |

Checked against nine versions that have both HTML and PDF: 98.4–99.8% word similarity and 98.7–100% agreement on
amendment markers. Line breaks follow the printed page, not paragraphs. The page tells readers so and links to the PDF.

## States on the bill page

| State | Shown |
| --- | --- |
| Official web text | The text, with amendment markup |
| Text read from the PDF | "Read from the PDF" notice, the text, a link to the official PDF |
| Published only as a PDF (not readable, or too large) | Notice, "Open the official PDF" button, the PDF embedded from 640px up (phones open it in their own viewer) |
| No text and no PDF link | Notice linking to the official bill page |
| Placeholder text | Never shown as bill text |

Fiscal notes: "The official record lists no fiscal note for this measure" when none is listed; a note listed without a
document link says so. Unpublished notes and retrieval failures are not the same thing: a listed note whose document
fails to download keeps its official link, and the download is tried again the next time that bill is synced.

Help Mode entries: `document.pdf-text`, `document.pdf-only`, `system.missing-text`.

## Verification, Dec. 3, 2026 (production data read without writing)

28 current versions in production were placeholders:

| Result | Versions |
| --- | --- |
| Official HTML now published (replaced at next run) | 19: 90R HB 1346–1363, HB 1365 |
| PDF text passes validation | 3: 90R HB 1344, HB 1364, HJR 83 |
| PDF over 5 MB, PDF reader shown | 6: 89R HB 1 (I), SB 1 (I, S, E, H, F), the General Appropriations Act |

89R is not in the scheduled sync (`SYNC_SESSIONS`), so 89R versions are retried only when a run is started for 89R.

## Commands

```bash
cd ingestion
python -m civictexas_ingest recover-documents --session 90R --dry-run -v   # fetch and validate; write nothing
python -m civictexas_ingest recover-documents --session 90R                # store recovered text
```
