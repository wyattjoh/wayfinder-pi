import { test, expect } from "bun:test";
import { parseDecision } from "../src/parse";

test("returns null when the mode header is absent", () => {
  expect(parseDecision({})).toBeNull();
  expect(parseDecision({ "content-type": "application/json" })).toBeNull();
});

test("parses a normal scored decision", () => {
  const d = parseDecision({
    "x-wayfinder-router-mode": "scored",
    "x-wayfinder-router-model": "gpt-4o",
    "x-wayfinder-router-served-by": "gpt-4o",
    "x-wayfinder-router-score": "0.42",
    "x-wayfinder-router-request-id": "req_a1b2c3",
  });
  expect(d).toEqual({
    mode: "scored",
    chose: "gpt-4o",
    servedBy: "gpt-4o",
    score: 0.42,
    requestId: "req_a1b2c3",
    offline: false,
    failover: false,
    cache: undefined,
    decisionOnly: false,
  });
});

test("served-by falls back to chose when absent", () => {
  const d = parseDecision({
    "x-wayfinder-router-mode": "pinned",
    "x-wayfinder-router-model": "gpt-4o",
  });
  expect(d?.servedBy).toBe("gpt-4o");
});

test("score is undefined when absent or non-numeric", () => {
  const base = { "x-wayfinder-router-mode": "sticky", "x-wayfinder-router-model": "m" };
  expect(parseDecision(base)?.score).toBeUndefined();
  expect(parseDecision({ ...base, "x-wayfinder-router-score": "n/a" })?.score).toBeUndefined();
});

test("tolerates an unknown mode value", () => {
  const d = parseDecision({
    "x-wayfinder-router-mode": "slash-pinned",
    "x-wayfinder-router-model": "m",
  });
  expect(d?.mode).toBe("slash-pinned");
});

test("reads header keys case-insensitively and takes the first array value", () => {
  const d = parseDecision({
    "X-Wayfinder-Router-Mode": "scored",
    "X-Wayfinder-Router-Model": ["gpt-4o", "ignored"],
  });
  expect(d?.mode).toBe("scored");
  expect(d?.chose).toBe("gpt-4o");
});

test("parses situational flags", () => {
  const d = parseDecision({
    "x-wayfinder-router-mode": "scored",
    "x-wayfinder-router-model": "gpt-4o",
    "x-wayfinder-router-served-by": "llama-local",
    "x-wayfinder-router-offline": "true",
    "x-wayfinder-router-failover": "true",
    "x-wayfinder-router-cache": "miss",
    "x-wayfinder-router-decision-only": "true",
  });
  expect(d?.offline).toBe(true);
  expect(d?.failover).toBe(true);
  expect(d?.cache).toBe("miss");
  expect(d?.decisionOnly).toBe(true);
});

test("treats explicitly falsey flag values as false", () => {
  const d = parseDecision({
    "x-wayfinder-router-mode": "scored",
    "x-wayfinder-router-model": "m",
    "x-wayfinder-router-offline": "false",
    "x-wayfinder-router-failover": "0",
  });
  expect(d?.offline).toBe(false);
  expect(d?.failover).toBe(false);
});

test("reads cache hit", () => {
  const d = parseDecision({
    "x-wayfinder-router-mode": "scored",
    "x-wayfinder-router-model": "m",
    "x-wayfinder-router-cache": "hit",
  });
  expect(d?.cache).toBe("hit");
});

test("parses the threshold-override mode", () => {
  const d = parseDecision({
    "x-wayfinder-router-mode": "threshold-override",
    "x-wayfinder-router-model": "gpt-4o",
  });
  expect(d?.mode).toBe("threshold-override");
});

test("score with trailing garbage is undefined", () => {
  const d = parseDecision({
    "x-wayfinder-router-mode": "scored",
    "x-wayfinder-router-model": "m",
    "x-wayfinder-router-score": "0.42abc",
  });
  expect(d?.score).toBeUndefined();
});

test("a present but empty flag header is false", () => {
  const d = parseDecision({
    "x-wayfinder-router-mode": "scored",
    "x-wayfinder-router-model": "m",
    "x-wayfinder-router-offline": "",
  });
  expect(d?.offline).toBe(false);
});
