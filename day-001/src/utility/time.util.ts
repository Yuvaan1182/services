/**
 * Returns the current Unix timestamp in milliseconds.
 *
 * This utility isolates the system clock dependency from the
 * rate-limiting algorithms.
 *
 * Keeping time access in a separate function makes algorithms
 * easier to test because tests can supply deterministic timestamps.
 *
 * @returns Current timestamp in milliseconds.
 */
export function getCurrTime(): number {
  return Date.now();
}

/**
 * Calculates the fixed time-window identifier for a timestamp.
 *
 * A fixed window divides time into consecutive intervals of equal
 * duration. Every timestamp belonging to the same interval shares
 * the same window ID.
 *
 * Example with windowSize = 10,000 ms:
 * - Timestamp 0      -> Window 0
 * - Timestamp 9,999  -> Window 0
 * - Timestamp 10,000 -> Window 1
 * - Timestamp 20,000 -> Window 2
 *
 * Formula:
 * windowId = floor(timestamp / windowSize)
 *
 * @param windowSize Duration of each window in milliseconds.
 * @param now Timestamp to evaluate. Defaults to the current time.
 * @returns Identifier of the fixed window containing the timestamp.
 */
export function getWindowId(
  windowSize: number,
  now: number = Date.now(),
): number {
  return Math.floor(now / windowSize);
}
