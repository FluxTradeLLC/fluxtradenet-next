import { fetchMustAskFirst } from "@/lib/consent-region";

/** The visitor's answer to the analytics cookie question. */
export type Consent = "granted" | "denied";

export const CONSENT_KEY = "fluxtrade:analytics-consent";

const listeners = new Set<() => void>();
/** Used when the browser blocks storage, so the banner still closes. */
let unsaved: Consent | null = null;
let reopened = false;
/** Whether this visitor has to agree first. Null until we know. */
let askFirst: boolean | null = null;
let checking = false;

function emit() {
  for (const listener of listeners) listener();
}

export function subscribeConsent(listener: () => void) {
  listeners.add(listener);
  // Follows an answer given in another tab.
  window.addEventListener("storage", listener);
  return () => {
    listeners.delete(listener);
    window.removeEventListener("storage", listener);
  };
}

function getAnswer(): Consent | null {
  try {
    const saved = localStorage.getItem(CONSENT_KEY);
    if (saved === "granted" || saved === "denied") return saved;
  } catch {
    // Storage is blocked.
  }
  return unsaved;
}

/** The browser's "do not sell or share" setting. */
function hasPrivacySignal(): boolean {
  return (navigator as Navigator & { globalPrivacyControl?: boolean }).globalPrivacyControl === true;
}

/** Null means not allowed yet: we're waiting for an answer, or for the country. */
export function getConsent(): Consent | null {
  const answer = getAnswer();
  if (answer) return answer;
  if (hasPrivacySignal()) return "denied";
  return askFirst === false ? "granted" : null;
}

export function isBannerOpen(): boolean {
  return reopened || (askFirst === true && getConsent() === null);
}

/** Finds out whether to ask, unless we already know the answer. */
export async function checkRegion() {
  if (checking || getConsent()) return;
  checking = true;
  askFirst = await fetchMustAskFirst();
  emit();
}

export function setConsent(consent: Consent) {
  unsaved = consent;
  reopened = false;
  try {
    localStorage.setItem(CONSENT_KEY, consent);
  } catch {
    // Kept for this visit only.
  }
  emit();
}

/** Asks again. The earlier answer applies until a new one is given. */
export function reopenBanner() {
  reopened = true;
  emit();
}
