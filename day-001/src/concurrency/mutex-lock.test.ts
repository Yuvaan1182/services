import { describe, expect, it } from "vitest";
import { MutexLock } from "./mutex-lock.concurrency";

const key = "limit:auth:user-1:window-001";

describe("MutexLock ", () => {
  it("should execute the first request", async () => {
    const mutex = new MutexLock();

    const result = await mutex.createLock(key, async () => true);

    expect(result).toBe(true);
  });

  it("should execute requests sequentially for the same key", async () => {
    const mutex = new MutexLock();

    const executionOrder: number[] = [];

    const requests = [1, 2, 3].map((id) =>
      mutex.createLock("user-1", async () => {
        executionOrder.push(id);
      }),
    );

    await Promise.all(requests);

    expect(executionOrder).toEqual([1, 2, 3]);
  });

  it("should allow concurrent execution for different keys", async () => {
    const mutex = new MutexLock();

    let activeRequests = 0;
    let maxActiveRequests = 0;

    const callback = async () => {
      activeRequests++;

      maxActiveRequests = Math.max(maxActiveRequests, activeRequests);

      await new Promise((resolve) => setTimeout(resolve, 10));

      activeRequests--;
    };

    await Promise.all([
      mutex.createLock("user-1", callback),
      mutex.createLock("user-2", callback),
    ]);

    expect(maxActiveRequests).toBe(2);
  });

  it("should release the lock when callback throws", async () => {
    const mutex = new MutexLock();

    await expect(
      mutex.createLock("user-1", async () => {
        throw new Error("Something went wrong");
      }),
    ).rejects.toThrow("Something went wrong");

    const result = await mutex.createLock("user-1", async () => {
      return "executed";
    });

    expect(result).toBe("executed");
  });
});
