// Product identity in one place. The name is temporary and a rebrand is
// planned: nothing else in the app should hard-code the product name, tagline,
// site address or repository URL. Change these values and every page title,
// social preview, footer and help source follows.
const productionHost = process.env.VERCEL_PROJECT_PRODUCTION_URL ?? process.env.NEXT_PUBLIC_SITE_HOST;

export const BRAND = {
  name: "Civic Texas",
  shortName: "Civic Texas",
  tagline: "Texas legislation from the official record, in plain view.",
  description:
    "Follow bills in the Texas Legislature: what each bill says, where it stands, whether it became law and when it takes effect. Independent, nonpartisan and sourced from official records.",
  /** Absolute origin used for canonical and social metadata. */
  siteUrl: productionHost ? `https://${productionHost}` : "http://localhost:3000",
  repositoryUrl: "https://github.com/rockysahooart/civictexas",
  /** Public place to report a problem that isn't tied to one bill. */
  issuesUrl: "https://github.com/rockysahooart/civictexas/issues",
  /** Shown as a filing reference in the masthead. Purely decorative. */
  fileCode: "TX-LEG",
} as const;

export const OFFICIAL_SITE = { name: "Texas Legislature Online", url: "https://capitol.texas.gov/" } as const;

/** Where readers find how the site works. One page; old /methodology links redirect here. */
export const TRANSPARENCY = { label: "Sources and transparency", path: "/transparency" } as const;
