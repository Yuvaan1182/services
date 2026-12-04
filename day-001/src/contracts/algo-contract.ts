/**
 * Represents the result of evaluating a single incoming request.
 *
 * The algorithm determines whether the request is allowed and
 * calculates the resulting state. It does not persist that state.
 * The caller is responsible for storage operations.
 */
export type ConsumeResult<TState> = {
  /** Whether the incoming request is allowed. */
  allowed: boolean;

  /** State resulting from evaluating the request. */
  state: TState;
};

/**
 * Defines the common interface that every rate-limiting algorithm
 * must implement.
 *
 * Each algorithm can maintain its own state structure while
 * exposing the same initialization and request-evaluation methods.
 */
export interface RateLimitAlgorithm<TState> {
  /**
   * Creates the initial state required by the algorithm.
   *
   * @param now Current timestamp in milliseconds.
   */
  initialState(now: number): TState;

  /**
   * Evaluates one incoming request against the supplied state.
   *
   * @param state Existing state for the client.
   * @param now Current timestamp in milliseconds.
   * @returns The request decision and resulting state.
   */
  consume(state: TState, now: number): ConsumeResult<TState>;
}
