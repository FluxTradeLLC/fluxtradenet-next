import Link from "next/link";
import { InfoPage, Section } from "@/components/analyzer/InfoPage";
import { MATCH_TOLERANCE_MS } from "@/lib/analyzer/borrow";
import { HORIZON_DAYS, MIN_DAYS, SIMULATIONS, SMALL_SAMPLE_DAYS } from "@/lib/analyzer/odds";
import { CAP_PERCENTS, SIZES } from "@/lib/analyzer/what-if";
import { contentLinkClass, contentListClass } from "@/lib/content-ui";
import { pageMetadata } from "@/lib/seo";

const page = {
  path: "/analyzer/methodology",
  title: "How the Prop Firm Trade Analyzer Works | FluxTrade",
  description:
    "How we replay a NinjaTrader 8 export against evaluation rules: drawdown floors, best and worst points, pass odds, what-if tests, and what an export can't show.",
};
export const metadata = pageMetadata(page);

const list = (values: number[]) => new Intl.ListFormat("en-US").format(values.map((value) => `${value}%`));

export default function MethodologyPage() {
  return (
    <InfoPage
      path={page.path}
      crumb="How it works"
      title="How the analyzer works"
      description="It replays your closed trades in order, applies the firm's rules after each one, and stops at the first pass or failure."
    >
      <Section title="Reading your export">
        <p>
          The analyzer reads the Trades grid from NinjaTrader 8&apos;s Trade Performance window. It uses each
          trade&apos;s account, instrument, direction, size, prices, times, profit and fees. It also uses MAE and MFE,
          which are the worst and best points a trade reached while it was open.
        </p>
        <p>
          Results are after fees. If the file doesn&apos;t make clear whether profit already includes them, or whether
          amounts are in dollars, points or ticks, the analyzer asks you.
        </p>
        <p>
          Rows that were open at the same time in one account count as one trade, because the account carried their risk
          together. When you upload several files, a trade that appears in more than one is counted once.
        </p>
      </Section>

      <Section title="Replaying the evaluation">
        <p>For each trade, in the order they closed, the analyzer:</p>
        <ol className="ml-4 list-inside list-decimal space-y-2">
          <li>Places it in a trading day, using the hour the firm&apos;s day ends.</li>
          <li>Checks its size against the contract limit.</li>
          <li>Checks its worst point and its close against the drawdown floor and the daily loss limit.</li>
          <li>Updates the balance, and moves the floor if the rules say so.</li>
          <li>Checks the profit target, minimum trading days and consistency rule.</li>
        </ol>
        <p>
          If a daily loss limit only stops trading, the day ends at the limit and later trades that day are left out. All
          amounts are kept in whole cents, so nothing is lost to rounding along the way.
        </p>
      </Section>

      <Section title="When the result is uncertain">
        <p>
          An export shows how far a trade went each way, but not which came first. That matters when a floor follows your
          open profit. So the analyzer runs everything twice, once with each trade&apos;s best point first and once with
          its worst point first. If the two disagree, it says the result is uncertain instead of picking one.
        </p>
        <p>
          If trades have no usable MAE or MFE, it says the drawdown can&apos;t be verified, unless closed trades alone
          already broke a rule.
        </p>
      </Section>

      <Section title="Accounts run by a trade copier">
        <p>
          Copied accounts often export without real MAE and MFE. If you say which account was copied, and it&apos;s in
          your upload, the analyzer can borrow them. It matches trades in the same instrument and direction that opened
          and closed within {MATCH_TOLERANCE_MS / 1000} seconds of each other, and scales them by size. It can also
          suggest trades that seem to be missing from the export. These results are labeled as estimates.
        </p>
      </Section>

      <Section title="Pass odds">
        <p>
          The full report runs {SIMULATIONS.toLocaleString("en-US")}{" "}simulated evaluations. Each one draws whole trading
          days from your history at random, and the same day can come up more than once. A day&apos;s trades stay together
          and in order. If the firm sets no time limit, a simulation that hasn&apos;t passed or failed after{" "}
          {HORIZON_DAYS} trading days counts as unfinished.
        </p>
        <p>
          Odds need at least {MIN_DAYS} trading days, and carry a small-sample warning below {SMALL_SAMPLE_DAYS}. They
          describe your past days shuffled, not the future. They can&apos;t foresee new market conditions, or changes in
          how you trade.
        </p>
      </Section>

      <Section title="What-if tests">
        <p>Each test changes your trades in one way and repeats the same simulated days:</p>
        <ul className={contentListClass}>
          <li>Trading {list(SIZES)} of your size, in whole contracts.</li>
          <li>
            Stopping for the day after losing about {list(CAP_PERCENTS)} of the maximum drawdown. The trade that crosses
            the line keeps its full loss.
          </li>
          <li>Taking no new trades after a certain hour.</li>
        </ul>
        <p>
          These are tests in hindsight, not recommendations. When you try several changes on the same history, the best one
          usually looks better than it really is.
        </p>
      </Section>

      <Section title="What it can't check">
        <ul className={contentListClass}>
          <li>Rules that aren&apos;t in our list for that account, such as news restrictions or banned strategies.</li>
          <li>Trades that aren&apos;t in your export, and positions that were still open.</li>
          <li>How your fills would have differed at another firm or data feed.</li>
          <li>Anything after the evaluation, such as funded account and payout rules.</li>
        </ul>
        <p>
          Each evaluation&apos;s rules come from a dated file based on the firm&apos;s official page.{" "}
          <Link href="/analyzer#evaluations" className={contentLinkClass}>
            See which evaluations are available
          </Link>
          .
        </p>
      </Section>
    </InfoPage>
  );
}
