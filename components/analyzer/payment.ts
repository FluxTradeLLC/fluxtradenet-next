import { API_BASE } from "@/lib/api";

/** Only random IDs are sent here. The server refuses anything bigger. */
async function post(path: string, body: { reportId: string; sessionId?: string }): Promise<Response> {
  return fetch(`${API_BASE}/analyzer/${path}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
}

/** Returns the address of the Stripe payment page. */
export async function startCheckout(reportId: string): Promise<string> {
  const response = await post("checkout", { reportId });
  if (!response.ok) throw new Error("Checkout failed");
  const { url } = (await response.json()) as { url: string };
  return url;
}

export type PurchaseStatus = "paid" | "unpaid" | "refunded" | "notFound";

/** Throws if the server or Stripe can't be reached. */
export async function verifyPurchase(reportId: string, sessionId: string): Promise<PurchaseStatus> {
  const response = await post("verify", { reportId, sessionId });
  if (response.status === 400 || response.status === 404) return "notFound";
  if (!response.ok) throw new Error("Verification failed");
  const { status } = (await response.json()) as { status: PurchaseStatus };
  return status;
}
