/**
 * In-memory implementation of the rate-limit storage provider.
 *
 * Stores algorithm-specific rate-limit state using a Map.
 * Each key represents an identifier (for example, a user or IP),
 * and its associated value represents the current algorithm state.
 *
 * @template TState - The shape of the state managed by a rate-limiting algorithm.
 */
export class MemoryStore<TState> {
  /**
   * Internal storage for rate-limit states.
   * Uses a Map for efficient key-based lookup, insertion, and deletion.
   */
  private store = new Map<string, TState>();

  /**
   * Retrieves the state associated with the given key.
   *
   * Returns a cloned copy rather than the original reference
   * to prevent callers from directly mutating internal storage.
   *
   * @param key - Unique identifier for the rate-limit state.
   * @returns A cloned state if the key exists, otherwise undefined.
   */
  async get(key: string): Promise<TState | undefined> {
    const state = this.store.get(key);

    return state === undefined ? undefined : structuredClone(state);
  }

  /**
   * Stores or replaces the state associated with the given key.
   *
   * A structured clone is stored instead of the original object
   * to prevent external mutations from affecting internal storage.
   *
   * @param key - Unique identifier for the rate-limit state.
   * @param state - State produced by the rate-limiting algorithm.
   */
  async set(key: string, state: TState): Promise<void> {
    this.store.set(key, structuredClone(state));
  }

  /**
   * Removes the state associated with the given key.
   *
   * Does nothing if the key does not exist.
   *
   * @param key - Unique identifier for the state to remove.
   */
  async delete(key: string): Promise<void> {
    this.store.delete(key);
  }

  /**
   * Removes all stored rate-limit states.
   *
   * Useful for resetting the in-memory store, such as during testing.
   */
  async clear(): Promise<void> {
    this.store.clear();
  }
}
