import { MutexLock } from "../concurrency/mutex-lock.concurrency";
import type { RateLimitAlgorithm } from "../contracts/algo.contract";
import type { MemoryStore } from "../storage/memory.store";

export class RateLimitManager<TState> {
  private readonly store: MemoryStore<TState>;
  private readonly algo: RateLimitAlgorithm<TState>;
  private readonly mutex: MutexLock;

  constructor(
    inputStore: MemoryStore<TState>,
    inputAlgo: RateLimitAlgorithm<TState>,
  ) {
    this.store = inputStore;
    this.algo = inputAlgo;

    // Create one mutex for this manager instance.
    // It ensures that concurrent requests for the same key
    // don't modify the same rate-limit state at the same time.
    this.mutex = new MutexLock();
  }

  async limit(key: string): Promise<boolean> {
    // Execute the entire rate-limiting operation under a lock.
    // Requests using the same key will wait for their turn,
    // preventing multiple requests from reading and updating
    // the same state simultaneously.
    return this.mutex.createLock(key, async () => {
      // Capture the current time once so all calculations
      // during this operation use the same timestamp.
      const now = Date.now();

      // Retrieve the existing rate-limit state for this key.
      const storedState = await this.store.get(key);

      // If this key has never been used, create its initial state.
      // Otherwise, continue using its previously stored state.
      const state =
        storedState === undefined ? this.algo.initialState(now) : storedState;

      // Ask the selected algorithm whether this request is allowed
      // and calculate the updated rate-limit state.
      const result = this.algo.consume(state, now);

      // Only persist the updated state when the request is allowed.
      if (result.allowed) {
        await this.store.set(key, result.state);
      }

      // Return whether the request was allowed or rejected.
      return result.allowed;
    });
  }
}
