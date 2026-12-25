import type { MetadataRoute } from "next";
import { site } from "@/data/site";

export const dynamic = "force-static";

export default function sitemap(): MetadataRoute.Sitemap {
  return ["", "work/charms/", "work/tambong/", "work/sulti/", "work/handum/"].map((path) => ({ url: `${site.url}/${path}` }));
}
