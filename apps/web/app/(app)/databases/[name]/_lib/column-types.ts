const NUMERIC = /^(smallint|integer|bigint|numeric|decimal|real|double precision|money|oid|smallserial|serial|bigserial)\b/;

export function isNumericType(type: string) {
  return !type.endsWith("]") && NUMERIC.test(type);
}

export function isJsonType(type: string) {
  return type === "json" || type === "jsonb";
}

export function defaultColumnWidth(type: string) {
  if (type.endsWith("]")) return 220;
  if (type === "boolean") return 96;
  if (type === "uuid") return 300;
  if (type === "smallint" || type === "integer" || type === "oid") return 110;
  if (isNumericType(type)) return 140;
  if (type === "date") return 120;
  if (type.startsWith("timestamp")) return 210;
  if (type.startsWith("time")) return 130;
  if (isJsonType(type)) return 260;
  return 200;
}
