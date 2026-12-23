"use client";

import { StickyNote } from "lucide-react";
import { useRef, useState, type MouseEvent, type PointerEvent } from "react";
import { tr } from "@/lib/i18n";
import { fromView, mapRect, toView, type Rotation, type Tool } from "@/components/reader/geometry";
import { cn } from "@/lib/utils";
import type { Annotation, Rect } from "@/types";

type NewAnnotation = Omit<Annotation, "id" | "bookId" | "createdAt">;

interface LayerProps {
  page: number;
  width: number;
  height: number;
  rotation: Rotation;
  tool: Tool;
  color: string;
  /** Pages with selectable text use text selection for highlights; scanned pages use a dragged box. */
  hasText: boolean;
  annotations: Annotation[];
  onAdd: (annotation: NewAnnotation) => void;
  onErase: (annotation: Annotation) => void;
  onOpenSticky: (annotation: Annotation) => void;
}

const PEN_WIDTH = { pencil: 0.0028, marker: 0.014 };
type Point = [number, number];

export function AnnotationLayer({ page, width, height, rotation, tool, color, hasText, annotations, onAdd, onErase, onOpenSticky }: LayerProps) {
  const box = useRef<SVGSVGElement>(null);
  const [stroke, setStroke] = useState<Point[]>([]);
  const [area, setArea] = useState<{ from: Point; to: Point } | null>(null);
  const drawing = tool === "pencil" || tool === "marker";
  const boxing = !hasText && (tool === "highlight" || tool === "underline" || tool === "important");
  const catches = drawing || boxing || tool === "eraser" || tool === "sticky";

  const pointOf = (event: MouseEvent): Point => {
    const bounds = box.current!.getBoundingClientRect();
    const clampUnit = (v: number) => Math.min(1, Math.max(0, v));
    return [clampUnit((event.clientX - bounds.left) / bounds.width), clampUnit((event.clientY - bounds.top) / bounds.height)];
  };
  const erase = (event: PointerEvent) => {
    const id = document.elementFromPoint(event.clientX, event.clientY)?.closest("[data-annotation]")?.getAttribute("data-annotation");
    const target = annotations.find((a) => a.id === id);
    if (target) onErase(target);
  };

  const down = (event: PointerEvent<SVGSVGElement>) => {
    if (!catches || tool === "sticky" || !event.isPrimary || event.button !== 0) return;
    event.currentTarget.setPointerCapture(event.pointerId);
    const point = pointOf(event);
    if (tool === "eraser") erase(event);
    else if (drawing) setStroke([point]);
    else setArea({ from: point, to: point });
  };
  const move = (event: PointerEvent<SVGSVGElement>) => {
    if (!event.isPrimary || !event.buttons) return;
    if (tool === "eraser") erase(event);
    else if (stroke.length) setStroke([...stroke, pointOf(event)]);
    else if (area) setArea({ ...area, to: pointOf(event) });
  };
  const up = () => {
    if (stroke.length > 1) {
      const kind = tool === "marker" ? "marker" : "pencil";
      onAdd({ page, kind: "ink", color, width: PEN_WIDTH[kind], points: stroke.map((p) => fromView(p, rotation)) });
    }
    if (area) {
      const rect = boxOf(area);
      if (rect.w > 0.01 && rect.h > 0.004) onAdd({ page, kind: tool as "highlight" | "underline" | "important", color, rects: [mapRect(rect, (p) => fromView(p, rotation))] });
    }
    setStroke([]);
    setArea(null);
  };

  const line = (points: Point[]) => points.map(([x, y], i) => `${i ? "L" : "M"}${(x * width).toFixed(1)} ${(y * height).toFixed(1)}`).join("");
  const preview = area && boxOf(area);

  return (
    <>
      <svg
        ref={box}
        viewBox={`0 0 ${width} ${height}`}
        className={cn("absolute inset-0 z-2 size-full mix-blend-multiply [.pdf-night_&]:mix-blend-normal", catches ? "touch-none" : "pointer-events-none", drawing && "cursor-crosshair", boxing && "cursor-crosshair", tool === "eraser" && "cursor-cell", tool === "sticky" && "cursor-copy")}
        onClick={(event) => tool === "sticky" && onAdd({ page, kind: "sticky", color, at: fromView(pointOf(event), rotation), text: "" })}
        onPointerDown={down}
        onPointerMove={move}
        onPointerUp={up}
        onPointerCancel={up}
      >
        {annotations.map((a) => (
          <g key={a.id} data-annotation={a.id} className={tool === "eraser" ? "pointer-events-auto" : ""}>
            {a.kind === "ink" && a.points && (
              <path d={line(a.points.map((p) => toView(p, rotation)))} fill="none" stroke={a.color} strokeWidth={(a.width ?? PEN_WIDTH.pencil) * width} strokeLinecap="round" strokeLinejoin="round" opacity={(a.width ?? 0) > 0.01 ? 0.45 : 0.95} style={{ pointerEvents: tool === "eraser" ? "stroke" : "none" }} />
            )}
            {a.rects?.map((r, i) => <Mark key={i} kind={a.kind} color={a.color} rect={mapRect(r, (p) => toView(p, rotation))} width={width} height={height} />)}
          </g>
        ))}
        {stroke.length > 1 && <path d={line(stroke)} fill="none" stroke={color} strokeWidth={PEN_WIDTH[tool === "marker" ? "marker" : "pencil"] * width} strokeLinecap="round" strokeLinejoin="round" opacity={tool === "marker" ? 0.45 : 0.95} />}
        {preview && <Mark kind={tool as Annotation["kind"]} color={color} rect={preview} width={width} height={height} />}
      </svg>
      {annotations.filter((a) => a.kind === "sticky" && a.at).map((a) => {
        const [x, y] = toView(a.at!, rotation);
        return (
          <button
            key={a.id}
            type="button"
            data-annotation={a.id}
            title={a.text || tr("Empty note")}
            aria-label={tr("Sticky note: {0}", a.text || tr("empty"))}
            onClick={() => (tool === "eraser" ? onErase(a) : onOpenSticky(a))}
            style={{ left: `${x * 100}%`, top: `${y * 100}%`, background: a.color }}
            className="absolute z-3 grid size-8 -translate-x-1/2 -translate-y-1/2 place-items-center rounded-lg rounded-ee-none text-[#1b1b24] shadow-md transition hover:scale-110"
          >
            <StickyNote className="size-4.5" />
          </button>
        );
      })}
    </>
  );
}

function boxOf({ from, to }: { from: Point; to: Point }): Rect {
  return { x: Math.min(from[0], to[0]), y: Math.min(from[1], to[1]), w: Math.abs(from[0] - to[0]), h: Math.abs(from[1] - to[1]) };
}

function Mark({ kind, color, rect, width, height }: { kind: Annotation["kind"]; color: string; rect: Rect; width: number; height: number }) {
  const x = rect.x * width;
  const y = rect.y * height;
  const w = rect.w * width;
  const h = rect.h * height;
  if (kind === "underline") return <><rect x={x} y={y} width={w} height={h} fill="transparent" /><line x1={x} x2={x + w} y1={y + h} y2={y + h} stroke={color} strokeWidth={Math.max(2, width * 0.003)} strokeLinecap="round" /></>;
  if (kind === "important") return <><rect x={x} y={y} width={w} height={h} rx={3} fill="#f03e3e" opacity={0.13} /><rect x={x - 7} y={y} width={4} height={h} rx={2} fill="#e03131" /></>;
  return <rect x={x} y={y} width={w} height={h} rx={2} fill={color} opacity={0.42} />;
}
