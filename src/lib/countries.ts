// Country names compatible with CountriesNow API (https://countriesnow.space)
// Names must match exactly the country names accepted by /api/v0.1/countries/cities
export const COUNTRIES: string[] = [
  "Morocco",
  "France",
  "Belgium",
  "Switzerland",
  "Luxembourg",
  "Canada",
  "United States",
  "United Kingdom",
  "Germany",
  "Spain",
  "Portugal",
  "Italy",
  "Netherlands",
  "Ireland",
  "Sweden",
  "Norway",
  "Denmark",
  "Finland",
  "Poland",
  "Austria",
  "Greece",
  "Czech Republic",
  "Romania",
  "Hungary",
  "Turkey",
  "Algeria",
  "Tunisia",
  "Egypt",
  "Senegal",
  "Ivory Coast",
  "Cameroon",
  "Nigeria",
  "Ghana",
  "Kenya",
  "South Africa",
  "United Arab Emirates",
  "Saudi Arabia",
  "Qatar",
  "Kuwait",
  "Bahrain",
  "Oman",
  "Jordan",
  "Lebanon",
  "Israel",
  "India",
  "Pakistan",
  "Bangladesh",
  "China",
  "Japan",
  "South Korea",
  "Singapore",
  "Malaysia",
  "Indonesia",
  "Thailand",
  "Vietnam",
  "Philippines",
  "Australia",
  "New Zealand",
  "Brazil",
  "Argentina",
  "Mexico",
  "Chile",
  "Colombia",
  "Peru",
];

const CACHE_KEY = "countries:cities:v1";
type Cache = Record<string, { ts: number; cities: string[] }>;
const TTL_MS = 1000 * 60 * 60 * 24 * 7; // 7 days

const loadCache = (): Cache => {
  try {
    return JSON.parse(localStorage.getItem(CACHE_KEY) || "{}");
  } catch {
    return {};
  }
};

const saveCache = (c: Cache) => {
  try {
    localStorage.setItem(CACHE_KEY, JSON.stringify(c));
  } catch {
    /* ignore */
  }
};

export async function fetchCitiesForCountry(country: string): Promise<string[]> {
  if (!country) return [];
  const cache = loadCache();
  const hit = cache[country];
  if (hit && Date.now() - hit.ts < TTL_MS && Array.isArray(hit.cities)) {
    return hit.cities;
  }
  try {
    const res = await fetch("https://countriesnow.space/api/v0.1/countries/cities", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ country }),
    });
    if (!res.ok) return hit?.cities ?? [];
    const json = await res.json();
    const cities: string[] = Array.isArray(json?.data) ? json.data : [];
    const sorted = Array.from(new Set(cities)).sort((a, b) => a.localeCompare(b));
    cache[country] = { ts: Date.now(), cities: sorted };
    saveCache(cache);
    return sorted;
  } catch {
    return hit?.cities ?? [];
  }
}
