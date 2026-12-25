// Price layer: provider first, then the nightly snapshot, then the Excel model's own closes. The key never appears in output.
import { it, expect, vi, afterEach } from "vitest";
import { getPrices, tiingo, type Provider } from "../lib/prices";

afterEach(() => { vi.unstubAllGlobals(); vi.unstubAllEnvs(); });

const fake = (bars: { date: string; close: number }[] | Error): Provider => ({
  name: "tiingo", available: () => true,
  daily: async () => { if (bars instanceof Error) throw bars; return bars; },
});

it("uses the live provider when it answers", async () => {
  const s = await getPrices("NVDA", 30, fake([{ date: "2026-12-23", close: 130 }, { date: "2026-12-24", close: 131 }]));
  expect(s).toMatchObject({ source: "tiingo", as_of: "2026-12-24" });
});

it("falls back to the model's closes when the provider fails and there is no snapshot", async () => {
  vi.spyOn(console, "warn").mockImplementation(() => {});
  const s = await getPrices("NVDA", 30, fake(new Error("HTTP 429")));
  expect(s?.source).toBe("model");
  expect(s?.as_of).toBe("2026-12-10");
  expect(s?.bars.at(-1)?.close).toBe(125.57);
});

it("private companies have no price series", async () => {
  expect(await getPrices("UCY", 30, fake(new Error("x")))).toBeNull();
});

it("Tiingo adapter sends the key as a header (not in the URL) and parses closes", async () => {
  vi.stubEnv("TIINGO_API_KEY", "test-key");
  const fetchMock = vi.fn(async () => new Response(JSON.stringify([{ date: "2026-12-24T00:00:00.000Z", close: 131.5, adjClose: 131.5 }]), { status: 200 }));
  vi.stubGlobal("fetch", fetchMock);
  const bars = await tiingo.daily("NVDA", "2026-12-01");
  expect(bars).toEqual([{ date: "2026-12-24", close: 131.5 }]);
  const [url, init] = fetchMock.mock.calls[0] as unknown as [string, RequestInit & { headers: Record<string, string> }];
  expect(url).not.toContain("test-key");
  expect(init.headers.Authorization).toBe("Token test-key");
});
