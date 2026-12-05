export class MutexLock {
  // Maintains a separate Promise queue for each key.
  // Requests with the same key share a queue and execute one at a time.
  // Requests with different keys have independent queues.
  private readonly locks = new Map<string, Promise<void>>();

  private async acquireLock(key: string): Promise<() => void> {
    // Get the last Promise in this key's queue.
    // If no request is waiting, use an already-resolved Promise
    // so the first request can execute immediately.
    const previous = this.locks.get(key) ?? Promise.resolve();

    // Create a Promise that will remain pending until release() is called.
    // This Promise represents the current request's turn in the queue.
    let release!: () => void;

    const current = new Promise<void>((resolve) => (release = resolve));

    // Create a new queue tail.
    // It waits for the previous request's turn to finish,
    // and then waits for the current request to be released.
    const tail = previous.then(() => current);

    // Save the new queue tail so future requests for this key
    // will wait behind the current request.
    this.locks.set(key, tail);

    // Wait until the previous request finishes.
    // The current request can proceed only after that.
    await previous;

    // Return a function that releases this request's turn
    // and allows the next request in the queue to proceed.
    return () => {
      // Resolve the current Promise, allowing the next request to continue.
      release();

      // Remove the queue only if no newer request has joined it.
      // This prevents an older request from accidentally deleting
      // a queue that still contains waiting requests.
      if (this.locks.get(key) === tail) {
        this.locks.delete(key);
      }
    };
  }

  // Executes the provided callback and returns its result.
  // Kept as a separate method so task execution can be extended
  // independently from lock acquisition and release.
  async executeTask<T>(callback: () => Promise<T>): Promise<T> {
    return await callback();
  }

  async createLock<T>(key: string, callback: () => Promise<T>): Promise<T> {
    // Wait until this request acquires the lock for the given key.
    const release = await this.acquireLock(key);

    try {
      // Run the protected operation while holding the lock.
      return await this.executeTask(callback);
    } finally {
      // Always release the lock, even if the callback throws an error.
      // This prevents other requests from getting stuck in the queue.
      release();
    }
  }
}
