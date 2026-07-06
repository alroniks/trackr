import { describe, expect, it } from "vitest";
import { AccountConfigSchema, TrackrConfigSchema } from "./schema.js";

describe("AccountConfigSchema", () => {
  it("accepts a valid account config", () => {
    const result = AccountConfigSchema.safeParse({
      platform: "youtube",
      handle: "@example",
      metrics: ["followers", "views"],
    });
    expect(result.success).toBe(true);
  });

  it("rejects an unknown platform", () => {
    const result = AccountConfigSchema.safeParse({
      platform: "myspace",
      handle: "@example",
      metrics: ["followers"],
    });
    expect(result.success).toBe(false);
  });

  it("rejects an unknown metric", () => {
    const result = AccountConfigSchema.safeParse({
      platform: "youtube",
      handle: "@example",
      metrics: ["subscribers"],
    });
    expect(result.success).toBe(false);
  });
});

describe("TrackrConfigSchema", () => {
  it("applies defaults for browser, schedule, and notify.channel", () => {
    const result = TrackrConfigSchema.parse({
      accounts: [],
      notify: { enabled: false },
    });
    expect(result.browser).toBe("firefox");
    expect(result.schedule).toBe("weekly");
    expect(result.notify.channel).toBe("none");
  });
});
