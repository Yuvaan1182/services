import type {
  ConsumeResult,
  RateLimitAlgorithm,
} from "../contracts/algo.contract";

import { getCurrTime, getWindowId } from "../utility/time.util";

/**
 * Configuration required by the Fixed Window Counter algorithm.
 */
export type FixedWindowConfig = {
  /** Duration of each fixed window in milliseconds. Must be a positive integer. */
  windowMs: number;

  /** Maximum number of requests allowed within one window. Must be a positive integer. */
  limit: number;
};

/**
 * Represents the counter state maintained for a client.
 *
 * The window ID identifies the time window associated with the counter,
 * while count tracks the number of requests consumed in that window.
 *
 * This state is independent of the storage implementation and can
 * be persisted in memory, Redis, or another storage provider.
 */
export type FixedWindowState = {
  /** Identifier of the fixed window to which this counter belongs. */
  windowId: number;

  /** Number of requests already consumed in the current window. */
  count: number;
};

/**
 * Implements the Fixed Window Counter rate-limiting algorithm.
 *
 * Time is divided into consecutive, non-overlapping windows of equal duration.
 * Each client maintains a request counter associated with its current window.
 *
 * Requests are allowed until the configured limit is reached.
 * The counter resets when a newer window begins.
 *
 * Responsibilities:
 * - Determine the current time window.
 * - Create the initial counter state.
 * - Evaluate incoming requests against the configured limit.
 * - Return the request decision and resulting state.
 *
 * This class does NOT:
 * - Identify clients or generate storage keys.
 * - Retrieve or persist state.
 * - Handle concurrent state updates.
 *
 * These responsibilities belong to the orchestration and storage layers.
 */
export class FixedWindowCounter implements RateLimitAlgorithm<FixedWindowState> {
  /** Configuration shared by all clients using this algorithm instance. */
  private readonly config: FixedWindowConfig;

  /**
   * Creates a Fixed Window Counter instance.
   *
   * @param options Window duration and maximum allowed requests.
   * @throws {RangeError} If either configuration value is not a positive integer.
   */
  constructor(options: FixedWindowConfig) {
    if (!Number.isInteger(options.windowMs) || options.windowMs <= 0) {
      throw new RangeError("windowMs must be a positive integer");
    }

    if (!Number.isInteger(options.limit) || options.limit <= 0) {
      throw new RangeError("limit must be a positive integer");
    }

    this.config = { ...options };
  }

  /**
   * Creates the initial counter state for a client.
   *
   * The counter starts at zero because no requests have been consumed.
   * The window ID associates the state with the time window containing `now`.
   *
   * The manager calls this method when no existing state is found in storage.
   *
   * @param now Current timestamp in milliseconds.
   * @returns Initial state for the current fixed window.
   */
  initialState(now: number): FixedWindowState {
    return {
      windowId: getWindowId(this.config.windowMs, now),
      count: 0,
    };
  }

  /**
   * Evaluates one incoming request against the existing counter state.
   *
   * The method follows a state-in, decision, state-out approach:
   * it reads the supplied state and returns a decision with the
   * resulting state.
   *
   * The supplied state is never mutated, and no storage operations
   * are performed here.
   *
   * Evaluation scenarios:
   *
   * 1. Older window:
   *    Reject the request and preserve the existing state.
   *
   * 2. Newer window:
   *    Reset the counter to one and allow the request.
   *
   * 3. Same window, below limit:
   *    Increment the counter and allow the request.
   *
   * 4. Same window, limit reached:
   *    Reject the request and preserve the existing state.
   *
   * @param state Existing counter state for the client.
   * @param now Current timestamp in milliseconds. Defaults to system time.
   * @returns Request decision and resulting counter state.
   */
  consume(
    state: FixedWindowState,
    now: number = getCurrTime(),
  ): ConsumeResult<FixedWindowState> {
    // Identify the fixed window containing the incoming request.
    const currWindowId = getWindowId(this.config.windowMs, now);

    // Reject requests evaluated against an older window.
    // This prevents older timestamps from replacing newer stored state.
    if (currWindowId < state.windowId) {
      return {
        allowed: false,
        state,
      };
    }

    // A newer window has started, so the previous counter is no longer relevant.
    // Count the incoming request as the first request in the new window.
    if (currWindowId > state.windowId) {
      return {
        allowed: true,
        state: {
          windowId: currWindowId,
          count: 1,
        },
      };
    }

    // The request belongs to the current window.
    // Allow it only if the configured request limit has not been reached.
    if (state.count < this.config.limit) {
      return {
        allowed: true,
        state: {
          windowId: state.windowId,
          count: state.count + 1,
        },
      };
    }

    // The limit has been reached. Reject the request without changing the state.
    return {
      allowed: false,
      state,
    };
  }
}
