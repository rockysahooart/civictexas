import type { MetadataRoute } from "next";
import { BRAND, TRANSPARENCY } from "@/config/brand";

// Top-level pages only. Bill pages are reached through the index.
export default function sitemap(): MetadataRoute.Sitemap {
  return ["/", "/bills", "/legislature", "/calendar", TRANSPARENCY.path, "/about"].map((path) => ({ url: `${BRAND.siteUrl}${path}` }));
}
