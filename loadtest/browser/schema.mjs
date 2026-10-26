// Small response validator for the OpenAPI constructs present in this contract.
// Error messages contain schema paths only, never returned private values.
export function assertSchema(value, schema, definitions, path = "$") {
  if (!schema) return;
  if (schema.$ref) return assertSchema(value, definitions[schema.$ref.split("/").at(-1)], definitions, path);
  const fail = () => {
    throw new Error(`Response contract mismatch at ${path}`);
  };
  if (schema.anyOf || schema.oneOf) {
    const choices = schema.anyOf ?? schema.oneOf;
    let accepted = 0;
    for (const item of choices) {
      try {
        assertSchema(value, item, definitions, path);
        accepted++;
      } catch {
        /* Try the next declared alternative. */
      }
    }
    if (!accepted || (schema.oneOf && accepted !== 1)) fail();
    return;
  }
  const types = schema.type === undefined ? [] : Array.isArray(schema.type) ? schema.type : [schema.type];
  const actual = value === null ? "null" : Array.isArray(value) ? "array" : typeof value;
  if (
    types.length &&
    !types.includes(actual) &&
    !(actual === "number" && Number.isInteger(value) && types.includes("integer"))
  )
    fail();
  if (schema.enum && !schema.enum.some((item) => JSON.stringify(item) === JSON.stringify(value))) fail();
  if (Object.hasOwn(schema, "const") && JSON.stringify(value) !== JSON.stringify(schema.const)) fail();
  if (value === null) return;
  if (typeof value === "string") {
    if (
      (schema.minLength !== undefined && value.length < schema.minLength) ||
      (schema.maxLength !== undefined && value.length > schema.maxLength)
    )
      fail();
    if (schema.pattern && !new RegExp(schema.pattern, "u").test(value)) fail();
    if (schema.format === "uuid" && !/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i.test(value))
      fail();
    if (schema.format === "date-time" && !Number.isFinite(Date.parse(value))) fail();
  }
  if (
    typeof value === "number" &&
    (!Number.isFinite(value) ||
      (schema.minimum !== undefined && value < schema.minimum) ||
      (schema.maximum !== undefined && value > schema.maximum))
  )
    fail();
  if (Array.isArray(value)) {
    if (
      (schema.minItems !== undefined && value.length < schema.minItems) ||
      (schema.maxItems !== undefined && value.length > schema.maxItems)
    )
      fail();
    if (schema.uniqueItems && new Set(value.map((item) => JSON.stringify(item))).size !== value.length) fail();
    for (const item of value) assertSchema(item, schema.items, definitions, `${path}[]`);
  } else if (typeof value === "object") {
    for (const key of schema.required ?? [])
      if (!Object.hasOwn(value, key)) throw new Error(`Missing response field ${path}.${key}`);
    for (const [key, item] of Object.entries(value)) {
      const property = schema.properties?.[key];
      if (!property && schema.additionalProperties === false) fail();
      assertSchema(
        item,
        property ?? (typeof schema.additionalProperties === "object" ? schema.additionalProperties : null),
        definitions,
        `${path}.${/^[a-zA-Z0-9_]+$/.test(key) ? key : "[key]"}`,
      );
    }
  }
}
