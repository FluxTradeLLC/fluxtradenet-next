/** Tells the page which country the visitor is in, to decide whether to ask about cookies. */
export default function visitorCountry(_request: Request, context: { geo?: { country?: { code?: string } } }) {
  return Response.json(
    { country: context.geo?.country?.code ?? null },
    // Only the visitor's own browser may keep it: a shared copy would be wrong for others.
    { headers: { "Cache-Control": "private, max-age=3600" } },
  );
}

export const config = { path: "/visitor-country" };
