/** Must match the Stripe price in the backend's helpers/strategyPricing.js. */
export const REPORT_PRICE = 19;

/** What the paid report adds: [name, description]. */
export const INCLUDED: [string, string][] = [
  ["The exact trade", "Which trade decided the result, explained step by step."],
  ["Balance and drawdown floor", "How close you came to the limit after every trade."],
  ["Consistency", "Your best day against the firm's limit, and the profit it requires."],
  ["40+ statistics", "Profit factor, Sharpe ratio, drawdowns, long and short results, streaks and more."],
  ["Pass odds", "10,000 simulated evaluations drawn from your own trading days. Needs at least 20."],
  ["What-if tests", "Smaller size, a daily loss cap and an earlier cutoff, ranked. Needs at least 20 trading days."],
  ["Saved for you", "Open it again on any device, with your email address or an account."],
  ["Printable PDF", "Save the whole report as a file you can keep."],
];
