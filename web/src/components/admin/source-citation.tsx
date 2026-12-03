import { FilingLabel } from "@/components/admin/filing-label";

/** Inline citation to an official or supplementary source. */
export function SourceCitation({ label, href, kind = "official" }: { label: string; href: string; kind?: "official" | "supplementary" }) {
  return (
    <span className="inline-flex flex-wrap items-baseline gap-x-1.5 text-sm">
      <FilingLabel as="span">{kind === "official" ? "Official source" : "Supplementary source"}</FilingLabel>
      <a href={href} className="link inline-flex min-h-11 items-center break-all">
        {label}
      </a>
    </span>
  );
}
