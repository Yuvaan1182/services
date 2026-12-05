import { describe, expect, it, vi } from "vitest";
import { MemoryStore } from "../storage/memory.store";
import { FixedWindowCounter } from "../algorithms/fixed-window-counter.algo";
import { RateLimitManager } from "./rate-limiter.manager";

type TestState = {
  count: number;
  windowId: number;
};

describe("RateLimiter orchestration tests", () => {
  const windowMs = 2000;
  const limit = 5;
  const key = "limit:auth:user-1:window-001";
  const fixedWindowConfig = {
    windowMs,
    limit,
  };

  it("should allow the first request from a new client", async () => {
    // Arrange
    const store = new MemoryStore<TestState>();
    const algo = new FixedWindowCounter(fixedWindowConfig);
    const manager = new RateLimitManager(store, algo);

    // Act
    const allowed: boolean = await manager.limit(key);

    const result = await store.get(key);

    // Assert
    expect(result?.count).toEqual(1);
    expect(result?.windowId).toBeDefined();
    expect(allowed).toBe(true);
  });

  it("should reject requests after reaching the configured limit", async () => {
    // Arrange
    const store = new MemoryStore<TestState>();
    const algo = new FixedWindowCounter(fixedWindowConfig);
    const manager = new RateLimitManager(store, algo);

    // Act
    const results: boolean[] = [];

    for (let i = 0; i <= limit; i++) {
      results.push(await manager.limit(key));
    }

    // Assert
    expect(results.slice(0, limit).every(Boolean)).toBe(true);
    expect(results[limit]).toBe(false);
  });

  it("should not update stored state when a request is rejected", async () => {
    // Arrange
    const store = new MemoryStore<TestState>();
    const algo = new FixedWindowCounter(fixedWindowConfig);
    const manager = new RateLimitManager(store, algo);

    // Act
    for (let i = 0; i < limit; i++) {
      await manager.limit(key);
    }

    const stateBeforeRejection = await store.get(key);
    const allowed = await manager.limit(key);
    const stateAfterRejection = await store.get(key);

    // Assert
    expect(allowed).toBe(false);
    expect(stateBeforeRejection?.count).toBe(limit);
    expect(stateBeforeRejection).toEqual(stateAfterRejection);
  });

  it("should maintain independent rate limits for different clients", async () => {
    // Arrange
    const store = new MemoryStore<TestState>();
    const algo = new FixedWindowCounter(fixedWindowConfig);
    const manager = new RateLimitManager(store, algo);

    const clientA = "limit:auth:user-A";
    const clientB = "limit:auth:user-B";

    // Act
    for (let i = 0; i < limit; i++) {
      await manager.limit(clientA);
    }

    const clientAAllowed = await manager.limit(clientA);
    const clientBAllowed = await manager.limit(clientB);

    const clientAState = await store.get(clientA);
    const clientBState = await store.get(clientB);

    // Assert
    expect(clientAAllowed).toBe(false);
    expect(clientBAllowed).toBe(true);

    expect(clientAState?.count).toBe(limit);
    expect(clientBState?.count).toBe(1);
  });

  it("should allow request again after the current window expires", async () => {
    // Arrange
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-12-01T10:00:00.000Z"));

    try {
      const store = new MemoryStore<TestState>();
      const algo = new FixedWindowCounter(fixedWindowConfig);
      const manager = new RateLimitManager(store, algo);

      // Act
      for (let i = 0; i < limit; i++) {
        await manager.limit(key);
      }

      const stateBeforeExpiry = await store.get(key);

      const rejected = await manager.limit(key);

      vi.advanceTimersByTime(windowMs);

      const allowedAfterExpiry = await manager.limit(key);
      const stateAfterExpiry = await store.get(key);

      // Assert
      expect(rejected).toBe(false);
      expect(allowedAfterExpiry).toBe(true);

      expect(stateAfterExpiry?.count).toBe(1);
      expect(stateAfterExpiry?.windowId).toBeGreaterThan(
        stateBeforeExpiry!.windowId,
      );
    } finally {
      vi.useRealTimers();
    }
  });

  it("should not exceed configured limit when requests arrive concurrently", async () => {
    // Arrange
    const store = new MemoryStore<TestState>();
    const algo = new FixedWindowCounter(fixedWindowConfig);
    const manager = new RateLimitManager(store, algo);

    // Act
    const results = await Promise.all(
      Array.from({ length: 10 }, () => manager.limit(key)),
    );

    // Assert
    expect(results.filter(Boolean)).toHaveLength(limit);

    const state = await store.get(key);
    expect(state?.count).toBe(limit);
  });
});
