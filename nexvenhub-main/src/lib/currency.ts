// Système de devises — base = MAD (Dirham marocain).
// Les prix sont stockés en MAD côté backend; on convertit pour l'affichage.

export type CurrencyCode =
  | "MAD"
  | "EUR"
  | "USD"
  | "GBP"
  | "CHF"
  | "CAD"
  | "AED"
  | "SAR"
  | "TND"
  | "DZD"
  | "XOF";

export type CurrencyInfo = {
  code: CurrencyCode;
  symbol: string;
  label: string;
  flag: string;
  // Taux: 1 MAD = X devise (mis à jour manuellement, valeurs indicatives)
  rateFromMAD: number;
  decimals?: number;
};

export const CURRENCIES: Record<CurrencyCode, CurrencyInfo> = {
  MAD: { code: "MAD", symbol: "DH", label: "Dirham marocain", flag: "🇲🇦", rateFromMAD: 1 },
  EUR: { code: "EUR", symbol: "€", label: "Euro", flag: "🇪🇺", rateFromMAD: 0.092 },
  USD: { code: "USD", symbol: "$", label: "US Dollar", flag: "🇺🇸", rateFromMAD: 0.1 },
  GBP: { code: "GBP", symbol: "£", label: "British Pound", flag: "🇬🇧", rateFromMAD: 0.079 },
  CHF: { code: "CHF", symbol: "CHF", label: "Swiss Franc", flag: "🇨🇭", rateFromMAD: 0.088 },
  CAD: { code: "CAD", symbol: "CA$", label: "Canadian Dollar", flag: "🇨🇦", rateFromMAD: 0.137 },
  AED: { code: "AED", symbol: "د.إ", label: "Dirham EAU", flag: "🇦🇪", rateFromMAD: 0.367 },
  SAR: { code: "SAR", symbol: "﷼", label: "Riyal saoudien", flag: "🇸🇦", rateFromMAD: 0.375 },
  TND: { code: "TND", symbol: "DT", label: "Dinar tunisien", flag: "🇹🇳", rateFromMAD: 0.31 },
  DZD: { code: "DZD", symbol: "DA", label: "Dinar algérien", flag: "🇩🇿", rateFromMAD: 13.4 },
  XOF: { code: "XOF", symbol: "CFA", label: "Franc CFA", flag: "🌍", rateFromMAD: 60 },
};

export const CURRENCY_LIST: CurrencyInfo[] = Object.values(CURRENCIES);

// Map pays/locale -> devise par défaut
const COUNTRY_TO_CURRENCY: Record<string, CurrencyCode> = {
  MA: "MAD",
  FR: "EUR", BE: "EUR", DE: "EUR", ES: "EUR", IT: "EUR", PT: "EUR", NL: "EUR", IE: "EUR", LU: "EUR", AT: "EUR", FI: "EUR", GR: "EUR",
  US: "USD",
  GB: "GBP", UK: "GBP",
  CH: "CHF",
  CA: "CAD",
  AE: "AED",
  SA: "SAR",
  TN: "TND",
  DZ: "DZD",
  CI: "XOF", SN: "XOF", BF: "XOF", ML: "XOF", BJ: "XOF", TG: "XOF", NE: "XOF",
};

export function detectCurrencyFromLocale(): CurrencyCode {
  try {
    const langs = navigator.languages?.length ? navigator.languages : [navigator.language];
    for (const lng of langs) {
      const region = lng.split("-")[1]?.toUpperCase();
      if (region && COUNTRY_TO_CURRENCY[region]) return COUNTRY_TO_CURRENCY[region];
    }
    // Timezone fallback (rough): Africa/Casablanca -> MA
    const tz = Intl.DateTimeFormat().resolvedOptions().timeZone || "";
    if (/Casablanca|El_Aaiun/.test(tz)) return "MAD";
    if (/Paris|Brussels|Madrid|Lisbon|Berlin|Rome/.test(tz)) return "EUR";
    if (/London/.test(tz)) return "GBP";
    if (/New_York|Los_Angeles|Chicago|Denver/.test(tz)) return "USD";
    if (/Dubai/.test(tz)) return "AED";
  } catch {}
  return "MAD";
}

export function convertFromMAD(amountMAD: number, code: CurrencyCode): number {
  const info = CURRENCIES[code] ?? CURRENCIES.MAD;
  return amountMAD * info.rateFromMAD;
}

export function formatPrice(
  amountMAD: number | null | undefined,
  code: CurrencyCode,
  opts?: { locale?: string; freeLabel?: string },
): string {
  const value = Number(amountMAD ?? 0);
  if (value === 0 && opts?.freeLabel) return opts.freeLabel;
  const converted = convertFromMAD(value, code);
  const info = CURRENCIES[code] ?? CURRENCIES.MAD;
  const locale = opts?.locale || (typeof navigator !== "undefined" ? navigator.language : "fr-FR");
  try {
    return new Intl.NumberFormat(locale, {
      style: "currency",
      currency: code,
      maximumFractionDigits: converted >= 100 ? 0 : 2,
    }).format(converted);
  } catch {
    const rounded = converted >= 100 ? Math.round(converted) : Math.round(converted * 100) / 100;
    return `${rounded} ${info.symbol}`;
  }
}
