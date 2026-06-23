import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Badge } from "@/components/ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Button } from "@/components/ui/button";
import { X, Plus } from "lucide-react";
import { useState } from "react";
import type { ModuleField } from "@/lib/providerModules";

interface Props {
  field: ModuleField;
  value: unknown;
  onChange: (v: unknown) => void;
}

export const DynamicFieldRenderer = ({ field, value, onChange }: Props) => {
  const [tagDraft, setTagDraft] = useState("");

  switch (field.type) {
    case "text":
    case "url":
      return (
        <div className="space-y-1.5">
          <Label>{field.label}{field.required && <span className="text-destructive"> *</span>}</Label>
          <Input
            type={field.type === "url" ? "url" : "text"}
            value={(value as string) ?? ""}
            placeholder={field.placeholder}
            onChange={(e) => onChange(e.target.value)}
          />
        </div>
      );

    case "textarea":
      return (
        <div className="space-y-1.5">
          <Label>{field.label}</Label>
          <Textarea
            value={(value as string) ?? ""}
            placeholder={field.placeholder}
            onChange={(e) => onChange(e.target.value)}
            rows={3}
          />
        </div>
      );

    case "number":
      return (
        <div className="space-y-1.5">
          <Label>{field.label}{field.unit ? ` (${field.unit})` : ""}</Label>
          <Input
            type="number"
            value={value === null || value === undefined ? "" : (value as number)}
            min={field.min}
            max={field.max}
            onChange={(e) => onChange(e.target.value === "" ? null : Number(e.target.value))}
          />
        </div>
      );

    case "boolean":
      return (
        <div className="flex items-center justify-between rounded-lg border border-border/60 bg-muted/20 p-3">
          <Label className="cursor-pointer">{field.label}</Label>
          <Switch checked={!!value} onCheckedChange={onChange} />
        </div>
      );

    case "select":
      return (
        <div className="space-y-1.5">
          <Label>{field.label}</Label>
          <Select value={(value as string) ?? ""} onValueChange={onChange}>
            <SelectTrigger><SelectValue placeholder="Choisir…" /></SelectTrigger>
            <SelectContent>
              {(field.options ?? []).map((opt) => (
                <SelectItem key={opt} value={opt}>{opt}</SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      );

    case "multiselect": {
      const selected = Array.isArray(value) ? (value as string[]) : [];
      const toggle = (opt: string) => {
        onChange(selected.includes(opt) ? selected.filter((s) => s !== opt) : [...selected, opt]);
      };
      return (
        <div className="space-y-1.5">
          <Label>{field.label}</Label>
          <div className="flex flex-wrap gap-2">
            {(field.options ?? []).map((opt) => {
              const on = selected.includes(opt);
              return (
                <button
                  key={opt}
                  type="button"
                  onClick={() => toggle(opt)}
                  className={`rounded-full border px-3 py-1 text-xs font-medium transition ${
                    on
                      ? "border-primary bg-primary text-primary-foreground"
                      : "border-border/60 bg-card text-muted-foreground hover:border-primary/40"
                  }`}
                >
                  {opt}
                </button>
              );
            })}
          </div>
        </div>
      );
    }

    case "tags": {
      const tags = Array.isArray(value) ? (value as string[]) : [];
      const add = () => {
        const v = tagDraft.trim();
        if (!v || tags.includes(v)) return;
        onChange([...tags, v]);
        setTagDraft("");
      };
      return (
        <div className="space-y-1.5">
          <Label>{field.label}</Label>
          <div className="flex gap-2">
            <Input
              value={tagDraft}
              onChange={(e) => setTagDraft(e.target.value)}
              placeholder="Ajouter…"
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  e.preventDefault();
                  add();
                }
              }}
            />
            <Button type="button" variant="outline" size="icon" onClick={add}>
              <Plus className="h-4 w-4" />
            </Button>
          </div>
          {tags.length > 0 && (
            <div className="flex flex-wrap gap-1.5 pt-1">
              {tags.map((t) => (
                <Badge key={t} variant="secondary" className="gap-1">
                  {t}
                  <button
                    type="button"
                    onClick={() => onChange(tags.filter((x) => x !== t))}
                    className="opacity-60 hover:opacity-100"
                  >
                    <X className="h-3 w-3" />
                  </button>
                </Badge>
              ))}
            </div>
          )}
        </div>
      );
    }

    default:
      return null;
  }
};
