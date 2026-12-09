const WHOLE_RANGES: Record<string, [bigint, bigint]> = {
  smallint: [-32768n, 32767n],
  integer: [-2147483648n, 2147483647n],
  bigint: [-9223372036854775808n, 9223372036854775807n],
  oid: [0n, 4294967295n],
};
const DECIMAL = /^(numeric|decimal|real|double precision)\b/;
const NUMBER = /^[+-]?((\d+\.?\d*|\.\d+)(e[+-]?\d+)?|infinity|inf)$|^nan$/i;
const UUID = /^\{?[0-9a-f]{8}-?[0-9a-f]{4}-?[0-9a-f]{4}-?[0-9a-f]{4}-?[0-9a-f]{12}\}?$/i;

export function invalidReason(type: string, text: string) {
  const value = text.trim();
  const range = WHOLE_RANGES[type];
  if (range) {
    if (!/^[+-]?\d+$/.test(value)) return "Enter a whole number";
    const whole = BigInt(value);
    return whole < range[0] || whole > range[1] ? `Out of range for ${type}` : null;
  }
  if (type.endsWith("]")) return null;
  if (DECIMAL.test(type)) return NUMBER.test(value) ? null : "Enter a number";
  if (type === "uuid") return UUID.test(value) ? null : "Enter a UUID";
  return null;
}
