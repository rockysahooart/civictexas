// Product identity in one place: a rebrand is planned. Nothing else in the app
// should hard-code the product name, tagline or repository URL.
export const BRAND = {
  name: "Civic Texas",
  shortName: "Civic Texas",
  tagline: "Texas legislation from the official record, in plain view.",
  description:
    "Follow Texas state legislation using official records. An independent, nonpartisan civic technology project.",
  repositoryUrl: "https://github.com/rockysahooart/civictexas",
  /** Shown as a filing reference in the masthead. Purely decorative. */
  fileCode: "TX-LEG",
} as const;

export const OFFICIAL_SITE = { name: "Texas Legislature Online", url: "https://capitol.texas.gov/" } as const;
