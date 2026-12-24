# Prop firm rule files

Each file describes one version of one account. Use only the firm's official
rules page, never memory or a third-party summary.

1. Copy `_template.json` to `<id>.v1.json`, for example `some-firm-50k.v1.json`.
2. Fill in every field. Money is in dollars. Where the template lists choices
   with `|`, keep one. What each field means is in `lib/analyzer/rules.ts`.
3. Set `dailyLossLimit`, `consistency`, `maxContracts` or `timeLimit` to `null`
   if the account has no such rule.
4. Keep `"status": "draft"` until it is finished. Drafts only show in development.
5. Set `"status": "public"` once `sourceUrl` and `lastVerified` are filled in.
   The production build fails without them. Leave `effectiveDate` as `null` if
   the firm gives no date.
6. If nobody has read the page at `sourceUrl` in full, add
   `"sourceReadBy": "excerpts"`, so the account's page says so.
7. Use `"onBreach": "failBelowStart"` if a daily loss limit fails the account only
   when it ends up below its starting balance, `"bestDayBelowTotalProfit"` if the
   best day has to be under the percentage rather than at most that, and
   `"microsOnly": true` if standard contracts aren't allowed.
8. Add `"passChecked": "dayEnd"` if the firm decides a pass only after the
   trading day is over.

When a firm changes its rules, add `.v2.json` and leave the old file alone.
The newest version that isn't a draft is the one shown.

If a firm's rule doesn't fit these fields, extend the schema and the engine.
Don't pick the closest option.
