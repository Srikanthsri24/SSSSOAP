"use client";

import { useEffect, useRef, useState, type KeyboardEvent, type PointerEvent } from "react";
import { ClipboardPen, GripVertical } from "lucide-react";
import "./registration-launcher.css";

type Point = { x: number; y: number };
const storageKey = "parthiyatra-launcher-position";
const arrowDirections: Record<string, Point> = {
  ArrowLeft: { x: -1, y: 0 },
  ArrowRight: { x: 1, y: 0 },
  ArrowUp: { x: 0, y: -1 },
  ArrowDown: { x: 0, y: 1 },
};

function constrain(point: Point, element: HTMLElement): Point {
  const margin = 12;
  return {
    x: Math.max(margin, Math.min(point.x, window.innerWidth - element.offsetWidth - margin)),
    y: Math.max(margin, Math.min(point.y, window.innerHeight - element.offsetHeight - margin)),
  };
}

export default function RegistrationLauncher() {
  const launcher = useRef<HTMLDivElement>(null);
  const drag = useRef<{ pointer: number; start: Point; position: Point } | null>(null);
  const [point, setPoint] = useState<Point | null>(null);

  useEffect(() => {
    const element = launcher.current;
    if (!element) return;
    try {
      const initial = JSON.parse(window.localStorage.getItem(storageKey) ?? "null");
      if (Number.isFinite(initial?.x) && Number.isFinite(initial?.y)) {
        setPoint(constrain(initial, element));
      }
    } catch {
      // A blocked or invalid storage entry leaves the default placement available.
    }
    const resize = () => setPoint((previous) => previous && constrain(previous, element));
    window.addEventListener("resize", resize);
    return () => window.removeEventListener("resize", resize);
  }, []);

  function save(next: Point | null) {
    setPoint(next);
    try {
      if (next) window.localStorage.setItem(storageKey, JSON.stringify(next));
      else window.localStorage.removeItem(storageKey);
    } catch {
      // Placement remains usable for the current page if storage is unavailable.
    }
  }

  function start(event: PointerEvent<HTMLButtonElement>) {
    if (event.button !== 0 || !launcher.current) return;
    const { x, y } = launcher.current.getBoundingClientRect();
    drag.current = {
      pointer: event.pointerId, start: { x: event.clientX, y: event.clientY }, position: { x, y },
    };
    event.currentTarget.setPointerCapture(event.pointerId);
  }

  function position(event: PointerEvent<HTMLButtonElement>) {
    if (drag.current?.pointer !== event.pointerId || !launcher.current) return;
    const { start, position } = drag.current;
    return constrain({ x: position.x + event.clientX - start.x, y: position.y + event.clientY - start.y }, launcher.current);
  }

  function moveWithKeyboard(event: KeyboardEvent<HTMLButtonElement>) {
    if (!launcher.current) return;
    const direction = arrowDirections[event.key];
    if (event.key === "Home") {
      event.preventDefault();
      save(null);
    } else if (direction) {
      event.preventDefault();
      const { x, y } = launcher.current.getBoundingClientRect();
      save(constrain({ x: x + 24 * direction.x, y: y + 24 * direction.y }, launcher.current));
    }
  }

  return (
    <div ref={launcher} className="registration-launcher" style={point ? { left: point.x, top: point.y, right: "auto", bottom: "auto" } : undefined}>
      <a href="/register/">
        <ClipboardPen size={20} aria-hidden />
        <span>Register<span className="registration-launcher-event">AP Youth Parthi Yatra 2027</span></span>
      </a>
      <button type="button" aria-label="Move registration button" aria-describedby="registration-move-help"
        title="Drag to move. Use arrow keys or Home to reset."
        onKeyDown={moveWithKeyboard} onPointerDown={start}
        onPointerMove={(event) => { const next = position(event); if (next) setPoint(next); }}
        onPointerUp={(event) => { const next = position(event); if (next) save(next); drag.current = null; }}
        onLostPointerCapture={() => { drag.current = null; }}>
        <GripVertical size={19} aria-hidden />
      </button>
      <span id="registration-move-help" className="sr-only">Drag this handle or use the arrow keys. Press Home to restore the default position.</span>
    </div>
  );
}
