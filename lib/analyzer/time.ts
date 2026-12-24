import type { DateOrder, ParsedTrade, WallTime } from "./types";

const DATE_TIME =
  /^(\d{1,2})\/(\d{1,2})\/(\d{4})\s+(\d{1,2}):(\d{2})(?::(\d{2}))?(?:\s*([AP])\.?M\.?)?$/i;

export function parseWallTime(text: string, order: DateOrder): WallTime | null {
  const match = DATE_TIME.exec(text.trim());
  if (!match) return null;

  const first = Number(match[1]);
  const second = Number(match[2]);
  const [month, day] = order === "MDY" ? [first, second] : [second, first];
  const year = Number(match[3]);
  let hour = Number(match[4]);
  const meridiem = match[7]?.toUpperCase();
  if (meridiem) {
    if (hour < 1 || hour > 12) return null;
    hour = (hour % 12) + (meridiem === "P" ? 12 : 0);
  }

  const wall = { year, month, day, hour, minute: Number(match[5]), second: Number(match[6] ?? 0) };
  const check = new Date(wallToUtcMs(wall));
  const valid =
    check.getUTCMonth() === month - 1 &&
    check.getUTCDate() === day &&
    check.getUTCHours() === hour &&
    check.getUTCMinutes() === wall.minute &&
    check.getUTCSeconds() === wall.second;
  return valid ? wall : null;
}

/** Returns null when every date reads equally well either way round. */
export function detectDateOrder(cells: string[]): DateOrder | null {
  let mdy = false;
  let dmy = false;
  for (const cell of cells) {
    const match = DATE_TIME.exec(cell.trim());
    if (!match) continue;
    if (Number(match[2]) > 12) mdy = true;
    if (Number(match[1]) > 12) dmy = true;
  }
  if (mdy === dmy) return null;
  return mdy ? "MDY" : "DMY";
}

/** The wall time as if it were UTC. Good for ordering, not a real instant. */
export function wallToUtcMs(wall: WallTime): number {
  return Date.UTC(wall.year, wall.month - 1, wall.day, wall.hour, wall.minute, wall.second);
}

const formatters = new Map<string, Intl.DateTimeFormat>();

function formatterFor(timeZone: string): Intl.DateTimeFormat {
  let formatter = formatters.get(timeZone);
  if (!formatter) {
    formatter = new Intl.DateTimeFormat("en-US", {
      timeZone,
      hourCycle: "h23",
      year: "numeric",
      month: "numeric",
      day: "numeric",
      hour: "numeric",
      minute: "numeric",
      second: "numeric",
    });
    formatters.set(timeZone, formatter);
  }
  return formatter;
}

export function instantToWall(epochMs: number, timeZone: string): WallTime {
  const wall: Record<string, number> = {};
  for (const part of formatterFor(timeZone).formatToParts(epochMs)) {
    if (part.type !== "literal") wall[part.type] = Number(part.value);
  }
  return wall as unknown as WallTime;
}

/**
 * Converts a wall time to a real instant. A time repeated when clocks go back
 * resolves to its first occurrence; one skipped when they go forward moves
 * past the gap. Futures are closed at both moments.
 */
export function wallToInstant(wall: WallTime, timeZone: string): number {
  const target = wallToUtcMs(wall);
  const offsetAt = (ms: number) => wallToUtcMs(instantToWall(ms, timeZone)) - ms;
  const day = 24 * 60 * 60 * 1000;
  const before = offsetAt(target - day);
  const after = offsetAt(target + day);
  const candidates = [target - before, target - after]
    .filter((ms) => wallToUtcMs(instantToWall(ms, timeZone)) === target)
    .sort((a, b) => a - b);
  return candidates[0] ?? target - before;
}

export interface SessionRollover {
  /** 24-hour "HH:MM" at which the next trading day begins. */
  time: string;
  /** IANA zone the rollover is defined in. */
  timeZone: string;
}

/** Trading day as "YYYY-MM-DD". Weekend dates belong to Monday. */
export function tradingDay(epochMs: number, rollover: SessionRollover): string {
  const parsed = /^([01]\d|2[0-3]):([0-5]\d)$/.exec(rollover.time);
  if (!parsed) throw new Error(`Invalid session rollover time: ${rollover.time}`);

  const wall = instantToWall(epochMs, rollover.timeZone);
  const date = new Date(Date.UTC(wall.year, wall.month - 1, wall.day));
  if (wall.hour * 60 + wall.minute >= Number(parsed[1]) * 60 + Number(parsed[2])) {
    date.setUTCDate(date.getUTCDate() + 1);
  }
  while (date.getUTCDay() === 0 || date.getUTCDay() === 6) {
    date.setUTCDate(date.getUTCDate() + 1);
  }
  return date.toISOString().slice(0, 10);
}

export interface TimedTrade extends ParsedTrade {
  entryMs: number;
  exitMs: number;
  /** The day the trade closed, which is when its P&L counts. */
  tradingDay: string;
}

/** Applies the export's time zone, then orders trades by exit time. */
export function assignTimes(
  trades: ParsedTrade[],
  exportTimeZone: string,
  rollover: SessionRollover,
): TimedTrade[] {
  return trades
    .map((trade) => {
      const exitMs = wallToInstant(trade.exitTime, exportTimeZone);
      return {
        ...trade,
        entryMs: wallToInstant(trade.entryTime, exportTimeZone),
        exitMs,
        tradingDay: tradingDay(exitMs, rollover),
      };
    })
    .sort((a, b) => a.exitMs - b.exitMs || a.entryMs - b.entryMs || a.line - b.line);
}
