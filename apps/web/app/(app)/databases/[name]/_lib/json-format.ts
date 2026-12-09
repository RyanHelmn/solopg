const CLOSERS: Record<string, string> = { "{": "}", "[": "]" };

export function formatJsonText(text: string) {
  const stack: string[] = [];
  let out = "";
  let inString = false;
  let opened = false;
  const indent = () => "\n" + "  ".repeat(stack.length);
  for (let i = 0; i < text.length; i++) {
    const char = text[i];
    if (inString) {
      out += char;
      if (char === "\\") out += text[++i] ?? "";
      else if (char === '"') inString = false;
      continue;
    }
    if (char === '"') {
      inString = true;
      out += char;
    } else if (char === "{" || char === "[") {
      opened = true;
      let next = i + 1;
      while (/\s/.test(text[next] ?? "")) next++;
      if (text[next] === CLOSERS[char]) {
        out += char + CLOSERS[char];
        i = next;
      } else {
        stack.push(CLOSERS[char]);
        out += char + indent();
      }
    } else if (char === "}" || char === "]") {
      if (stack.pop() !== char) return text;
      out += indent() + char;
    } else if (char === ",") {
      out += char + indent();
    } else if (char === ":") {
      out += ": ";
    } else if (!/\s/.test(char)) {
      out += char;
    }
  }
  return !opened || inString || stack.length > 0 ? text : out;
}

export function jsonError(text: string) {
  try {
    JSON.parse(text);
    return null;
  } catch (error) {
    return error instanceof Error ? error.message : "Not valid JSON.";
  }
}
