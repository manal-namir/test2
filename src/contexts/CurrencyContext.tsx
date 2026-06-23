import { createContext, useContext, useEffect, useMemo, useState, ReactNode } from "react";
import {
  CurrencyCode,
  CURRENCIES,
  formatPrice as fmt,
} from "@/lib/currency";

const STORAGE_KEY = "nexvenhub-currency";

type Ctx = {
  currency: CurrencyCode;
  setCurrency: (c: CurrencyCode) => void;
  format: (amountMAD: number | null | undefined, opts?: { freeLabel?: string }) => string;
};

const CurrencyContext = createContext<Ctx | null>(null);

export const CurrencyProvider = ({ children }: { children: ReactNode }) => {
  const [currency, setCurrencyState] = useState<CurrencyCode>("MAD");

  useEffect(() => {
    setCurrencyState("MAD");
    try { localStorage.setItem(STORAGE_KEY, "MAD"); } catch {}
  }, []);

  const setCurrency = (c: CurrencyCode) => {
    setCurrencyState(c);
    try { localStorage.setItem(STORAGE_KEY, c); } catch {}
  };


  const value = useMemo<Ctx>(
    () => ({
      currency,
      setCurrency,
      format: (amountMAD, opts) => fmt(amountMAD ?? 0, currency, opts),
    }),
    [currency],
  );

  return <CurrencyContext.Provider value={value}>{children}</CurrencyContext.Provider>;
};

export function useCurrency() {
  const ctx = useContext(CurrencyContext);
  if (!ctx) throw new Error("useCurrency must be used within CurrencyProvider");
  return ctx;
}
