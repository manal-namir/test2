import { Coins } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { useCurrency } from "@/contexts/CurrencyContext";
import { CURRENCY_LIST } from "@/lib/currency";

export const CurrencyToggle = () => {
  const { currency, setCurrency } = useCurrency();

  return (
    <DropdownMenu modal={false}>
      <DropdownMenuTrigger asChild>
        <Button variant="ghost" size="icon" aria-label="Devise" title={`Devise: ${currency}`}>
          <Coins className="h-5 w-5" />
          <span className="sr-only">{currency}</span>
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="max-h-80 overflow-y-auto">
        <DropdownMenuLabel>Devise</DropdownMenuLabel>
        <DropdownMenuSeparator />
        {CURRENCY_LIST.map((c) => (
          <DropdownMenuItem
            key={c.code}
            onClick={() => setCurrency(c.code)}
            className={currency === c.code ? "font-semibold" : ""}
          >
            <span className="mr-2">{c.flag}</span>
            <span className="mr-2 w-10 font-mono text-xs">{c.code}</span>
            <span className="text-muted-foreground">{c.label}</span>
          </DropdownMenuItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  );
};
