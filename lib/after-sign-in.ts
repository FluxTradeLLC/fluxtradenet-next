/**
 * Every way of signing in ends on the account page. A page that sends someone
 * to sign in can leave its address here, and the account page goes back to it.
 */
const KEY = "after-sign-in";
const LIFETIME_MS = 15 * 60 * 1000;

/** Only pages listed here can be returned to. */
type ReturnPath = "/analyzer/reports";
const ALLOWED: string[] = ["/analyzer/reports"] satisfies ReturnPath[];

export function returnAfterSignIn(path: ReturnPath) {
  try {
    sessionStorage.setItem(KEY, JSON.stringify({ path, time: Date.now() }));
  } catch {
    // The account page links to the reports too.
  }
}

/** The page to go back to, once. */
export function takeReturnPath(): string | null {
  try {
    const saved = sessionStorage.getItem(KEY);
    sessionStorage.removeItem(KEY);
    const { path, time } = JSON.parse(saved ?? "{}") as { path?: string; time?: number };
    return path && time && ALLOWED.includes(path) && Date.now() - time < LIFETIME_MS ? path : null;
  } catch {
    return null;
  }
}
