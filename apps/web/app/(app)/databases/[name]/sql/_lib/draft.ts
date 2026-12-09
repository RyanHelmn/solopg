function key(name: string) {
  return `solopg:sql-draft:${name}`;
}

export function loadDraft(name: string) {
  return typeof window === "undefined" ? "" : (localStorage.getItem(key(name)) ?? "");
}

export function saveDraft(name: string, doc: string) {
  if (doc === "") localStorage.removeItem(key(name));
  else localStorage.setItem(key(name), doc);
}
