import { describe, expect, it } from "vitest";
import { MemoryStore } from "./memory-store.store";

type TestState = {
  count: number;
};

const key = "limit:auth:user-1:window-001";

describe("store tests", () => {
  it("should return undefined for a key that doesn't exist", async () => {
    const store = new MemoryStore<TestState>();

    const result = await store.get(key);

    expect(result).toBeUndefined();
  });

  it("should return state for an existing key", async () => {
    // Arrange
    const store = new MemoryStore<TestState>();

    const state: TestState = { count: 5 };

    // Act
    await store.set(key, state);
    const result = await store.get(key);

    // Assert
    expect(result).toEqual(state);
  });

  it("should replace state when updating an existing key", async () => {
    // Arrange
    const store = new MemoryStore<TestState>();

    const initialState: TestState = { count: 5 };
    const updatedState: TestState = { count: 8 };

    // Act
    await store.set(key, initialState);
    await store.set(key, updatedState);

    const result = await store.get(key);

    // Assert
    expect(result).toEqual(updatedState);
  });

  it("should maintain independent state for different keys", async () => {
    const store = new MemoryStore<TestState>();

    const firstKey = "limit:auth:user-1";
    const secondKey = "limit:auth:user-2";

    const firstState: TestState = { count: 5 };
    const secondState: TestState = { count: 10 };

    await store.set(firstKey, firstState);
    await store.set(secondKey, secondState);

    const result1 = await store.get(firstKey);
    const result2 = await store.get(secondKey);

    expect(result1).toEqual(firstState);
    expect(result2).toEqual(secondState);
  });

  it("should delete state for an existing key", async () => {
    const store = new MemoryStore<TestState>();
    const state: TestState = { count: 5 };
    await store.set(key, state);

    await store.delete(key);

    const result = await store.get(key);

    expect(result).toBeUndefined();
  });

  it("should clear all stored states", async () => {
    // Arrange
    const states: TestState[] = [
      { count: 5 },
      { count: 6 },
      { count: 7 },
      { count: 8 },
      { count: 1 },
      { count: 2 },
    ];

    const store = new MemoryStore<TestState>();

    // Act: Store all states
    for (const state of states) {
      const key = `key:${state.count}`;
      await store.set(key, state);
    }

    // Clear the store
    await store.clear();

    // Assert: Every key should be gone
    for (const state of states) {
      const key = `key:${state.count}`;
      const result = await store.get(key);
      expect(result).toBeUndefined();
    }
  });

  it("should isolate stored state from external mutations", async () => {
    // Arrange
    const store = new MemoryStore<TestState>();
    const state: TestState = { count: 5 };

    // Act
    await store.set(key, state);
    state.count = 10;

    // Action
    const result = await store.get(key);
    expect(result).toEqual({ count: 5 });
  });

  it("should isolate stored state from mutations to retrieved state", async () => {
    // Arrange
    const store = new MemoryStore<TestState>();
    const state: TestState = { count: 5 };

    // Act
    await store.set(key, state);

    const retrievedState = await store.get(key);
    if (!retrievedState) {
      throw new Error("Expected state to exist");
    }

    retrievedState.count = 10;

    const result = await store.get(key);

    // Assert
    expect(result).toEqual({ count: 5 });
  });

  it("should isolate nested state from external mutations", async () => {
    // Arrange
    type NestedState = {
      count: number;
      metadata: {
        windowStart: number;
      };
    };

    const store = new MemoryStore<NestedState>();

    const state: NestedState = {
      count: 5,
      metadata: {
        windowStart: 1000,
      },
    };

    // Act
    await store.set(key, state);

    // Mutate the nested object
    state.metadata.windowStart = 2000;

    const result = await store.get(key);

    // Assert
    expect(result).toEqual({
      count: 5,
      metadata: {
        windowStart: 1000,
      },
    });
  });
});
