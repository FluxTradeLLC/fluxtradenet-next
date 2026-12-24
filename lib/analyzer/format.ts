import type { Cents } from "./types";

const dollars = new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" });
const wholeDollars = new Intl.NumberFormat("en-US", {
  style: "currency",
  currency: "USD",
  maximumFractionDigits: 0,
});
const longDate = new Intl.DateTimeFormat("en-US", {
  timeZone: "UTC",
  weekday: "short",
  month: "short",
  day: "numeric",
  year: "numeric",
});
const shortDate = new Intl.DateTimeFormat("en-US", { timeZone: "UTC", month: "short", day: "numeric" });

export const formatMoney = (cents: Cents) => dollars.format(cents / 100);
export const formatWholeMoney = (cents: Cents) => wholeDollars.format(cents / 100);
/** Takes a trading day, "YYYY-MM-DD". */
export const formatDay = (day: string) => longDate.format(Date.parse(day));
export const formatShortDay = (day: string) => shortDate.format(Date.parse(day));
export const formatClock = (epochMs: number, timeZone: string) =>
  new Intl.DateTimeFormat("en-US", { timeZone, hour: "numeric", minute: "2-digit", second: "2-digit" }).format(epochMs);
/** "December 24, 2026", for a "YYYY-MM-DD" day. */
export const formatLongDay = (day: string) =>
  new Date(day).toLocaleDateString("en-US", { timeZone: "UTC", dateStyle: "long" });
/** "2 PM ET", for a whole hour in `timeZone`. */
export function formatHour(hour: number, timeZone: string): string {
  const zone = new Intl.DateTimeFormat("en-US", { timeZone, timeZoneName: "shortGeneric" })
    .formatToParts(0)
    .find((part) => part.type === "timeZoneName")?.value;
  return `${((hour + 11) % 12) + 1} ${hour < 12 ? "AM" : "PM"} ${zone ?? ""}`.trim();
}
/** A share as a whole percent, without rounding a real chance to 0% or 100%. */
export function formatShare(count: number, total: number): string {
  const percent = Math.round((count / total) * 100);
  if (percent === 0 && count > 0) return "<1%";
  if (percent === 100 && count < total) return ">99%";
  return `${percent}%`;
}
/** "45s", "4m 12s" or "2h 5m". */
export function formatDuration(ms: number): string {
  const seconds = Math.round(ms / 1000);
  if (seconds < 60) return `${seconds}s`;
  const minutes = Math.floor(seconds / 60);
  if (minutes < 60) return `${minutes}m ${seconds % 60}s`;
  return `${Math.floor(minutes / 60)}h ${minutes % 60}m`;
}
export const plural = (count: number, noun: string) => `${count.toLocaleString("en-US")} ${noun}${count === 1 ? "" : "s"}`;
