// Product identity in one place: nothing else in the app should hard-code the
// product name, tagline, site address or repository URL. Every page title,
// social preview, wordmark, footer and help source reads from here.
// The public name is TexCivic (that capitalization). Infrastructure keeps its
// original identifiers (repository, Vercel and Supabase projects, database roles,
// Python packages), which are not shown to readers as the product name.
/** The public site. NEXT_PUBLIC_SITE_URL overrides it (no trailing slash), for example on a staging copy. */
const DEFAULT_SITE_URL = "https://texascivic.org";
const siteUrl = (process.env.NEXT_PUBLIC_SITE_URL?.trim() || DEFAULT_SITE_URL).replace(/\/+$/, "");

export const BRAND = {
  name: "TexCivic",
  shortName: "TexCivic",
  tagline: "Texas legislation from the official record, in plain view.",
  description:
    "Follow bills in the Texas Legislature: what each bill says, where it stands, whether it became law and when it takes effect. Independent, nonpartisan and sourced from official records.",
  /** Absolute origin used for canonical and social metadata, the sitemap and robots.txt. */
  siteUrl,
  repositoryUrl: "https://github.com/rockysahooart/civictexas",
  /** Public place to report a problem that isn't tied to one bill. */
  issuesUrl: "https://github.com/rockysahooart/civictexas/issues",
  /** Shown as a filing reference in the masthead. Purely decorative. */
  fileCode: "TX-LEG",
} as const;

/** Credit for the product, shown on About, in the footer and in the README. Starts with the name. */
export const CREDIT = {
  name: "Rocky Sahoo",
  url: "https://rockysahoo.space",
  roles: "Product design, user experience, visual identity and development",
} as const;

export const OFFICIAL_SITE = { name: "Texas Legislature Online", url: "https://capitol.texas.gov/" } as const;

/** Where readers find how the site works. One page; old /methodology links redirect here. */
export const TRANSPARENCY = { label: "Sources and transparency", path: "/transparency" } as const;
