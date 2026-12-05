import { expectTypeOf, test } from "vitest";
import type { PolicyConfig } from "./policy-config.contract";

test("PolicyConfig should enforce valid configuration", () => {
  // Valid configuration
  const validConfig: PolicyConfig = {
    algorithm: "fixed-window",
    limit: 5,
    windowMs: 60_000,
  };

  expectTypeOf(validConfig).toEqualTypeOf<PolicyConfig>();

  // Algorithm is required
  // @ts-expect-error: algorithm is missing
  const missingAlgorithm: PolicyConfig = {
    limit: 5,
    windowMs: 60_000,
  };

  // Limit must be a number
  const invalidLimit = {
    algorithm: "fixed-window",

    // @ts-expect-error: limit must be a number
    limit: "5",

    windowMs: 60_000,
  } satisfies PolicyConfig;

  // Only supported algorithm identifiers are accepted
  const invalidAlgorithm = {
    // @ts-expect-error: unsupported algorithm
    algorithm: "token-bucket",
    limit: 5,
    windowMs: 60_000,
  } satisfies PolicyConfig;

  // windowMs must be a number
  const invalidWindow = {
    algorithm: "fixed-window",
    limit: 5,

    // @ts-expect-error: windowMs must be a number
    windowMs: "60000",
  } satisfies PolicyConfig;

  void invalidWindow;

  void invalidLimit;
  void invalidAlgorithm;
});
