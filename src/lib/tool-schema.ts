export type ToolSchemaField = {
  name: string;
  type: string;
  description?: string;
  required: boolean;
};

type JsonSchemaObject = {
  type?: string | string[];
  description?: string;
  default?: unknown;
  enum?: unknown[];
  properties?: Record<string, JsonSchemaObject>;
  required?: string[];
  items?: JsonSchemaObject;
};

function primarySchemaType(schema?: JsonSchemaObject): string {
  if (!schema?.type) return "any";
  return Array.isArray(schema.type) ? schema.type[0] ?? "any" : schema.type;
}

function buildSampleValue(key: string, schema?: JsonSchemaObject): unknown {
  if (!schema || typeof schema !== "object") {
    return `{{input.${key}}}`;
  }
  if (schema.default !== undefined) {
    return schema.default;
  }
  if (Array.isArray(schema.enum) && schema.enum.length > 0) {
    return schema.enum[0];
  }

  const type = primarySchemaType(schema);
  if (type === "object") {
    if (schema.properties && Object.keys(schema.properties).length > 0) {
      const nested: Record<string, unknown> = {};
      for (const [childKey, childSchema] of Object.entries(schema.properties)) {
        nested[childKey] = buildSampleValue(`${key}.${childKey}`, childSchema);
      }
      return nested;
    }
    return {};
  }
  if (type === "array") {
    if (schema.items) {
      return [buildSampleValue(`${key}_item`, schema.items)];
    }
    return [];
  }
  if (type === "number" || type === "integer") {
    return 0;
  }
  if (type === "boolean") {
    return false;
  }
  return `{{input.${key}}}`;
}

export function getToolSchemaFields(
  parameters?: Record<string, unknown> | null
): ToolSchemaField[] {
  if (!parameters || typeof parameters !== "object") return [];
  const schema = parameters as JsonSchemaObject;
  const props = schema.properties;
  if (!props || typeof props !== "object" || Array.isArray(props)) return [];

  const requiredSet = new Set(Array.isArray(schema.required) ? schema.required : []);
  return Object.entries(props).map(([name, propSchema]) => {
    const prop = propSchema && typeof propSchema === "object" ? propSchema : undefined;
    return {
      name,
      type: primarySchemaType(prop),
      description: typeof prop?.description === "string" ? prop.description : undefined,
      required: requiredSet.has(name),
    };
  });
}

export function buildToolArgsTemplate(
  parameters?: Record<string, unknown> | null
): string {
  if (!parameters || typeof parameters !== "object") return "{}";
  const schema = parameters as JsonSchemaObject;
  const props = schema.properties;
  if (!props || typeof props !== "object" || Array.isArray(props)) return "{}";

  const entries = Object.entries(props);
  if (entries.length === 0) return "{}";

  const template: Record<string, unknown> = {};
  for (const [key, propSchema] of entries) {
    template[key] = buildSampleValue(key, propSchema);
  }
  return JSON.stringify(template, null, 2);
}

export function isToolMissingAuth(
  tool?: { type?: string; config?: Record<string, unknown> | null } | null
): boolean {
  if (!tool || tool.type === "BUILTIN") return false;
  const cfg = (tool.config ?? {}) as { headers?: Record<string, unknown> };
  const rawAuth = cfg.headers?.Authorization ?? cfg.headers?.authorization ?? "";
  return !String(rawAuth).trim();
}
