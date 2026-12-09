// The archival filing cabinet (Archival Machine v1.0.0, from the TexCivic loading study), drawn above the front
// page's headline (components/edition/front-intro.tsx; lib/filing-cabinet.ts). It replaced the full-screen entry
// loader (the owner's choice, Dec 9, 2026): the same cabinet, the same 5 s take, now part of the introduction.
//  - It plays the take on loop (the owner's choice, Dec 9, 2026); each lap ends as it starts, at rest. The
//    animation is CSS only (filing-cabinet.css), so it needs no script and plays in the server's HTML.
//  - It is the cabinet alone: the package's track and drawer readout under it were removed (the owner's choice).
//  - It is decoration: aria-hidden, with no text, no role and nothing that takes focus. The headline is what is read.
//  - With reduced motion it is drawn at rest and nothing moves.
//  - It moves for longer than 5 s, so the introduction's pause control holds it, with the headline, until the reader
//    plays them again (WCAG 2.2.2).
import "./filing-cabinet.css";

/** A drawer of the cabinet, labelled A–D from the top (the labels are empty card holders, as on a real cabinet). */
function Drawer({ n }: { n: 1 | 2 | 3 | 4 }) {
  return (
    <div className={`tca-m-steel tca-drawer tca-d${n}`}>
      <i className="fr">
        <b className="tca-label" />
        <b className="tca-handle" />
      </i>
      <i className="tp tca-files" />
      <i className="rt" />
    </div>
  );
}

function Folder({ which }: { which: "a" | "b" }) {
  return (
    <div className={`tca-m-folder tca-folder tca-f${which}`}>
      <i className="fr">
        <b className="tca-tab" />
      </i>
      <i className="tp" />
      <i className="rt" />
    </div>
  );
}

export function FilingCabinet({ className }: { className?: string }) {
  return (
    <div className={className ? `tca ${className}` : "tca"} data-filing-cabinet="" aria-hidden="true">
      <div className="tca-stage">
        <div className="tca-cam">
          <div className="tca-cube">
            <i className="bk" />
            <i className="lf" />
            <i className="bt" />
          </div>
          <div className="tca-m-ink tca-plinth">
            <i className="fr" />
            <i className="tp" />
            <i className="rt" />
          </div>
          <div className="tca-m-steel tca-body">
            <i className="bk tca-interior" />
            <i className="tp" />
            <i className="rt" />
          </div>
          <Drawer n={1} />
          <Drawer n={2} />
          <Drawer n={3} />
          <Drawer n={4} />
          <Folder which="a" />
          <Folder which="b" />
          <div className="tca-m-ink tca-rail">
            <i className="fr" />
            <i className="rt" />
          </div>
          <div className="tca-m-cobalt tca-marker">
            <i className="fr" />
            <i className="tp" />
            <i className="rt" />
          </div>
          <div className="tca-cube">
            <i className="fr" />
            <i className="rt" />
            <i className="tp" />
          </div>
        </div>
      </div>
    </div>
  );
}
