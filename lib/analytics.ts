export const GA_ID = "G-F1YCJ2ZW8P";

/**
 * Some of our addresses work like passwords: emailed report links, and the
 * report and checkout numbers after a payment. So only these are kept.
 */
const SAFE_PARAMS = new Set([
  "utm_source",
  "utm_medium",
  "utm_campaign",
  "utm_id",
  "utm_term",
  "utm_content",
  "gclid",
  "gbraid",
  "wbraid",
  "strategy",
  "rules",
]);

/** An address that is safe to send to Google. */
export function cleanUrl(address: string): string {
  if (!URL.canParse(address)) return "";
  const url = new URL(address);
  for (const name of [...url.searchParams.keys()]) {
    if (!SAFE_PARAMS.has(name)) url.searchParams.delete(name);
  }
  return url.origin + url.pathname + url.search;
}

/**
 * Google's tag also reports things by itself, reading the full address each
 * time. Its page changes and form events ignore the address we set, so anything
 * not listed here is dropped. We send page views ourselves.
 */
const SAFE_AUTO_EVENTS = /^gtm\.(js|dom|load|init|init_consent|scrollDepth|click|linkClick|video)(-v\d+)?$/;

export function isSafeEntry(entry: unknown): boolean {
  const event = (entry as { event?: unknown } | null | undefined)?.event;
  return typeof event !== "string" || SAFE_AUTO_EVENTS.test(event);
}

type AnalyticsWindow = Window & { dataLayer?: unknown[] };

// Google's tag only accepts the `arguments` object, not an array.
function gtag(...args: unknown[]): void;
function gtag() {
  // eslint-disable-next-line prefer-rest-params
  (window as AnalyticsWindow).dataLayer!.push(arguments);
}

let lastPage: string | null = null;

function start() {
  const dataLayer: unknown[] = ((window as AnalyticsWindow).dataLayer ??= []);
  // The tag replaces `push` with its own when it loads. Filter what reaches it.
  let push = dataLayer.push;
  Object.defineProperty(dataLayer, "push", {
    configurable: true,
    get: () => push,
    set: (tagPush: typeof push) => {
      push = (...entries) => {
        const safe = entries.filter(isSafeEntry);
        return safe.length ? tagPush.apply(dataLayer, safe) : dataLayer.length;
      };
    },
  });
  gtag("js", new Date());
}

/** Records a visit to the current page. */
export function trackPageView() {
  const page = cleanUrl(window.location.href);
  if (page === lastPage) return;
  const first = lastPage === null;
  if (first) start();
  const address = { page_location: page, page_referrer: lastPage ?? cleanUrl(document.referrer) };
  lastPage = page;
  // Also used for later events on this page, such as scrolling.
  gtag("set", address);
  if (first) gtag("config", GA_ID, { send_page_view: false });
  gtag("event", "page_view", address);
}
