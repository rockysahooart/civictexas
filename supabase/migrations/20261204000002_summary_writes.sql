-- Let the existing ingestion role store generated summaries and record reviews.
--
-- Before this, civictexas_ingest could only read ai_summaries and withdraw them
-- (the supersede trigger). The summarization CLI runs with the same restricted
-- login, so no new credential is needed. It can insert summaries and set review
-- fields; it still cannot change a summary's content, model, source or
-- validation after insertion, and it cannot delete summaries. Publication is
-- unchanged: RLS shows the public only rows with review_status = 'approved'.

grant insert on public.ai_summaries to civictexas_ingest;
grant update (reviewed_by, reviewed_at, review_notes) on public.ai_summaries to civictexas_ingest;
