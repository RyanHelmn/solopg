export type PickerKind = "date" | "datetime";

const DATE = /^(\d{4}-\d{2}-\d{2})$/;
const TIMESTAMP = /^(\d{4}-\d{2}-\d{2})[ T](\d{2}:\d{2}:\d{2})(\.\d+)?(Z|[+-]\d{2}(?::?\d{2})?)?$/;

export function pickerKind(type: string): PickerKind | null {
  if (type.endsWith("]")) return null;
  if (type === "date") return "date";
  return type.startsWith("timestamp") ? "datetime" : null;
}

export function toPickerValue(text: string, kind: PickerKind) {
  if (kind === "date") return DATE.exec(text)?.[1] ?? "";
  const match = TIMESTAMP.exec(text);
  return match ? `${match[1]}T${match[2]}` : "";
}

export function applyPickedDate(text: string, picked: string, kind: PickerKind) {
  if (picked === "") return text;
  if (kind === "date") return picked.slice(0, 10);
  const [date, rawTime = "00:00"] = picked.split("T");
  const time = rawTime.length === 5 ? `${rawTime}:00` : rawTime.slice(0, 8);
  const match = TIMESTAMP.exec(text);
  return `${date} ${time}${match?.[3] ?? ""}${match?.[4] ?? ""}`;
}
