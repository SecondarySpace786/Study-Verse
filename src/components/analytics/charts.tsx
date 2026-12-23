"use client";

import { Table2 } from "lucide-react";
import { useState, type ReactNode } from "react";
import { Area, AreaChart, Bar, BarChart, CartesianGrid, Cell, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { tr } from "@/lib/i18n";
import { Button } from "@/components/ui/button";

export interface Point {
  label: string;
  value: number;
  color?: string;
}

const AXIS = { fontSize: 12, fill: "var(--ink-soft)" };

function Tip({ active, payload, label, format }: { active?: boolean; payload?: readonly { value?: unknown; payload?: Point }[]; label?: ReactNode; format: (value: number) => string }) {
  if (!active || !payload?.length) return null;
  return (
    <div className="rounded-xl border bg-raised px-3 py-2 text-sm shadow-lift">
      <p className="text-ink-soft">{payload[0].payload?.label ?? label}</p>
      <p className="font-bold tabular-nums">{format(Number(payload[0].value))}</p>
    </div>
  );
}

/** Every chart can be read as a table, so no value depends on colour or hovering. */
export function ChartFrame({ points, format, valueName, height = 230, children }: { points: Point[]; format: (value: number) => string; valueName: string; height?: number; children: ReactNode }) {
  const [table, setTable] = useState(false);
  return (
    <div>
      {table ? (
        <div className="scroll-thin overflow-auto" style={{ maxHeight: height }}>
          <table className="w-full text-sm">
            <thead><tr className="border-b text-start text-ink-soft"><th className="py-1.5 text-start font-semibold">{tr("Item")}</th><th className="py-1.5 text-end font-semibold">{valueName}</th></tr></thead>
            <tbody>{points.map((p, i) => <tr key={`${p.label}-${i}`} className="border-b border-line/60"><td className="py-1.5">{tr(p.label)}</td><td className="py-1.5 text-end font-semibold tabular-nums">{format(p.value)}</td></tr>)}</tbody>
          </table>
        </div>
      ) : (
        <div dir="ltr" style={{ height }}>{children}</div>
      )}
      <div className="mt-1 text-end"><Button variant="ghost" size="sm" onClick={() => setTable(!table)}><Table2 /> {table ? tr("Show chart") : tr("Show table")}</Button></div>
    </div>
  );
}

interface ChartProps {
  points: Point[];
  format: (value: number) => string;
  valueName: string;
  height?: number;
  max?: number;
}

export function AreaTrend({ points, format, valueName, height, max }: ChartProps) {
  return (
    <ChartFrame points={points} format={format} valueName={valueName} height={height}>
      <ResponsiveContainer width="100%" height="100%">
        <AreaChart data={points} margin={{ top: 8, right: 8, bottom: 0, left: -12 }}>
          <CartesianGrid vertical={false} stroke="var(--line)" />
          <XAxis dataKey="label" tick={AXIS} tickLine={false} axisLine={{ stroke: "var(--line)" }} minTickGap={24} />
          <YAxis allowDecimals={false} tick={AXIS} tickLine={false} axisLine={false} width={48} domain={[0, max ?? "auto"]} />
          <Tooltip content={<Tip format={format} />} cursor={{ stroke: "var(--ink-faint)" }} />
          <Area dataKey="value" type="monotone" stroke="var(--color-accent-text)" strokeWidth={2} fill="var(--accent)" fillOpacity={0.14} activeDot={{ r: 5, stroke: "var(--surface)", strokeWidth: 2 }} />
        </AreaChart>
      </ResponsiveContainer>
    </ChartFrame>
  );
}

export function LineTrend({ points, format, valueName, height, max }: ChartProps) {
  return (
    <ChartFrame points={points} format={format} valueName={valueName} height={height}>
      <ResponsiveContainer width="100%" height="100%">
        <LineChart data={points} margin={{ top: 8, right: 12, bottom: 0, left: -12 }}>
          <CartesianGrid vertical={false} stroke="var(--line)" />
          <XAxis dataKey="label" tick={AXIS} tickLine={false} axisLine={{ stroke: "var(--line)" }} minTickGap={24} />
          <YAxis allowDecimals={false} tick={AXIS} tickLine={false} axisLine={false} width={48} domain={[0, max ?? "auto"]} />
          <Tooltip content={<Tip format={format} />} cursor={{ stroke: "var(--ink-faint)" }} />
          <Line dataKey="value" type="monotone" stroke="var(--color-accent-text)" strokeWidth={2} dot={{ r: 4, fill: "var(--color-accent-text)", stroke: "var(--surface)", strokeWidth: 2 }} activeDot={{ r: 6 }} />
        </LineChart>
      </ResponsiveContainer>
    </ChartFrame>
  );
}

export function Columns({ points, format, valueName, height, max }: ChartProps) {
  return (
    <ChartFrame points={points} format={format} valueName={valueName} height={height}>
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={points} margin={{ top: 8, right: 8, bottom: 0, left: -12 }}>
          <CartesianGrid vertical={false} stroke="var(--line)" />
          <XAxis dataKey="label" tick={AXIS} tickLine={false} axisLine={{ stroke: "var(--line)" }} minTickGap={8} />
          <YAxis allowDecimals={false} tick={AXIS} tickLine={false} axisLine={false} width={48} domain={[0, max ?? "auto"]} />
          <Tooltip content={<Tip format={format} />} cursor={{ fill: "var(--muted)", opacity: 0.6 }} />
          <Bar dataKey="value" fill="var(--color-accent-text)" radius={[4, 4, 0, 0]} maxBarSize={30} />
        </BarChart>
      </ResponsiveContainer>
    </ChartFrame>
  );
}

/** Subject names sit on the axis, so the colours are a reminder and never the only label. */
export function SubjectBars({ points, format, valueName, max }: ChartProps) {
  return (
    <ChartFrame points={points} format={format} valueName={valueName} height={Math.max(120, points.length * 38 + 30)}>
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={points} layout="vertical" margin={{ top: 0, right: 16, bottom: 0, left: 0 }}>
          <CartesianGrid horizontal={false} stroke="var(--line)" />
          <XAxis type="number" tick={AXIS} tickLine={false} axisLine={false} domain={[0, max ?? "auto"]} />
          <YAxis allowDecimals={false} type="category" dataKey="label" tick={AXIS} tickLine={false} axisLine={false} width={124} interval={0} />
          <Tooltip content={<Tip format={format} />} cursor={{ fill: "var(--muted)", opacity: 0.6 }} />
          <Bar dataKey="value" radius={[0, 4, 4, 0]} maxBarSize={18}>{points.map((p, i) => <Cell key={i} fill={p.color ?? "var(--accent)"} />)}</Bar>
        </BarChart>
      </ResponsiveContainer>
    </ChartFrame>
  );
}
