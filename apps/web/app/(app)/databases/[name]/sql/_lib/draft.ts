function key(name: string) {
  return `solopg:sql-draft:${name}`;
}

export function loadDraft(name: string) {
  if (typeof window === "undefined") return "";
  try {
    return localStorage.getItem(key(name)) ?? "";
  } catch {
    return "";
  }
}

export function saveDraft(name: string, doc: string) {
  try {
    if (doc === "") localStorage.removeItem(key(name));
    else localStorage.setItem(key(name), doc);
  } catch {}
}
