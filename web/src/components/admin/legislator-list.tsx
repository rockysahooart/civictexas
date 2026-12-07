import { Term } from "@/components/help/term";
import type { Sponsor } from "@/lib/bills";
import { memberLabel } from "@/lib/members";

const ROLES = [
  { role: "author", label: "Authors", helpId: "term.author" },
  { role: "coauthor", label: "Coauthors", helpId: "term.coauthor" },
  { role: "sponsor", label: "Sponsors", helpId: "term.sponsor" },
  { role: "cosponsor", label: "Cosponsors", helpId: "term.cosponsor" },
] as const;

/** Authors and sponsors from the official record, with supplementary party and district where matched. */
export function LegislatorList({ sponsors }: { sponsors: Sponsor[] }) {
  const groups = ROLES.map((r) => ({
    ...r,
    names: sponsors.filter((s) => s.role === r.role).map((s) => memberLabel(s.display_name, s.party, s.district)),
  })).filter((g) => g.names.length > 0);
  if (groups.length === 0) return <p>No authors or sponsors are listed in the official record.</p>;
  return (
    <dl className="divide-y divide-rule border-y border-rule">
      {groups.map((g) => (
        <div key={g.role} className="grid gap-x-6 gap-y-1 py-3 sm:grid-cols-[10rem_1fr]">
          <dt className="filing-label pt-0.5 text-ink">
            <Term id={g.helpId}>{g.label}</Term> <span className="font-normal text-ink-muted">({g.names.length})</span>
          </dt>
          <dd>
            {g.names.length > 8 ? (
              <details>
                <summary className="font-semibold">
                  {g.names.slice(0, 5).join(", ")} and {g.names.length - 5} more
                </summary>
                <p className="mt-1">{g.names.join(", ")}</p>
              </details>
            ) : (
              g.names.join(", ")
            )}
          </dd>
        </div>
      ))}
    </dl>
  );
}
