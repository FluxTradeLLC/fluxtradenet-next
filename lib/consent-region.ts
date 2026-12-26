/** Where visitors must agree before analytics cookies are used, or where we ask to be careful. */
const ASK_FIRST = new Set([
  // European Union
  ..."AT BE BG CY CZ DE DK EE ES FI FR GR HR HU IE IT LT LU LV MT NL PL PT RO SE SI SK".split(" "),
  // Parts of EU countries that have a code of their own
  ..."AX GF GP MF MQ RE YT".split(" "),
  // Iceland, Liechtenstein and Norway follow the same rules
  ..."IS LI NO".split(" "),
  // United Kingdom, Gibraltar and the Crown Dependencies
  ..."GB GI GG IM JE".split(" "),
  // Switzerland
  "CH",
]);

/** An unknown country is always asked. */
export function mustAskFirst(country: unknown): boolean {
  return typeof country !== "string" || !/^[A-Z]{2}$/.test(country) || ASK_FIRST.has(country);
}

/** Answered by netlify/edge-functions/visitor-country.ts, so only on Netlify. */
export async function fetchMustAskFirst(): Promise<boolean> {
  try {
    const response = await fetch("/visitor-country", { signal: AbortSignal.timeout(3000) });
    if (!response.ok) return true;
    return mustAskFirst((await response.json()).country);
  } catch {
    return true;
  }
}
