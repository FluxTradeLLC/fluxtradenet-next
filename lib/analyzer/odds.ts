import { runDays, type PathCase, type TradingDay } from "./engine";
import type { Position } from "./positions";
import type { AccountRules } from "./rules";

export const SIMULATIONS = 10_000;
/** With fewer days than this, no odds are given at all. */
export const MIN_DAYS = 20;
/** With fewer days than this, the odds come with a warning. */
export const SMALL_SAMPLE_DAYS = 60;
/** How long a simulated evaluation runs if the firm sets no time limit. */
export const HORIZON_DAYS = 60;
/** Fixed, so the same trades always give the same odds. */
const SEED = 20_260_508;

export interface OutcomeCounts {
  passed: number;
  failed: number;
  unfinished: number;
  /** Trading days until the pass, over the simulations that passed. */
  medianDaysToPass: number | null;
}

export interface Odds {
  simulations: number;
  /** Trading days each simulation may last. */
  horizonDays: number;
  pessimistic: OutcomeCounts;
  optimistic: OutcomeCounts;
}

/** Which historical day each simulated day repeats. */
export interface Draws {
  simulations: number;
  horizonDays: number;
  days: Uint32Array;
}

/** Trades grouped by the trading day they closed on, oldest first. */
export function groupByDay(positions: Position[]): Map<string, Position[]> {
  const days = new Map<string, Position[]>();
  for (const position of positions) {
    const day = days.get(position.tradingDay);
    if (day) day.push(position);
    else days.set(position.tradingDay, [position]);
  }
  return days;
}

/** mulberry32: small, fast and the same in every browser. */
function randomFrom(seed: number): () => number {
  let state = seed;
  return () => {
    state = (state + 0x6d2b79f5) | 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * Picks the days for every simulation. Reusing one set of draws for several
 * versions of the same history means their odds differ only by the change made.
 */
export function drawDays(
  historyDays: number,
  rules: AccountRules,
  { simulations = SIMULATIONS, seed = SEED } = {},
): Draws {
  if (historyDays === 0) throw new Error("There are no trading days to draw from.");
  // One day past a time limit is enough to run into it.
  const horizonDays = rules.timeLimit ? rules.timeLimit.days + 1 : HORIZON_DAYS;
  const random = randomFrom(seed);
  const days = new Uint32Array(simulations * horizonDays);
  for (let i = 0; i < days.length; i++) days[i] = Math.floor(random() * historyDays);
  return { simulations, horizonDays, days };
}

const DAY_MS = 24 * 60 * 60 * 1000;

/** Weekdays from the first trading day to the last, per day actually traded. */
function weekdaysPerTradingDay(days: string[]): number {
  let weekdays = 0;
  for (let ms = Date.parse(days[0]); ms <= Date.parse(days[days.length - 1]); ms += DAY_MS) {
    const weekday = new Date(ms).getUTCDay();
    if (weekday !== 0 && weekday !== 6) weekdays++;
  }
  return Math.max(1, weekdays / days.length);
}

/**
 * Runs the evaluation many times on days drawn from `history`, keeping each
 * day's trades together and in order. `history` lists every trading day, and
 * may hold empty ones if a what-if test removed all of a day's trades.
 */
export function simulate(
  history: { tradingDay: string; positions: Position[] }[],
  rules: AccountRules,
  draws: Draws,
): Odds {
  const { simulations, horizonDays } = draws;
  // Time limits run on days off too, so simulated days keep the trader's pace.
  const pace = weekdaysPerTradingDay(history.map((day) => day.tradingDay));
  const elapsed = Array.from({ length: horizonDays }, (_, i) => {
    const weekday = Math.floor(i * pace);
    return rules.timeLimit?.unit === "calendar"
      ? Math.floor(weekday / 5) * 7 + (weekday % 5) + 1
      : weekday + 1;
  });

  const count = (path: PathCase): OutcomeCounts => {
    const counts = { passed: 0, failed: 0, unfinished: 0 };
    const daysToPass: number[] = [];
    let reached = 0;
    function* days(simulation: number): Generator<TradingDay> {
      for (let i = 0; i < horizonDays; i++) {
        reached = i + 1;
        const day = history[draws.days[simulation * horizonDays + i]];
        yield { tradingDay: day.tradingDay, elapsed: elapsed[i], positions: day.positions };
      }
    }
    for (let simulation = 0; simulation < simulations; simulation++) {
      const { status } = runDays(days(simulation), rules, path, false);
      counts[status]++;
      if (status === "passed") daysToPass.push(reached);
    }
    daysToPass.sort((a, b) => a - b);
    return { ...counts, medianDaysToPass: daysToPass[Math.floor(daysToPass.length / 2)] ?? null };
  };

  return {
    simulations,
    horizonDays,
    pessimistic: count("pessimistic"),
    optimistic: count("optimistic"),
  };
}
