import { parseRules } from "../rules";
import json from "./test-firm-50k.v1.json";

/** Invented rules that use every field. */
export const testRules = parseRules(json, "test-firm-50k.v1.json");
