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

const OFF_SWITCH = `ga-disable-${GA_ID}` as const;

type AnalyticsWindow = Window & { dataLayer?: unknown[]; [OFF_SWITCH]?: boolean };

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
  // We only get here once analytics is allowed. We don't use it for ads.
  gtag("consent", "default", {
    analytics_storage: "granted",
    ad_storage: "denied",
    ad_user_data: "denied",
    ad_personalization: "denied",
  });
  gtag("js", new Date());
}

/** Turns the tag off if it's running, and removes its cookies. */
export function stopTracking() {
  (window as AnalyticsWindow)[OFF_SWITCH] = true;
  const names = document.cookie.split("; ").map((cookie) => cookie.split("=")[0]);
  // The cookies are set on the widest domain allowed, such as .fluxtrade.net.
  const labels = window.location.hostname.split(".");
  const domains = ["", ...labels.map((_, i) => `; domain=${labels.slice(i).join(".")}`)];
  for (const name of names.filter((name) => /^_ga(_|$)/.test(name))) {
    for (const domain of domains) document.cookie = `${name}=; max-age=0; path=/${domain}`;
  }
}

/** Records a visit to the current page. Call only once analytics is allowed. */
export function trackPageView() {
  (window as AnalyticsWindow)[OFF_SWITCH] = false;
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
