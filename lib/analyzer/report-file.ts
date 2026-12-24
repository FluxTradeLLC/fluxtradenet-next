import type { AnalyzerState } from "./state";

/** What the server accepts, after compression. */
export const MAX_UPLOAD_BYTES = 900_000;
/** A small download shouldn't be able to unpack into something huge. */
const MAX_UNPACKED_CHARS = 100_000_000;

async function pipe(data: BlobPart, transform: CompressionStream | DecompressionStream) {
  const stream = new Blob([data]).stream().pipeThrough(transform);
  return new Uint8Array(await new Response(stream).arrayBuffer());
}

function toBase64(bytes: Uint8Array): string {
  let binary = "";
  // In pieces, because a function only takes so many arguments.
  for (let i = 0; i < bytes.length; i += 8192) binary += String.fromCharCode(...bytes.subarray(i, i + 8192));
  return btoa(binary);
}

/** Turns a report into compressed text for the server. Null if it is too big. */
export async function packReport(state: AnalyzerState): Promise<string | null> {
  const json = JSON.stringify({ version: 1, state: { ...state, rejectedMissing: [...state.rejectedMissing] } });
  const bytes = await pipe(json, new CompressionStream("gzip"));
  return bytes.length > MAX_UPLOAD_BYTES ? null : toBase64(bytes);
}

/** The reverse of packReport. Throws if the data isn't a report. */
export async function unpackReport(data: string): Promise<AnalyzerState> {
  const bytes = Uint8Array.from(atob(data), (char) => char.charCodeAt(0));
  const text = new TextDecoder().decode(await pipe(bytes, new DecompressionStream("gzip")));
  if (text.length > MAX_UNPACKED_CHARS) throw new Error("Report too big");
  const { version, state } = JSON.parse(text) as {
    version: number;
    state: Omit<AnalyzerState, "rejectedMissing"> & { rejectedMissing: string[] };
  };
  if (version !== 1 || !Array.isArray(state?.files) || !Array.isArray(state.rejectedMissing)) {
    throw new Error("Unknown report format");
  }
  return { ...state, rejectedMissing: new Set(state.rejectedMissing) };
}

/** Identifies the account and trades a payment covers, whatever the settings. */
export async function fingerprint(account: string, state: AnalyzerState): Promise<string> {
  const content = JSON.stringify([account, ...state.files.map((file) => file.text).sort()]);
  const hash = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(content));
  return [...new Uint8Array(hash)].map((byte) => byte.toString(16).padStart(2, "0")).join("");
}
