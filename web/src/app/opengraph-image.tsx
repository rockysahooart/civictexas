import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { ImageResponse } from "next/og";
import { BRAND } from "@/config/brand";

// Social preview generated from the brand config, so a rename needs no new artwork.
// Plain type on paper in the brand sans, Inter (self-hosted files): no seals,
// flags or state imagery.
export const alt = `${BRAND.name}: ${BRAND.tagline}`;
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

const font = (file: string) => readFile(join(process.cwd(), "src/fonts", file));

export default async function OpengraphImage() {
  const [regular, bold] = await Promise.all([
    font("inter-latin-400-normal.woff"),
    font("inter-latin-700-normal.woff"),
  ]);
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
          fontFamily: "Inter",
        }}
      >
        <div style={{ display: "flex", fontSize: 40, fontWeight: 400 }}>{BRAND.name}</div>
        <div style={{ display: "flex", fontSize: 76, fontWeight: 700, lineHeight: 0.98, letterSpacing: -2.3, maxWidth: 1000 }}>
          {BRAND.tagline}
        </div>
        <div
          style={{
            display: "flex",
            fontSize: 26,
            color: "#55534a",
            borderTop: "2px solid #25251f",
            paddingTop: 20,
          }}
        >
          Independent · Nonpartisan · Not affiliated with the State of Texas
        </div>
      </div>
    ),
    {
      ...size,
      fonts: [
        { name: "Inter", data: regular, weight: 400, style: "normal" },
        { name: "Inter", data: bold, weight: 700, style: "normal" },
      ],
    },
  );
}
