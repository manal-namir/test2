// Provider module engine — shared types & helpers.
// Module schemas are stored in DB (provider_modules.schema).

export type FieldType =
  | "text"
  | "textarea"
  | "number"
  | "boolean"
  | "select"
  | "multiselect"
  | "tags"
  | "url";

export interface ModuleField {
  key: string;
  label: string;
  type: FieldType;
  options?: string[];
  required?: boolean;
  filterable?: boolean;
  placeholder?: string;
  min?: number;
  max?: number;
  unit?: string;
}

export interface ModuleSchema {
  fields: ModuleField[];
}

export interface ProviderModule {
  id: string;
  slug: string;
  name: string;
  description: string | null;
  icon: string | null;
  schema: ModuleSchema;
  sort_order: number;
}

export interface ActiveModule {
  id: string;
  provider_id: string;
  module_slug: string;
  enabled: boolean;
  settings: Record<string, unknown>;
}

export type CustomFieldsByModule = Record<string, Record<string, unknown>>;

export const getModuleValues = (
  custom_fields: unknown,
  slug: string,
): Record<string, unknown> => {
  if (!custom_fields || typeof custom_fields !== "object") return {};
  const all = custom_fields as CustomFieldsByModule;
  return (all[slug] as Record<string, unknown>) ?? {};
};

export const setModuleValues = (
  custom_fields: unknown,
  slug: string,
  values: Record<string, unknown>,
): CustomFieldsByModule => {
  const base: CustomFieldsByModule =
    custom_fields && typeof custom_fields === "object"
      ? { ...(custom_fields as CustomFieldsByModule) }
      : {};
  base[slug] = values;
  return base;
};

export const formatFieldValue = (field: ModuleField, value: unknown): string => {
  if (value === null || value === undefined || value === "") return "—";
  switch (field.type) {
    case "boolean":
      return value ? "Oui" : "Non";
    case "multiselect":
    case "tags":
      return Array.isArray(value) ? value.join(", ") : String(value);
    case "number":
      return field.unit ? `${value} ${field.unit}` : String(value);
    default:
      return String(value);
  }
};
