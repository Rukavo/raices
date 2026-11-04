import { describe, expect, it, vi } from "vitest";
import { createTapFeedback } from "./haptics";

describe("Light interface feedback", () => {
  it("responds immediately and coalesces overlapping activations", () => {
    let time = 0;
    const send = vi.fn(async () => undefined);
    const tap = createTapFeedback(send, () => time);
    tap();
    tap();
    time = 69;
    tap();
    expect(send).toHaveBeenCalledTimes(1);
    time = 70;
    tap();
    expect(send).toHaveBeenCalledTimes(2);
    time = 200;
    tap();
    expect(send).toHaveBeenCalledTimes(3);
  });
  it("does not interrupt actions if native feedback fails or is unavailable", async () => {
    const rejected = createTapFeedback(async () => {
      throw new Error("No hardware");
    });
    const thrown = createTapFeedback(() => {
      throw new Error("Unavailable");
    });
    expect(() => rejected()).not.toThrow();
    expect(() => thrown()).not.toThrow();
    await Promise.resolve();
  });
});
