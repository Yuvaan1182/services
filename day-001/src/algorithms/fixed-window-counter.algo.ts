import { getCurrTime, getWindowId } from "../utility/time";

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
 * The state identifies the active time window and tracks how many
 * requests have been consumed within that window.
 *
 * This structure is independent of the storage implementation.
 * It can be retrieved from memory, Redis, or another storage provider.
 */
export type FixedWindowState = {
  /** Identifier of the fixed window to which this counter belongs. */
  windowId: number;

  /** Number of requests already consumed in the current window. */
  count: number;
};

/**
 * Result returned after evaluating an incoming request.
 *
 * The algorithm does not persist the resulting state.
 * The caller is responsible for persisting it when appropriate.
 */
export type ConsumeResult = {
  /** Indicates whether the incoming request should be allowed. */
  allowed: boolean;

  /** State resulting from evaluating the incoming request. */
  state: FixedWindowState;
};

/**
 * Implements the Fixed Window Counter rate-limiting algorithm.
 *
 * Time is divided into consecutive fixed-duration windows.
 * Each client maintains a request counter associated with its current window.
 *
 * Once the configured request limit is reached, subsequent requests
 * within that window are rejected until a newer window begins.
 *
 * Responsibilities:
 * - Determine the current time window.
 * - Reject requests associated with older windows.
 * - Reset the counter when a newer window begins.
 * - Enforce the configured request limit within the current window.
 * - Return the request decision and resulting state.
 *
 * This class does NOT:
 * - Identify clients.
 * - Retrieve or initialize state from storage.
 * - Persist updated state.
 * - Handle concurrent state updates.
 *
 * These responsibilities belong to the orchestrator and storage layer.
 */
export class FixedWindowCounter {
  /** Configuration shared by all clients using this algorithm instance. */
  private readonly config: FixedWindowConfig;

  /**
   * Creates a Fixed Window Counter instance.
   *
   * @param options Configuration containing the window duration and request limit.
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
   * Evaluates whether an incoming request should be allowed.
   *
   * This method follows a state-in, decision, state-out approach.
   * It does not mutate the supplied state or perform storage operations.
   *
   * The evaluation follows these scenarios:
   *
   * 1. Older window:
   *    The incoming request belongs to a window older than the stored window.
   *    Reject the request and preserve the existing state.
   *
   * 2. Newer window:
   *    The incoming request belongs to a newer window.
   *    Reset the counter to 1 and allow the request.
   *
   * 3. Same window below limit:
   *    The incoming request belongs to the stored window.
   *    Allow the request and increment the counter.
   *
   * 4. Same window at or above limit:
   *    Reject the request and preserve the existing state.
   *
   * @param state Existing counter state for the client.
   * @param now Current timestamp in milliseconds. Defaults to the system time.
   *
   * @returns An object containing the request decision and resulting state.
   */
  consume(state: FixedWindowState, now: number = getCurrTime()): ConsumeResult {
    // Determine which fixed window contains the incoming request.
    const currWindowId = getWindowId(this.config.windowMs, now);

    /**
     * Case 1: The incoming request belongs to an older window.
     *
     * This can happen when timestamps arrive out of order or the
     * system clock moves backwards.
     *
     * Reject the request without replacing the newer stored state.
     */
    if (currWindowId < state.windowId) {
      return {
        allowed: false,
        state,
      };
    }

    /**
     * Case 2: The incoming request belongs to a newer window.
     *
     * The previous window's counter is no longer relevant.
     * Start a new counter and count this request as the first request
     * in the new window.
     */
    if (currWindowId > state.windowId) {
      return {
        allowed: true,
        state: {
          windowId: currWindowId,
          count: 1,
        },
      };
    }

    /**
     * Case 3: The incoming request belongs to the existing window,
     * and the request limit has not yet been reached.
     *
     * Allow the request and increment the counter.
     */
    if (state.count < this.config.limit) {
      return {
        allowed: true,
        state: {
          windowId: state.windowId,
          count: state.count + 1,
        },
      };
    }

    /**
     * Case 4: The request limit has been reached.
     *
     * Reject the incoming request and preserve the existing state.
     */
    return {
      allowed: false,
      state,
    };
  }
}
