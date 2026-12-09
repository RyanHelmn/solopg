"use client";

import { useRef, useState, type KeyboardEvent, type PointerEvent, type ReactNode } from "react";

const MIN = 0.15;
const MAX = 0.85;
const STEP = 0.05;

function clamp(ratio: number) {
  return Math.min(MAX, Math.max(MIN, ratio));
}

export function SplitPane({ top, bottom }: { top: ReactNode; bottom: ReactNode }) {
  const container = useRef<HTMLDivElement>(null);
  const [ratio, setRatio] = useState(0.45);
  const [dragging, setDragging] = useState(false);

  const onPointerMove = (event: PointerEvent) => {
    if (!dragging || !container.current) return;
    const rect = container.current.getBoundingClientRect();
    if (rect.height > 0) setRatio(clamp((event.clientY - rect.top) / rect.height));
  };
  const onKeyDown = (event: KeyboardEvent) => {
    const delta = event.key === "ArrowUp" ? -STEP : event.key === "ArrowDown" ? STEP : 0;
    if (delta === 0) return;
    event.preventDefault();
    setRatio((current) => clamp(current + delta));
  };

  return (
    <div ref={container} className="flex h-full min-h-0 flex-col">
      <div className="min-h-0 overflow-hidden" style={{ height: `${ratio * 100}%` }}>
        {top}
      </div>
      <div
        role="separator"
        aria-orientation="horizontal"
        aria-label="Resize editor and results"
        aria-valuemin={MIN * 100}
        aria-valuemax={MAX * 100}
        aria-valuenow={Math.round(ratio * 100)}
        tabIndex={0}
        onPointerDown={(event) => {
          event.currentTarget.setPointerCapture(event.pointerId);
          setDragging(true);
        }}
        onPointerMove={onPointerMove}
        onPointerUp={() => setDragging(false)}
        onPointerCancel={() => setDragging(false)}
        onKeyDown={onKeyDown}
        className="relative h-1.5 shrink-0 cursor-row-resize touch-none border-y bg-muted outline-none hover:bg-accent focus-visible:bg-accent focus-visible:ring-2 focus-visible:ring-ring data-[dragging=true]:bg-accent"
        data-dragging={dragging}
      />
      <div className="min-h-0 flex-1">{bottom}</div>
    </div>
  );
}
