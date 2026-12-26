# FluxTrade website

The Next.js site at www.fluxtrade.net. Its API and Stripe code live in the
separate `fluxtradenet-node` project. Most of this file is about the Prop Firm
Trade Analyzer at `/analyzer`.

## Setup

You need Node 22 and, for the browser tests, Google Chrome.

```bash
npm install
npm run dev
```

The site runs at http://localhost:3000. Buying a report also needs the backend
on port 4000: run `yarn run dev` in `fluxtradenet-node`, which starts the server
and the Stripe CLI together. The free result works without it.

Both `package-lock.json` and `yarn.lock` are tracked. If you change a
dependency, update both.

### Environment variables

Put these in `.env.local`, which git ignores. Everything that starts with
`NEXT_PUBLIC_` ends up in the browser, so never put a secret in one.

| Name | What it's for |
| --- | --- |
| `NEXT_PUBLIC_API_URL` | Address of the backend, without `/api`. Defaults to `http://localhost:4000`. |
| `NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY` | Sign-in. |
| `CLERK_SECRET_KEY` | Sign-in, server side. Secret. |
| `NEXT_PUBLIC_RECAPTCHA_SITE_KEY` | Contact and sign-up forms. |
| `NEXT_PUBLIC_STRIPE_ENV` | `LOCAL` or `PRODUCTION`. Picks the subscription prices, not the report's. |
| `NEXT_PUBLIC_APP_URL` | Optional. Address used in sign-in redirects when there is no browser. |

The analyzer adds no variables here. It uses these, which the backend already
has:

| Backend name | What it's for |
| --- | --- |
| `STRIPE_KEY` | A test key sells the test price, and a live key sells the live one. Secret. |
| `CLIENT_URL` | Where Stripe sends the buyer back to. It must be the exact address they left, because the trades are saved per address. Locally `http://localhost:3000`, live `https://www.fluxtrade.net`. |
| `CONVEX_URL`, `INTERNAL_API_SECRET` | The database, and the secret it shares with the backend, which must be the same in Convex. The secret also protects emailed links, so changing it ends links already sent. Secret. |
| `EMAIL_ACCOUNT_APP_PASSWORD` | Sends the emails. Secret. |

## How the analyzer fits together

| Where | What |
| --- | --- |
| `lib/analyzer/` | Parser, rules engine, odds, what-ifs and statistics. No React. |
| `components/analyzer/` | The tool, the saved reports and the payment steps. |
| `content/sample-report/` | The anonymized trades behind `/analyzer/sample-report`. |
| `content/prop-rules/` | One JSON file for each version of each account's rules. |
| `app/analyzer/` | The tool's page, one page per account, and the pages about the tool. |
| `fluxtradenet-node/routes/analyzer.js` | Starts a checkout and confirms a payment. |
| `fluxtradenet-node/routes/analyzerReports.js` | Saves, lists, opens, emails and deletes paid reports. |
| `fluxtradenet-node/convex/analyzerReports.ts` | The database side of those. |

Trades are read in the browser and stay there unless a report is bought. To buy one:

1. The trades are saved in the browser's IndexedDB under a random report ID.
2. The backend gets that ID and creates a $19 Stripe checkout.
3. Stripe sends the buyer back with the report ID and a session ID.
4. The backend asks Stripe whether that session paid for that report, and the
   report unlocks. This check is repeated each time the report is opened.
5. The browser sends the report's files and settings, compressed, to the backend.
   It checks the payment again and saves them in Convex under the email address
   from Stripe. No other request may carry trades, and Stripe never gets any.

### Opening a report again

`/analyzer/reports` lists a buyer's reports on any device. The backend accepts
either proof:

- **A link sent to the address that paid.** It holds an encrypted pass that works
  for 60 minutes.
- **A signed-in Clerk user** who has confirmed that address with a code, a link or
  Google, or whose account the report was added to. Password sign-up on this site
  doesn't confirm addresses, so it isn't proof by itself. Opening an emailed link
  while signed in adds the report to the account.

A saved report keeps the trades it was bought for. Deleting one erases the trades
and address, and keeps the ID so that an old browser copy can't restore it.

### Emailing a report

The form above a paid report emails a link to any address, filled in with the
signed-in user's own. The link opens that one report at `/analyzer/shared`, read
only, for 30 days or until the report is deleted. To send one, the browser must
show a fingerprint of the trades, because the payment link alone may have leaked.
Each report can be emailed 10 times a day. That count is kept in memory, so it
starts again when the backend restarts.

### Sample data

"Try sample data" makes up a new export in the browser on every click, with
`lib/analyzer/random-sample.ts`. The results aren't steered either way.

### The sample report

`/analyzer/sample-report` is worked out from `content/sample-report/trades.csv`
when the site is built. After changing how reports look or are calculated, run
`npm run sample-pdf` with the site running, to update its PDF.
`scripts/make-sample-report.ts` rebuilds the CSV from exports in `private/`.

The price is set in Stripe. The page's own wording comes from `REPORT_PRICE` in
`lib/analyzer/report-offer.ts`. Change both together.

## Checks

```bash
npm test            # Parser, engine, odds and rule files
npm run typecheck
npm run lint
npm run build       # Also fails if a rule file isn't valid
npm run test:e2e    # Upload, payment and page tests in Chrome
```

The browser tests use the dev server on port 3000, and start it if it isn't
running. They stand in for the backend and Stripe, so they never charge anyone.
To test a production build instead:

```bash
npm run build && npx next start -p 3100
E2E_BASE_URL=http://localhost:3100 npm run test:e2e
```

To try a real Stripe test payment, run both projects with a test `STRIPE_KEY`,
upload an export, choose an evaluation and pay with card
`4242 4242 4242 4242`, any future date and any CVC.

To run an export through the engine in the terminal:

```bash
npm run analyze -- --account NAME --rules topstep-50k file.csv
```

Real exports contain account numbers. Keep them in `private/`, which git ignores.

## Adding a firm's rules

Use only the firm's official rules page, never memory or a third-party summary.

1. Copy `content/prop-rules/_template.json` to `<id>.v1.json`, for example
   `some-firm-50k.v1.json`. The `id` and `version` inside must match the name.
2. Fill in every field. Amounts are in dollars. `lib/analyzer/rules.ts` explains
   each one.
3. Leave `"status": "draft"` while you work. Drafts appear in development only.
4. Set `sourceUrl` and `lastVerified`, then change the status to `"public"`. Set
   `effectiveDate` only if the firm gives one.
5. Run `npm test` and `npm run build`. The build stops if anything is missing.

The new account appears in the tool, gets its own page at
`/analyzer/rules/<id>`, joins its firm's page at `/analyzer/rules/<firm>`, and is
added to the sitemap. Its firm and name fill the two lists in the tool. If the
name is too long for a search result, `npm test` fails: add a shorter wording to
`lib/analyzer/firms.ts`. Reports compare all accounts of one size.

On December 24, 2026, Topstep, FTMO Futures, Bulenox, Lucid Trading, Take Profit
Trader and My Funded Futures were read on their own pages. Apex and Tradeify block automated reading, so theirs were only matched
against search excerpts of their help centers. Those files have
`"sourceReadBy": "excerpts"`, which their pages tell visitors. After reading a
page in full, delete that line. The `notes` in each file say what is unconfirmed.
FTMO's CFD challenges are left out, since they don't run on NinjaTrader. Also left
out are LucidFlex with a daily limit (its amount isn't published), LucidDaily at 30%
consistency, My Funded Futures' Rapid plan with a daily limit (its pages disagree)
and its Flex plan, which is no longer sold.

When a firm changes its rules, add a `.v2.json` file and leave the old one. If a
rule doesn't fit the fields, extend the schema and engine instead of picking the
closest option. There is more in `content/prop-rules/README.md`.

## Deploying

The site deploys to Netlify. The backend deploys separately, and has to go first
or with it, because checkout depends on it.

- Deploy the Convex functions to production first, with `npx convex deploy` in
  `fluxtradenet-node`. They add two tables and change no existing one.
- Set the variables above in Netlify, with `NEXT_PUBLIC_API_URL` pointing at the
  live backend.
- Set `CLIENT_URL` to `https://www.fluxtrade.net` on the backend.
- Check in Stripe that the live one-time price in the backend's
  `helpers/strategyPricing.js` is active and $19.
- After deploying, open `/visitor-country`. It should show your country code. The
  cookie banner relies on it, and is shown to everyone if it fails. It only works
  on Netlify. The countries that are asked first are in `lib/consent-region.ts`.
- After deploying, open `/analyzer`, try the sample data, and check
  `/sitemap.xml`. Then submit the sitemap in Google Search Console.

The backend only accepts requests from `www.fluxtrade.net` and `localhost:3000`,
so checkout doesn't work on Netlify preview addresses.

## Known limitations

- **Order of prices.** An export doesn't show whether a trade's best or worst
  point came first. The engine runs both and says when the result is uncertain.
- **Overlapping trades.** Trades open together are merged and their best and
  worst points added up, so their combined risk can be overstated.
- **Copied accounts.** Their exports often have no MAE or MFE. Values borrowed
  from the copied account, and missing trades added from it, are estimates.
- **Incomplete exports.** Trades missing from a file can't always be detected.
- **Rules not covered.** Only the fields in the rule file are checked. News
  limits, scaling plans, banned strategies and payout rules aren't.
- **Pass odds.** They redraw past trading days at random, need at least 20, and
  can't foresee a change in the market or in the trader.
- **Holidays.** A weekday time limit counts market holidays as weekdays.
- **Instruments.** Point values are built in for the common index, crude oil and
  gold futures. For others, the analyzer asks when it needs one.
- **Large exports.** A report over 900 KB compressed can't be saved online. The
  page says so, and the report stays in that browser.
- **Client-side lock.** The report is calculated in the browser, so a determined
  person could unlock it without paying. A payment link also works for any export.
