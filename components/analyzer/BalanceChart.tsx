"use client";

import {
  CartesianGrid,
  Line,
  LineChart,
  ReferenceDot,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import type { AccountRules, CaseResult } from "@/lib/analyzer";
import { formatDay, formatMoney, formatShortDay, formatWholeMoney } from "@/lib/analyzer/format";

const BALANCE_COLOR = "#02a357";
const FLOOR_COLOR = "#3987e5";

function LegendItem({ color, children }: { color: string; children: string }) {
  return (
    <li className="flex items-center gap-2">
      <span aria-hidden="true" className="h-0.5 w-4" style={{ backgroundColor: color, printColorAdjust: "exact" }} />
      {children}
    </li>
  );
}

interface Point {
  index: number;
  day: string | null;
  balance: number;
  floor: number;
  failed?: boolean;
}

function toPoints(result: CaseResult, start: number, drawdown: number): Point[] {
  const points: Point[] = [{ index: 0, day: null, balance: start, floor: start - drawdown }];
  for (const step of result.steps) {
    if (step.action !== "skipped") {
      points.push({ index: points.length, day: step.tradingDay, balance: step.balanceCents, floor: step.floorCents });
    }
  }
  if (result.failure) {
    points.push({
      index: points.length,
      day: result.failure.tradingDay,
      balance: result.failure.valueCents,
      floor: result.failure.floorCents,
      failed: true,
    });
  }
  return points;
}

/** Last balance of each day, for the table that stands in for the chart. */
function toDays(points: Point[]): Point[] {
  const days = new Map<string, Point>();
  for (const point of points) if (point.day) days.set(point.day, point);
  return [...days.values()];
}

type Props = { result: CaseResult; rules: AccountRules; full: boolean };

/** The full version adds the drawdown floor, and lists every trade. */
export function BalanceChart({ result, rules, full }: Props) {
  const start = rules.startingBalance;
  const target = start + rules.profitTarget;
  const points = toPoints(result, start, rules.drawdown.amount);
  const rows = full ? points.slice(1) : toDays(points);
  const last = points[points.length - 1];

  // One tick where each day begins.
  const ticks = points.filter((p, i) => p.day && p.day !== points[i - 1]?.day).map((p) => p.index);
  const values = [...points.map((p) => p.balance), ...(full ? points.map((p) => p.floor) : []), start, target];
  const closest = Math.min(...points.map((p) => p.balance - p.floor));
  const pad = 25_000;
  const domain = [
    Math.floor((Math.min(...values) - pad) / 50_000) * 50_000,
    Math.ceil((Math.max(...values) + pad) / 50_000) * 50_000,
  ];

  const chart = (size: { width?: number; height?: number } = {}) => (
    <LineChart {...size} data={points} margin={{ top: 16, right: 16, bottom: 4, left: 0 }} accessibilityLayer={false}>
      <CartesianGrid stroke="#1f1f1f" vertical={false} />
      <XAxis
        dataKey="index"
        type="number"
        domain={[0, "dataMax"]}
        ticks={ticks}
        tickFormatter={(index: number) => formatShortDay(points[index]?.day ?? "")}
        minTickGap={28}
        tick={{ fill: "#b8b8c0", fontSize: 12 }}
        stroke="#2a2a2a"
        tickLine={false}
      />
      <YAxis
        domain={domain}
        tickFormatter={formatWholeMoney}
        tick={{ fill: "#b8b8c0", fontSize: 12 }}
        width={68}
        axisLine={false}
        tickLine={false}
      />
      <Tooltip
        cursor={{ stroke: "#b8b8c0", strokeWidth: 1 }}
        content={({ active, payload }) => {
          const point = payload?.[0]?.payload as Point | undefined;
          if (!active || !point) return null;
          return (
            <div className="rounded-xl border border-border bg-surface-elevated px-3 py-2 text-sm">
              <p className="font-semibold text-white tabular-nums">{formatMoney(point.balance)}</p>
              {full ? <p className="text-muted tabular-nums">Floor {formatMoney(point.floor)}</p> : null}
              <p className="text-muted">
                {point.day ? formatDay(point.day) : "Starting balance"}
                {point.failed ? ", rule broken" : ""}
              </p>
            </div>
          );
        }}
      />
      <ReferenceLine
        y={target}
        stroke="#8a8a94"
        strokeDasharray="4 4"
        label={{ value: "Profit target", position: "insideBottomLeft", fill: "#b8b8c0", fontSize: 12 }}
      />
      <ReferenceLine y={start} stroke="#4a4a52" />
      {full ? (
        <Line
          dataKey="floor"
          type="linear"
          stroke={FLOOR_COLOR}
          strokeWidth={2}
          dot={false}
          activeDot={{ r: 4, stroke: "#0a0a0a", strokeWidth: 2 }}
          isAnimationActive={false}
        />
      ) : null}
      <Line
        dataKey="balance"
        type="linear"
        stroke={BALANCE_COLOR}
        strokeWidth={2}
        dot={points.length <= 2 ? { r: 4, fill: BALANCE_COLOR } : false}
        activeDot={{ r: 5, stroke: "#0a0a0a", strokeWidth: 2 }}
        isAnimationActive={false}
      />
      {last.failed ? (
        <ReferenceDot
          x={last.index}
          y={last.balance}
          r={6}
          fill="#f87171"
          stroke="#0a0a0a"
          strokeWidth={2}
          label={{ value: "✕ Failed", position: "left", fill: "#ffffff", fontSize: 12 }}
        />
      ) : null}
    </LineChart>
  );

  return (
    <figure>
      <figcaption className="text-sm font-medium text-white">
        {full ? "Account balance and drawdown floor after each trade" : "Account balance after each trade"}
      </figcaption>
      {full ? (
        <>
          <ul className="mt-2 flex gap-5 text-sm text-muted">
            <LegendItem color={BALANCE_COLOR}>Balance</LegendItem>
            <LegendItem color={FLOOR_COLOR}>Drawdown floor</LegendItem>
          </ul>
          <p className="mt-2 max-w-prose text-sm text-muted">
            {last.failed
              ? "The floor is the lowest the account may go. "
              : `The closest any trade closed to the floor was ${formatMoney(closest)} above it. `}
            Open losses can come closer than the closing balances shown here.
          </p>
        </>
      ) : null}
      <div className="mt-3 h-64 w-full sm:h-72 print:hidden" aria-hidden="true">
        <ResponsiveContainer width="100%" height="100%">
          {chart()}
        </ResponsiveContainer>
      </div>
      {/* A chart that fits itself to the screen comes out blank on paper. */}
      <div className="mt-3 hidden print:block" aria-hidden="true">
        {chart({ width: 680, height: 260 })}
      </div>
      <details className="mt-3 text-sm">
        <summary className="cursor-pointer text-muted hover:text-white">Show balances as a table</summary>
        <table className="mt-3 w-full max-w-md text-left tabular-nums">
          <thead className="text-muted">
            <tr>
              <th scope="col" className="py-1 font-medium">Trading day</th>
              <th scope="col" className="py-1 text-right font-medium">{full ? "Balance" : "Last balance"}</th>
              {full ? <th scope="col" className="py-1 text-right font-medium">Floor</th> : null}
            </tr>
          </thead>
          <tbody className="text-white">
            {rows.map((point) => (
              <tr key={point.index} className="border-t border-border">
                <td className="py-1">
                  {formatDay(point.day!)}
                  {point.failed ? " (failed)" : ""}
                </td>
                <td className="py-1 text-right">{formatMoney(point.balance)}</td>
                {full ? <td className="py-1 text-right">{formatMoney(point.floor)}</td> : null}
              </tr>
            ))}
          </tbody>
        </table>
      </details>
    </figure>
  );
}
