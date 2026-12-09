"use client";

import dynamic from "next/dynamic";
import { useRef, useState } from "react";
import { Skeleton } from "@/components/ui/skeleton";
import { useSchema } from "../../_hooks/use-schema";
import { useRunQuery } from "../_hooks/use-run-query";
import { loadDraft, saveDraft } from "../_lib/draft";
import type { EditorHandle, EditorState } from "./editor-handle";
import { ResultsPane } from "./results-pane";
import { SplitPane } from "./split-pane";
import { SqlToolbar } from "./sql-toolbar";

const SqlEditor = dynamic(() => import("./sql-editor").then((module) => module.SqlEditor), {
  ssr: false,
  loading: () => <Skeleton className="m-4 h-5 w-64" />,
});

export function SqlView({ name }: { name: string }) {
  const { data: schema } = useSchema(name);
  const { outcome, runId, running, run } = useRunQuery(name);
  const editor = useRef<EditorHandle>(null);
  const [initialDoc] = useState(() => loadDraft(name));
  const current = useRef<EditorState>({ doc: initialDoc, from: 0, to: 0 });
  const [canRun, setCanRun] = useState(initialDoc.trim() !== "");
  const [hasSelection, setHasSelection] = useState(false);

  const onChange = (state: EditorState) => {
    if (state.doc !== current.current.doc) saveDraft(name, state.doc);
    current.current = state;
    setCanRun(state.doc.trim() !== "");
    setHasSelection(state.doc.slice(state.from, state.to).trim() !== "");
  };

  const execute = () => {
    const { doc, from, to } = current.current;
    const selected = doc.slice(from, to).trim() !== "";
    const request = selected ? { doc, from, to } : { doc, from: 0, to: doc.length };
    if (running || doc.slice(request.from, request.to).trim() === "") return;
    run(request, {
      onSuccess: (result) => editor.current?.markError(result.kind === "sql-error" ? (result.location?.offset ?? null) : null),
      onSettled: () => editor.current?.focus(),
    });
  };

  return (
    <div className="flex h-full min-h-0 flex-col">
      <SqlToolbar
        name={name}
        running={running}
        canRun={canRun}
        hasSelection={hasSelection}
        onRun={execute}
        onLoad={(sql) => editor.current?.replaceDoc(sql)}
      />
      <div className="min-h-0 flex-1">
        <SplitPane
          top={<SqlEditor initialDoc={initialDoc} schema={schema} onChange={onChange} onRun={execute} editorRef={editor} />}
          bottom={<ResultsPane outcome={outcome} runId={runId} running={running} />}
        />
      </div>
    </div>
  );
}
