import type { NextConfig } from "next";
import { PHASE_PRODUCTION_BUILD } from "next/constants";
import { loadAllRules } from "./lib/analyzer/load-rules";

const nextConfig: NextConfig = {
  /* config options here */
};

export default function config(phase: string): NextConfig {
  // Stops the build if a rule file is invalid, or public without its sources.
  if (phase === PHASE_PRODUCTION_BUILD) loadAllRules();
  return nextConfig;
}
