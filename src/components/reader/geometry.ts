import type { Rect } from "@/types";

export type Tool = "select" | "highlight" | "underline" | "important" | "pencil" | "marker" | "eraser" | "sticky";
export type Rotation = 0 | 90 | 180 | 270;
type Point = [number, number];

/** Maps a point on the unrotated page (fractions) to the rotated view. */
export function toView([x, y]: Point, rotation: Rotation): Point {
  if (rotation === 90) return [1 - y, x];
  if (rotation === 180) return [1 - x, 1 - y];
  if (rotation === 270) return [y, 1 - x];
  return [x, y];
}

export function fromView(point: Point, rotation: Rotation): Point {
  return toView(point, ((360 - rotation) % 360) as Rotation);
}

export function mapRect(rect: Rect, map: (point: Point) => Point): Rect {
  const [ax, ay] = map([rect.x, rect.y]);
  const [bx, by] = map([rect.x + rect.w, rect.y + rect.h]);
  return { x: Math.min(ax, bx), y: Math.min(ay, by), w: Math.abs(ax - bx), h: Math.abs(ay - by) };
}

/** Joins the many small boxes of a text selection into one box per line. */
export function mergeLines(rects: Rect[]): Rect[] {
  const lines: Rect[] = [];
  for (const rect of [...rects].sort((a, b) => a.y - b.y || a.x - b.x)) {
    if (rect.w < 0.001 || rect.h < 0.002) continue;
    const line = lines.find((l) => Math.abs(l.y + l.h / 2 - (rect.y + rect.h / 2)) < Math.min(l.h, rect.h) * 0.6 && rect.x <= l.x + l.w + 0.03 && rect.x + rect.w >= l.x - 0.03);
    if (!line) {
      lines.push({ ...rect });
      continue;
    }
    const right = Math.max(line.x + line.w, rect.x + rect.w);
    const bottom = Math.max(line.y + line.h, rect.y + rect.h);
    line.x = Math.min(line.x, rect.x);
    line.y = Math.min(line.y, rect.y);
    line.w = right - line.x;
    line.h = bottom - line.y;
  }
  return lines;
}

export const HIGHLIGHTS = [
  { name: "Yellow", value: "#ffd43b" },
  { name: "Green", value: "#69db7c" },
  { name: "Blue", value: "#74c0fc" },
  { name: "Pink", value: "#faa2c1" },
  { name: "Orange", value: "#ffa94d" },
];
export const PENS = [
  { name: "Ink blue", value: "#1c3faa" },
  { name: "Red", value: "#d6293e" },
  { name: "Green", value: "#0b7d55" },
  { name: "Black", value: "#1b1b24" },
  { name: "Purple", value: "#8d45d1" },
];
