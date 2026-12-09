import { StateEffect, StateField } from "@codemirror/state";
import { Decoration, EditorView } from "@codemirror/view";

const setErrorMark = StateEffect.define<number | null>();

const errorField = StateField.define({
  create: () => Decoration.none,
  update(marks, transaction) {
    for (const effect of transaction.effects) {
      if (!effect.is(setErrorMark)) continue;
      if (effect.value === null) return Decoration.none;
      const { doc } = transaction.state;
      if (doc.length === 0) return Decoration.none;
      const start = Math.min(effect.value, doc.length - 1);
      const word = transaction.state.wordAt(start);
      const end = word && word.to > start ? word.to : start + 1;
      return Decoration.set([Decoration.mark({ class: "cm-sql-error" }).range(start, end)]);
    }
    return transaction.docChanged ? Decoration.none : marks;
  },
  provide: (field) => EditorView.decorations.from(field),
});

export const errorMark = [errorField];

export function markError(view: EditorView, offset: number | null) {
  const cursor = offset === null ? {} : { selection: { anchor: Math.min(offset, view.state.doc.length) }, scrollIntoView: true };
  view.dispatch({ effects: setErrorMark.of(offset), ...cursor });
}
