import { describe, expect, test } from "bun:test";
import { RUNTIME_REQUEST_TIMEOUT_MS } from "../server/runtime-timeout.js";

describe("runtime proxy timeout", () => {
  test("allows the full 120-second upstream limit plus proxy overhead", () => {
    expect(RUNTIME_REQUEST_TIMEOUT_MS).toBeGreaterThan(120_000);
    expect(RUNTIME_REQUEST_TIMEOUT_MS).toBe(125_000);
  });
});
