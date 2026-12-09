"use client";

import { autocompletion, closeBrackets, closeBracketsKeymap } from "@codemirror/autocomplete";
import { defaultKeymap, history, historyKeymap } from "@codemirror/commands";
import { PostgreSQL, sql } from "@codemirror/lang-sql";
import { bracketMatching } from "@codemirror/language";
import { Compartment, EditorState as CmState, Prec } from "@codemirror/state";
import { EditorView, highlightActiveLine, highlightActiveLineGutter, keymap, lineNumbers, drawSelection } from "@codemirror/view";
import { useEffect, useImperativeHandle, useRef, type Ref } from "react";
import type { Schema } from "../../_lib/types";
import { sqlNamespace } from "../_lib/sql-namespace";
import type { EditorHandle, EditorState } from "./editor-handle";
import { editorTheme } from "./editor-theme";
import { errorMark, markError } from "./error-mark";

type Props = {
  initialDoc: string;
  schema: Schema | undefined;
  onChange: (state: EditorState) => void;
  onRun: () => void;
  editorRef: Ref<EditorHandle>;
};

function language(schema: Schema | undefined) {
  return sql({ dialect: PostgreSQL, schema: schema ? sqlNamespace(schema) : undefined, defaultSchema: "public" });
}

export function SqlEditor({ initialDoc, schema, onChange, onRun, editorRef }: Props) {
  const host = useRef<HTMLDivElement>(null);
  const view = useRef<EditorView | null>(null);
  const languageSlot = useRef(new Compartment());
  const initial = useRef(initialDoc);
  const callbacks = useRef({ onChange, onRun });

  useEffect(() => {
    callbacks.current = { onChange, onRun };
  });

  useEffect(() => {
    const editor = new EditorView({
      parent: host.current!,
      state: CmState.create({
        doc: initial.current,
        extensions: [
          lineNumbers(),
          highlightActiveLine(),
          highlightActiveLineGutter(),
          drawSelection(),
          bracketMatching(),
          closeBrackets(),
          history(),
          autocompletion(),
          languageSlot.current.of(language(undefined)),
          editorTheme,
          errorMark,
          EditorView.contentAttributes.of({ "aria-label": "SQL editor" }),
          Prec.highest(
            keymap.of([
              {
                key: "Mod-Enter",
                run: () => {
                  callbacks.current.onRun();
                  return true;
                },
              },
            ]),
          ),
          keymap.of([...closeBracketsKeymap, ...defaultKeymap, ...historyKeymap]),
          EditorView.updateListener.of((update) => {
            if (!update.docChanged && !update.selectionSet) return;
            const { from, to } = update.state.selection.main;
            callbacks.current.onChange({ doc: update.state.doc.toString(), from, to });
          }),
        ],
      }),
    });
    view.current = editor;
    return () => {
      editor.destroy();
      view.current = null;
    };
  }, []);

  useEffect(() => {
    view.current?.dispatch({ effects: languageSlot.current.reconfigure(language(schema)) });
  }, [schema]);

  useImperativeHandle(editorRef, () => ({
    replaceDoc: (doc) => {
      const editor = view.current;
      if (!editor) return;
      editor.dispatch({ changes: { from: 0, to: editor.state.doc.length, insert: doc }, selection: { anchor: doc.length } });
      editor.focus();
    },
    markError: (offset) => {
      if (view.current) markError(view.current, offset);
    },
    focus: () => view.current?.focus(),
  }));

  return <div ref={host} className="h-full min-h-0 [&_.cm-editor]:h-full" />;
}
