import { z } from "zod";

const PORT_KEYS = ["PG_PORT", "POOLER_PORT", "API_PORT", "WEB_PORT"];
const VALUE = /^[A-Za-z0-9._:/-]*$/;
const VALUE_MESSAGE = "Use only letters, digits and . _ : / -";

function valueSchema(key: string) {
  const value = z.string().regex(VALUE, VALUE_MESSAGE);
  if (!PORT_KEYS.includes(key)) return value;
  return value.refine((v) => /^\d+$/.test(v) && Number(v) >= 1 && Number(v) <= 65535, {
    message: "Enter a port number between 1 and 65535.",
  });
}

export function settingsSchema(keys: string[]) {
  return z.object(Object.fromEntries(keys.map((key) => [key, valueSchema(key)])));
}
