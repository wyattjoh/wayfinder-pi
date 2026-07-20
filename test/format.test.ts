import { test, expect } from "bun:test";
import { formatLine, formatDetail } from "../src/format";
import type { Decision } from "../src/parse";

function decision(overrides: Partial<Decision> = {}): Decision {
  return {
    mode: "scored",
    chose: "gpt-4o",
    servedBy: "gpt-4o",
    score: 0.42,
    requestId: "req_a1b2c3",
    offline: false,
    failover: false,
    cache: undefined,
    decisionOnly: false,
    ...overrides,
  };
}

test("normal scored line", () => {
  expect(formatLine(decision())).toBe("wf  scored → gpt-4o · 0.42");
});

test("pinned without score omits the score segment", () => {
  expect(formatLine(decision({ mode: "pinned", score: undefined }))).toBe("wf  pinned → gpt-4o");
});

test("cache hit is tagged", () => {
  expect(formatLine(decision({ cache: "hit" }))).toBe("wf  scored → gpt-4o · 0.42 (cached)");
});

test("cache miss is not tagged", () => {
  expect(formatLine(decision({ cache: "miss" }))).toBe("wf  scored → gpt-4o · 0.42");
});

test("failover collapses chose to served", () => {
  expect(formatLine(decision({ servedBy: "llama-local", failover: true }))).toBe(
    "wf  gpt-4o → llama-local  (failover)",
  );
});

test("offline reroute shows mode to served", () => {
  expect(formatLine(decision({ servedBy: "llama-local", offline: true }))).toBe(
    "wf  scored → llama-local  (offline)",
  );
});

test("failover also shows offline as a co-occurring tag", () => {
  expect(formatLine(decision({ servedBy: "llama-local", failover: true, offline: true }))).toBe(
    "wf  gpt-4o → llama-local  (failover) (offline)",
  );
});

test("failover also shows decision-only as a co-occurring tag", () => {
  expect(formatLine(decision({ servedBy: "llama-local", failover: true, decisionOnly: true }))).toBe(
    "wf  gpt-4o → llama-local  (failover) (decision-only)",
  );
});

test("offline reroute also shows decision-only as a co-occurring tag", () => {
  expect(formatLine(decision({ servedBy: "llama-local", offline: true, decisionOnly: true }))).toBe(
    "wf  scored → llama-local  (offline) (decision-only)",
  );
});

test("empty model renders as a question mark", () => {
  expect(formatLine(decision({ chose: "", servedBy: "" }))).toBe("wf  scored → ? · 0.42");
});

test("decision-only is tagged on a normal line", () => {
  expect(formatLine(decision({ decisionOnly: true }))).toBe(
    "wf  scored → gpt-4o · 0.42 (decision-only)",
  );
});

test("detail lists all fields", () => {
  expect(formatDetail(decision())).toEqual([
    "wayfinder - last decision",
    "mode:        scored",
    "chose:       gpt-4o",
    "served by:   gpt-4o",
    "score:       0.42",
    "request-id:  req_a1b2c3",
    "flags:       (none)",
  ]);
});

test("detail shows n/a and joined flags", () => {
  const lines = formatDetail(
    decision({ score: undefined, requestId: undefined, offline: true, cache: "hit" }),
  );
  expect(lines).toContain("score:       (n/a)");
  expect(lines).toContain("request-id:  (n/a)");
  expect(lines).toContain("flags:       offline, cache:hit");
});
