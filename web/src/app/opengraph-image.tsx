import { ImageResponse } from "next/og";
import { BRAND } from "@/config/brand";

// Social preview generated from the brand config, so a rename needs no new artwork.
// Plain type on paper: no seals, flags or state imagery.
export const alt = `${BRAND.name}: ${BRAND.tagline}`;
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default function OpengraphImage() {
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          background: "#f3f0e7",
          color: "#25251f",
          padding: "72px",
          borderTop: "24px solid #dcc79d",
        }}
      >
        <div style={{ display: "flex", fontSize: 28, letterSpacing: 4, textTransform: "uppercase", color: "#55534a" }}>
          Texas Legislature · Public record index
        </div>
        <div style={{ display: "flex", flexDirection: "column", gap: 24 }}>
          <div style={{ display: "flex", fontSize: 88, fontWeight: 700, lineHeight: 1.05 }}>{BRAND.name}</div>
          <div style={{ display: "flex", fontSize: 40, lineHeight: 1.3, maxWidth: 960 }}>{BRAND.tagline}</div>
        </div>
        <div style={{ display: "flex", fontSize: 26, color: "#55534a", borderTop: "2px solid #25251f", paddingTop: 20 }}>
          Independent · Nonpartisan · Not affiliated with the State of Texas
        </div>
      </div>
    ),
    size,
  );
}
