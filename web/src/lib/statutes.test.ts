import { describe, expect, it } from "vitest";
import { shortTitle, statuteReferences } from "./statutes";

describe("statute references", () => {
  it("reads amended and repealed provisions, grouped by code", () => {
    const text = `SECTION 1. Section 12.111, Education Code, is amended by
      amending Subsection (a). SECTION 2. Section 37.001(b-1), Education Code, is amended to read as follows:
      (b-1) A student ... under Section 22.01(a)(1), Penal Code; SECTION 3. Chapter 37, Education Code, is amended by adding
      Subchapter J. SECTION 4. Sections 29.001, 29.002, and 29.003, Education Code, are repealed.
      SECTION 5. Section 42.06, Penal Code, is amended to read as follows:`;
    expect(statuteReferences(text)).toEqual([
      {
        code: "Education Code",
        amended: ["Chapter 37", "Section 12.111", "Section 37.001"],
        repealed: ["Section 29.001", "Section 29.002", "Section 29.003"],
      },
      { code: "Penal Code", amended: ["Section 42.06"], repealed: [] },
    ]);
  });

  it("ignores references that aren't amended or repealed", () => {
    expect(statuteReferences("as defined by Section 5.001, Education Code, and Section 22.01, Penal Code.")).toEqual([]);
  });

  it("reads through amendment markers and escaped line breaks", () => {
    expect(statuteReferences("{+Section 11.1515, Tax Code, is amended+}\\n\\nto read")).toEqual([
      { code: "Tax Code", amended: ["Section 11.1515"], repealed: [] },
    ]);
  });

  it("subchapters keep their chapter", () => {
    expect(statuteReferences("Subchapter B, Chapter 403, Government Code, is amended by adding Section 403.0305")[0].amended).toEqual([
      "Chapter 403, Subchapter B",
    ]);
  });

  it("returns nothing without text", () => {
    expect(statuteReferences(null)).toEqual([]);
  });
});

describe("short title", () => {
  it("reads a stated short title", () => {
    expect(shortTitle('SECTION 1. This Act may be cited as the "Texas Example Protection Act".')).toBe("Texas Example Protection Act");
    expect(shortTitle("This Act may be cited as the Lone Star Example Act.")).toBe("Lone Star Example Act");
  });
  it("never invents one", () => {
    expect(shortTitle("Relating to public education.")).toBeNull();
  });
});
