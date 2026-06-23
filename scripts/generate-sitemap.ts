import { writeFileSync } from "fs";
import { resolve } from "path";
import { createClient } from "@supabase/supabase-js";

const BASE_URL = "https://nexvenhub.com";
const SUPABASE_URL = process.env.VITE_SUPABASE_URL;
const SUPABASE_KEY = process.env.VITE_SUPABASE_PUBLISHABLE_KEY;

interface SitemapEntry {
  path: string;
  lastmod?: string;
  changefreq?: "always" | "hourly" | "daily" | "weekly" | "monthly" | "yearly" | "never";
  priority?: string;
}

const entries: SitemapEntry[] = [
  { path: "/", changefreq: "weekly", priority: "1.0" },
  { path: "/marketplace", changefreq: "daily", priority: "0.9" },
  { path: "/soirees", changefreq: "daily", priority: "0.9" },
  { path: "/installer", changefreq: "monthly", priority: "0.5" },
];

async function addDynamicEntries() {
  if (!SUPABASE_URL || !SUPABASE_KEY) {
    console.warn("Supabase env vars missing, skipping dynamic entries");
    return;
  }
  const supabase = createClient(SUPABASE_URL, SUPABASE_KEY);

  const [{ data: providers }, { data: events }] = await Promise.all([
    supabase.from("providers").select("id"),
    supabase.from("party_events").select("id"),
  ]);

  for (const p of providers || []) {
    entries.push({ path: `/marketplace/${p.id}`, changefreq: "weekly", priority: "0.7" });
  }
  for (const e of events || []) {
    entries.push({ path: `/soirees/${e.id}`, changefreq: "weekly", priority: "0.7" });
  }
}

function generateSitemap(entries: SitemapEntry[]) {
  const urls = entries.map((e) =>
    [
      `  <url>`,
      `    <loc>${BASE_URL}${e.path}</loc>`,
      e.lastmod ? `    <lastmod>${e.lastmod}</lastmod>` : null,
      e.changefreq ? `    <changefreq>${e.changefreq}</changefreq>` : null,
      e.priority ? `    <priority>${e.priority}</priority>` : null,
      `  </url>`,
    ]
      .filter(Boolean)
      .join("\n"),
  );

  return [
    `<?xml version="1.0" encoding="UTF-8"?>`,
    `<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">`,
    ...urls,
    `</urlset>`,
  ].join("\n");
}

await addDynamicEntries();
writeFileSync(resolve("public/sitemap.xml"), generateSitemap(entries));
console.log(`sitemap.xml written (${entries.length} entries)`);
