import { CONTRACTS } from "./contracts";

const HEADER =
  "Trade number,Instrument,Account,Strategy,Market pos.,Qty,Entry price,Exit price,Entry time,Exit time,Entry name,Exit name,Profit,Cum. net profit,Commission,Clearing Fee,Exchange Fee,IP Fee,NFA Fee,MAE,MFE,ETD,Bars,";
/** Micro contracts, with a starting price somewhere near these. */
const MARKETS = { MES: 6_000, MNQ: 22_000, MYM: 44_000, M2K: 2_300 };

/**
 * A made-up NinjaTrader export, different every time. Nothing steers it toward
 * passing or failing. `random` returns 0 up to 1, and `today` ends the dates.
 */
export function randomSample(random: () => number = Math.random, today = new Date()): string {
  const between = (low: number, high: number) => low + Math.floor(random() * (high - low + 1));
  const symbols = Object.keys(MARKETS) as (keyof typeof MARKETS)[];
  const symbol = symbols[between(0, symbols.length - 1)];
  const { pointValue, tickSize } = CONTRACTS[symbol];
  const tickCents = pointValue * tickSize * 100;
  const feeCents = between(50, 160);

  // The style of this trader: how often they win, how far trades run and how big.
  const winRate = 0.35 + random() * 0.3;
  const winTicks = between(30, 160);
  const lossTicks = between(30, 120);
  const maxSize = between(2, 40);
  const maxTrades = between(1, 6);

  const money = (cents: number) =>
    cents < 0 ? `($${(-cents / 100).toFixed(2)})` : `$${(cents / 100).toFixed(2)}`;
  const lines = [HEADER];
  let price = Math.round((MARKETS[symbol] * (0.9 + random() * 0.2)) / tickSize) * tickSize;
  let total = 0;

  const days: Date[] = [];
  const count = between(20, 45);
  for (let back = 1; days.length < count; back++) {
    const day = new Date(Date.UTC(today.getFullYear(), today.getMonth(), today.getDate() - back));
    if (day.getUTCDay() !== 0 && day.getUTCDay() !== 6) days.unshift(day);
  }
  const last = days[days.length - 1];
  const quarter = Math.ceil((last.getUTCMonth() + 1) / 3) * 3;
  const instrument = `${symbol} ${String(quarter).padStart(2, "0")}-${String(last.getUTCFullYear()).slice(2)}`;

  for (const day of days) {
    const stamp = (minute: number) => {
      const hour = Math.floor(minute / 60);
      const clock = `${((hour + 11) % 12) + 1}:${String(minute % 60).padStart(2, "0")}:00 ${hour < 12 ? "AM" : "PM"}`;
      return `${day.getUTCMonth() + 1}/${day.getUTCDate()}/${day.getUTCFullYear()} ${clock}`;
    };
    let minute = 9 * 60 + between(31, 50);
    for (let trades = between(1, maxTrades); trades > 0; trades--) {
      const long = random() < 0.5;
      const size = between(1, maxSize);
      const ticks = random() < winRate ? between(5, winTicks) : -between(5, lossTicks);
      const value = size * tickCents;
      const fees = size * feeCents;
      const net = Math.round(ticks * value) - fees;
      const mae = Math.round((Math.max(-ticks, 0) + between(0, 25)) * value);
      const mfe = Math.round((Math.max(ticks, 0) + between(0, 40)) * value);
      const exit = price + ticks * tickSize * (long ? 1 : -1);
      const length = between(1, 30);
      total += net;
      lines.push(
        [
          lines.length, instrument, "MADE-UP-SAMPLE", "", long ? "Long" : "Short", size, price.toFixed(2), exit.toFixed(2),
          stamp(minute), stamp(minute + length), "Entry", ticks > 0 ? "Profit target" : "Stop loss",
          money(net), money(total), money(fees), "$0.00", "$0.00", "$0.00", "$0.00",
          money(mae), money(mfe), money(mfe - net), 0, "",
        ].join(","),
      );
      price = exit;
      minute += length + between(3, 30);
    }
  }
  return `${lines.join("\r\n")}\r\n`;
}
