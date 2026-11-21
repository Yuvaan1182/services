import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { FixedWindowCounter } from "./fixed-window-counter.algo";

describe("FixedWindowCounter", () => {
  const windowMs = 10_000;
  const limit = 3;

  let counter: FixedWindowCounter;

  beforeEach(() => {
    counter = new FixedWindowCounter({
      windowMs,
      limit,
    });
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it("should allow the first request in a window", () => {
    const state = { windowId: 0, count: 0 };

    const result = counter.consume(state, 0);

    expect(result).toEqual({
      allowed: true,
      state: { windowId: 0, count: 1 },
    });
  });

  it("should allow requests while the limit has not been reached", () => {
    const state = { windowId: 0, count: 1 };

    const result = counter.consume(state, 5_000);

    expect(result).toEqual({
      allowed: true,
      state: { windowId: 0, count: 2 },
    });
  });

  it("should allow the request that reaches the configured limit", () => {
    const state = { windowId: 0, count: 2 };

    const result = counter.consume(state, 5_000);

    expect(result).toEqual({
      allowed: true,
      state: { windowId: 0, count: 3 },
    });
  });

  it("should reject requests when the limit has been reached", () => {
    const state = { windowId: 0, count: 3 };

    const result = counter.consume(state, 5_000);

    expect(result).toEqual({
      allowed: false,
      state: { windowId: 0, count: 3 },
    });
  });

  it("should preserve the counter after repeated rejected requests", () => {
    const state = { windowId: 0, count: 3 };

    const firstResult = counter.consume(state, 5_000);
    const secondResult = counter.consume(firstResult.state, 6_000);

    expect(firstResult.allowed).toBe(false);
    expect(secondResult.allowed).toBe(false);
    expect(secondResult.state).toEqual({
      windowId: 0,
      count: 3,
    });
  });

  it("should reset the counter when a new window begins", () => {
    const state = { windowId: 0, count: 3 };

    const result = counter.consume(state, 10_000);

    expect(result).toEqual({
      allowed: true,
      state: { windowId: 1, count: 1 },
    });
  });

  it("should remain in the previous window immediately before the boundary", () => {
    const state = { windowId: 0, count: 2 };

    const result = counter.consume(state, 9_999);

    expect(result).toEqual({
      allowed: true,
      state: { windowId: 0, count: 3 },
    });
  });

  it("should start a new window at the exact window boundary", () => {
    const state = { windowId: 0, count: 3 };

    const result = counter.consume(state, 10_000);

    expect(result).toEqual({
      allowed: true,
      state: { windowId: 1, count: 1 },
    });
  });

  it("should reject requests from an older window without modifying state", () => {
    const state = { windowId: 5, count: 2 };

    const result = counter.consume(state, 40_000);

    expect(result).toEqual({
      allowed: false,
      state: { windowId: 5, count: 2 },
    });
  });

  it("should not mutate the original state when a request is allowed", () => {
    const state = { windowId: 0, count: 1 };
    const originalState = { ...state };

    counter.consume(state, 5_000);

    expect(state).toEqual(originalState);
  });

  it("should not mutate the original state when a request is rejected", () => {
    const state = { windowId: 0, count: 3 };
    const originalState = { ...state };

    counter.consume(state, 5_000);

    expect(state).toEqual(originalState);
  });

  it("should not mutate the original state when a stale request is rejected", () => {
    const state = { windowId: 5, count: 2 };
    const originalState = { ...state };

    counter.consume(state, 40_000);

    expect(state).toEqual(originalState);
  });

  it("should use the supplied timestamp instead of the system clock", () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date(50_000));

    const state = { windowId: 0, count: 1 };

    const result = counter.consume(state, 5_000);

    expect(result).toEqual({
      allowed: true,
      state: { windowId: 0, count: 2 },
    });
  });

  it("should use the current system time when no timestamp is supplied", () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date(10_000));

    const state = { windowId: 1, count: 0 };

    const result = counter.consume(state);

    expect(result).toEqual({
      allowed: true,
      state: { windowId: 1, count: 1 },
    });
  });

  it("should respect the configured request limit", () => {
    const strictCounter = new FixedWindowCounter({
      windowMs: 10_000,
      limit: 1,
    });

    const state = { windowId: 0, count: 1 };

    const result = strictCounter.consume(state, 5_000);

    expect(result).toEqual({
      allowed: false,
      state: { windowId: 0, count: 1 },
    });
  });
});

describe("configuration validation", () => {
  it.each([0, -1, 1.5, NaN, Infinity])(
    "should reject invalid windowMs value: %s",
    (windowMs) => {
      expect(
        () =>
          new FixedWindowCounter({
            windowMs,
            limit: 3,
          }),
      ).toThrow(new RangeError("windowMs must be a positive integer"));
    },
  );

  it.each([0, -1, 1.5, NaN, Infinity])(
    "should reject invalid limit value: %s",
    (limit) => {
      expect(
        () =>
          new FixedWindowCounter({
            windowMs: 10_000,
            limit,
          }),
      ).toThrow(new RangeError("limit must be a positive integer"));
    },
  );

  it("should accept valid positive integer configuration", () => {
    expect(
      () =>
        new FixedWindowCounter({
          windowMs: 10_000,
          limit: 3,
        }),
    ).not.toThrow();
  });

  it("should not be affected by changes to the original configuration", () => {
    const config = {
      windowMs: 10_000,
      limit: 2,
    };

    const counter = new FixedWindowCounter(config);

    config.limit = 0;

    const result = counter.consume({ windowId: 1, count: 0 }, 10_000);

    expect(result).toEqual({
      allowed: true,
      state: {
        windowId: 1,
        count: 1,
      },
    });
  });
});
