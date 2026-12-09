export type EditorState = { doc: string; from: number; to: number };

export type EditorHandle = {
  replaceDoc: (doc: string) => void;
  markError: (offset: number | null) => void;
  focus: () => void;
};
