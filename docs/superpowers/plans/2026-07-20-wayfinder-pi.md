# wayfinder-pi Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build a Pi extension that shows the Wayfinder router's model decision after each routed turn as an adaptive footer line, plus a `/wf` command for full detail.

**Architecture:** Three small units: `src/parse.ts` (pure header parsing into a `Decision`), `src/format.ts` (pure formatting to strings), and `src/index.ts` (thin Pi glue that subscribes to `after_provider_response`, updates the footer via `ctx.ui.setStatus`, and registers `/wf`). The pure modules import nothing at runtime from Pi, so they are unit-tested in isolation.

**Tech Stack:** TypeScript (loaded by Pi via jiti, no build step), `bun test` for unit tests, `@earendil-works/pi-coding-agent` for types only.

## Global Constraints

- Runtime read-path: Pi's `after_provider_response` event (`event.status`, `event.headers`). Never add extra HTTP requests in the MVP.
- Wayfinder headers (lowercase): `x-wayfinder-router-mode`, `-model`, `-served-by`, `-score`, `-request-id`, `-offline`, `-failover`, `-cache`, `-decision-only`.
- `x-wayfinder-router-mode` values are `scored | pinned | threshold-override | sticky`, but the type MUST tolerate unknown values (do not validate against a closed set).
- TypeScript convention: use `| undefined` unions, never `?` optional markers, on all type members. All publicly exported types and functions MUST have multi-line JSDoc.
- Writing convention: NO em dashes anywhere, including comments and UI strings. Use hyphens, commas, or parentheses.
- `parse.ts` and `format.ts` MUST NOT have any runtime import from `@earendil-works/pi-coding-agent` (type-only imports, erased at compile, are fine). This keeps them testable without the Pi runtime.
- Commit after each task with Conventional Commits messages.

---

### Task 1: Project scaffold

**Files:**
- Create: `package.json`
- Create: `tsconfig.json`
- Create: `.gitignore`
- Create: `README.md`
- Create: `CLAUDE.md`
- Create: `AGENTS.md` (symlink to `CLAUDE.md`)
- Create: `src/.gitkeep` (removed once real src lands)

**Interfaces:**
- Consumes: nothing.
- Produces: a working `bun test` command (empty suite passes) and `bun run typecheck` (passes on empty src). Package manifest exposes `pi.extensions: ["./src/index.ts"]`.

- [ ] **Step 1: Create `package.json`**

```json
{
  "name": "wayfinder-pi",
  "version": "0.1.0",
  "description": "Pi extension that shows the Wayfinder router's model decision after each routed turn",
  "type": "module",
  "license": "MIT",
  "author": "Wyatt Johnson",
  "pi": {
    "extensions": ["./src/index.ts"]
  },
  "scripts": {
    "test": "bun test",
    "typecheck": "tsc --noEmit"
  },
  "devDependencies": {
    "@earendil-works/pi-coding-agent": "*",
    "@types/bun": "latest",
    "typescript": "^5"
  }
}
```

Note: `@earendil-works/pi-coding-agent` is a devDependency because the extension imports only its types (erased at compile); the Pi runtime provides it at load time. This keeps the production install lean.

- [ ] **Step 2: Create `tsconfig.json`**

```json
{
  "compilerOptions": {
    "target": "ES2022",
    "module": "ESNext",
    "moduleResolution": "bundler",
    "strict": true,
    "noEmit": true,
    "types": ["bun"],
    "skipLibCheck": true,
    "verbatimModuleSyntax": true
  },
  "include": ["src", "test"]
}
```

`verbatimModuleSyntax` forces `import type` for type-only imports, which mechanically enforces the "no runtime Pi import in parse/format" constraint.

- [ ] **Step 3: Create `.gitignore`**

```
node_modules/
*.log
.DS_Store
```

- [ ] **Step 4: Create placeholder `src/.gitkeep`**

Empty file so `tsconfig` `include` has a directory to resolve before real source lands.

- [ ] **Step 5: Create `README.md`**

```markdown
# wayfinder-pi

A [Pi](https://pi.dev/) extension that shows which model the
[Wayfinder](https://github.com/wyattjoh/wayfinder-router) router chose (and how)
after each routed turn.

- A compact footer status line updates after every routed response, for example
  `wf  scored -> gpt-4o . 0.42`.
- `/wf` prints the full last decision (mode, chose, served-by, score, request-id, flags).

## How it works

Wayfinder sets `x-wayfinder-router-*` response headers on every routed request.
The extension reads them from Pi's `after_provider_response` event. No extra HTTP
requests are made.

## Install

Local development: symlink into Pi's extension directory.

    ln -s "$(pwd)/src/index.ts" ~/.pi/agent/extensions/wayfinder.ts

Or add the repo path to `settings.json` `extensions`. Auto-discovered locations
support `/reload`.

As a package: `pi install` from npm or git once published.

## Fallbacks (not built)

If a future Pi provider does not expose response headers, two other read-paths
exist on the Wayfinder side:

1. Send `X-Wayfinder-Debug: true` and parse the `wayfinder` block from the body.
2. Poll `GET /router/recent`, joining on `x-wayfinder-router-request-id`.

Neither is implemented; the header path is used exclusively.
```

- [ ] **Step 6: Create `CLAUDE.md`**

```markdown
# wayfinder-pi

Pi extension displaying the Wayfinder router decision. See
`docs/superpowers/specs/2026-07-20-wayfinder-pi-design.md` for the full design.

## Structure

- `src/parse.ts` - pure: `parseDecision(headers) -> Decision | null`. No runtime Pi import.
- `src/format.ts` - pure: `formatLine`, `formatDetail`. No runtime Pi import.
- `src/index.ts` - the only Pi-aware file: wires events to parse + format + UI.

## Conventions

- TypeScript: `| undefined` unions, never `?`. Multi-line JSDoc on public exports.
- No em dashes anywhere, including comments and UI strings.
- `parse.ts` and `format.ts` must stay free of runtime Pi imports so `bun test` can run them standalone.

## Commands

- `bun test` - run unit tests.
- `bun run typecheck` - type-check with tsc.
```

- [ ] **Step 7: Symlink `AGENTS.md` to `CLAUDE.md`**

Run: `ln -s CLAUDE.md AGENTS.md`

- [ ] **Step 8: Install dependencies**

Run: `bun install`
Expected: `node_modules/` created, `@earendil-works/pi-coding-agent`, `@types/bun`, `typescript` resolved with no errors.

- [ ] **Step 9: Verify the empty suite and typecheck run**

Run: `bun test`
Expected: exits 0, "0 tests" (or "No tests found"), no error.

Run: `bun run typecheck`
Expected: exits 0, no output.

- [ ] **Step 10: Commit**

```bash
git add -A
git commit -m "chore: scaffold wayfinder-pi pi extension package"
```

---

### Task 2: Verify the header read-path against a live gateway (manual gate)

This gate confirms the core assumption before any display code is written: that Wayfinder's headers reach Pi's `after_provider_response` event through the `openai-completions` transport. If they do not, STOP and switch to fallback approach 2 (debug-body parse) before continuing.

**Files:**
- Create (throwaway, not committed): `/tmp/wf-probe.ts`

**Interfaces:**
- Consumes: a running Wayfinder gateway and a Pi install configured to use it.
- Produces: confirmed exact header casing and confirmed that `event.headers` contains the `x-wayfinder-router-*` keys. Record the observed `event.headers` shape (object of strings, arrays, or a Headers-like object) since Task 3's `parseDecision` input type depends on it.

- [ ] **Step 1: Stand up the Wayfinder gateway**

From the `wayfinder-router` repo (separate checkout), start the gateway on its default bind `127.0.0.1:8088`. The exact invocation was not verified in the handoff session; try, in order:

```bash
cargo run -p wayfinder-internal-gateway
# or the CLI:
cargo run -p wayfinder-router -- serve
```

Confirm it is listening: `curl -s http://127.0.0.1:8088/healthz`.

- [ ] **Step 2: Confirm the exact header casing with curl**

Run:

```bash
curl -sD - -o /dev/null http://127.0.0.1:8088/v1/chat/completions \
  -H 'content-type: application/json' \
  -d '{"model":"auto","messages":[{"role":"user","content":"hi"}]}' \
  | grep -i x-wayfinder-router
```

Expected: several `x-wayfinder-router-*` header lines. Record their exact casing (HTTP headers are case-insensitive, but note what the server emits).

- [ ] **Step 3: Write the throwaway Pi probe extension**

Create `/tmp/wf-probe.ts`:

```typescript
import type { ExtensionAPI } from "@earendil-works/pi-coding-agent";
import { appendFileSync } from "node:fs";

export default function (pi: ExtensionAPI) {
  pi.on("after_provider_response", (event) => {
    appendFileSync(
      "/tmp/wf-probe.log",
      JSON.stringify({ status: event.status, headers: event.headers }, null, 2) + "\n",
    );
  });
}
```

Writing to a file (not `console.log`) avoids the TUI swallowing the output.

- [ ] **Step 4: Run Pi against the gateway with the probe loaded**

Configure Pi to use the gateway as a provider (base URL `http://127.0.0.1:8088/v1`, `api: openai-completions`; see Pi custom-provider docs, or reuse an existing wayfinder provider config). Then:

```bash
pi -e /tmp/wf-probe.ts
```

Send one message to a wayfinder-routed model, then inspect the log:

```bash
cat /tmp/wf-probe.log
```

Expected: a JSON object whose `headers` contains `x-wayfinder-router-mode`, `-model`, `-served-by`, `-score`, `-request-id`.

- [ ] **Step 5: Decide and record**

- If the headers are present: note the exact `headers` value shape (plain object with string values, arrays, or a Headers-like object). Task 3's `HeaderMap` type and `get()` helper must match it. Proceed to Task 3.
- If the headers are absent: STOP. The header read-path is not viable on this transport. Update the spec's "Read path" section and re-plan around fallback approach 2 (send `X-Wayfinder-Debug: true`, parse the `wayfinder` body block) before continuing.

- [ ] **Step 6: Remove the probe**

Run: `rm -f /tmp/wf-probe.ts /tmp/wf-probe.log`

No commit (this task produces no repo changes).

---

### Task 3: `src/parse.ts` - header parsing

**Files:**
- Create: `src/parse.ts`
- Test: `test/parse.test.ts`
- Delete: `src/.gitkeep`

**Interfaces:**
- Consumes: `HeaderMap` shape confirmed in Task 2.
- Produces:
  - `type RouterMode = "scored" | "pinned" | "threshold-override" | "sticky" | (string & {})`
  - `type HeaderMap = Record<string, string | string[] | undefined>`
  - `interface Decision { mode: RouterMode; chose: string; servedBy: string; score: number | undefined; requestId: string | undefined; offline: boolean; failover: boolean; cache: "hit" | "miss" | undefined; decisionOnly: boolean; }`
  - `function parseDecision(headers: HeaderMap): Decision | null`

- [ ] **Step 1: Write the failing tests**

Create `test/parse.test.ts`:

```typescript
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
```

- [ ] **Step 2: Run tests to verify they fail**

Run: `bun test test/parse.test.ts`
Expected: FAIL, cannot resolve `../src/parse` (module not found).

- [ ] **Step 3: Implement `src/parse.ts`**

```typescript
/**
 * The way the Wayfinder router selected a model for a request.
 *
 * The Rust fork emits `scored`, `pinned`, `threshold-override`, and `sticky`.
 * The type stays open to tolerate values from other Wayfinder builds (for
 * example upstream Python's `slash-pinned`).
 */
export type RouterMode =
  | "scored"
  | "pinned"
  | "threshold-override"
  | "sticky"
  | (string & {});

/**
 * Normalized HTTP headers as delivered by Pi's `after_provider_response`
 * event. Keys may be any case and values may be a string or an array of
 * strings.
 */
export type HeaderMap = Record<string, string | string[] | undefined>;

/**
 * A single Wayfinder routing decision parsed from the `x-wayfinder-router-*`
 * response headers.
 */
export interface Decision {
  /**
   * How the model was chosen (`x-wayfinder-router-mode`).
   */
  mode: RouterMode;
  /**
   * The model the router chose (`x-wayfinder-router-model`).
   */
  chose: string;
  /**
   * The model that actually served the request
   * (`x-wayfinder-router-served-by`); falls back to `chose` when the header is
   * absent.
   */
  servedBy: string;
  /**
   * The complexity score (`x-wayfinder-router-score`), or `undefined` when the
   * header is absent or not a finite number.
   */
  score: number | undefined;
  /**
   * The request id (`x-wayfinder-router-request-id`) for correlating with
   * `GET /router/recent`, or `undefined` when absent.
   */
  requestId: string | undefined;
  /**
   * Whether the gateway served offline (`x-wayfinder-router-offline`).
   */
  offline: boolean;
  /**
   * Whether the request failed over to a different model
   * (`x-wayfinder-router-failover`).
   */
  failover: boolean;
  /**
   * The cache outcome (`x-wayfinder-router-cache`), or `undefined` when absent.
   */
  cache: "hit" | "miss" | undefined;
  /**
   * Whether the gateway ran in decision-only mode with no backend configured
   * (`x-wayfinder-router-decision-only`).
   */
  decisionOnly: boolean;
}

const PREFIX = "x-wayfinder-router-";

/**
 * Read a single header value case-insensitively, returning the first element
 * when the value is an array and `undefined` when the header is absent.
 */
function get(headers: HeaderMap, name: string): string | undefined {
  for (const key of Object.keys(headers)) {
    if (key.toLowerCase() === name) {
      const value = headers[key];
      return Array.isArray(value) ? value[0] : value;
    }
  }
  return undefined;
}

/**
 * Interpret a header's presence as a boolean: true when present and not
 * explicitly falsey (`"false"` or `"0"`).
 */
function flag(headers: HeaderMap, name: string): boolean {
  const value = get(headers, name);
  if (value === undefined) return false;
  const normalized = value.trim().toLowerCase();
  return normalized !== "false" && normalized !== "0";
}

/**
 * Parse the `x-wayfinder-router-*` response headers into a {@link Decision}.
 *
 * Returns `null` when `x-wayfinder-router-mode` is absent, which indicates the
 * response did not come from a Wayfinder-routed provider (or the transport did
 * not expose the headers). Callers should do nothing on `null` rather than
 * clobbering a previous decision.
 *
 * @param headers - Normalized response headers from `after_provider_response`.
 * @returns The parsed decision, or `null` when the response is not Wayfinder-routed.
 */
export function parseDecision(headers: HeaderMap): Decision | null {
  const mode = get(headers, `${PREFIX}mode`);
  if (mode === undefined) return null;

  const chose = get(headers, `${PREFIX}model`) ?? "";
  const servedBy = get(headers, `${PREFIX}served-by`) ?? chose;

  const scoreRaw = get(headers, `${PREFIX}score`);
  const scoreNum = scoreRaw === undefined ? Number.NaN : Number.parseFloat(scoreRaw);
  const score = Number.isFinite(scoreNum) ? scoreNum : undefined;

  const cacheRaw = get(headers, `${PREFIX}cache`)?.trim().toLowerCase();
  const cache = cacheRaw === "hit" ? "hit" : cacheRaw === "miss" ? "miss" : undefined;

  return {
    mode,
    chose,
    servedBy,
    score,
    requestId: get(headers, `${PREFIX}request-id`),
    offline: flag(headers, `${PREFIX}offline`),
    failover: flag(headers, `${PREFIX}failover`),
    cache,
    decisionOnly: flag(headers, `${PREFIX}decision-only`),
  };
}
```

- [ ] **Step 4: Delete the placeholder**

Run: `rm -f src/.gitkeep`

- [ ] **Step 5: Run tests to verify they pass**

Run: `bun test test/parse.test.ts`
Expected: PASS, all tests green.

- [ ] **Step 6: Typecheck**

Run: `bun run typecheck`
Expected: exits 0, no output.

- [ ] **Step 7: Commit**

```bash
git add src/parse.ts test/parse.test.ts
git add -u
git commit -m "feat: parse wayfinder router headers into a Decision"
```

---

### Task 4: `src/format.ts` - adaptive line and detail formatting

**Files:**
- Create: `src/format.ts`
- Test: `test/format.test.ts`

**Interfaces:**
- Consumes: `Decision` from `src/parse.ts` (type-only import).
- Produces:
  - `function formatLine(decision: Decision): string`
  - `function formatDetail(decision: Decision): string[]`

- [ ] **Step 1: Write the failing tests**

Create `test/format.test.ts`:

```typescript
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
```

Note: the tests use `→` (right arrow) and `·` (middle dot) escapes to keep the expected strings unambiguous. The implementation may write the literal glyphs.

- [ ] **Step 2: Run tests to verify they fail**

Run: `bun test test/format.test.ts`
Expected: FAIL, cannot resolve `../src/format`.

- [ ] **Step 3: Implement `src/format.ts`**

```typescript
import type { Decision } from "./parse";

/**
 * Render a model identifier for display, substituting `?` for an empty value.
 */
function model(name: string): string {
  return name.length > 0 ? name : "?";
}

/**
 * Format a score to two decimals, matching the gateway header precision.
 */
function score(value: number): string {
  return value.toFixed(2);
}

/**
 * Collect the parenthesized flag tags appended to a normal footer line, in a
 * stable precedence: offline, cached, decision-only. `cached` is included only
 * when `includeCached` is true and the cache outcome is a hit.
 */
function normalTags(decision: Decision): string[] {
  const out: string[] = [];
  if (decision.offline) out.push("offline");
  if (decision.cache === "hit") out.push("cached");
  if (decision.decisionOnly) out.push("decision-only");
  return out;
}

/**
 * Join tags into a trailing ` (a) (b)` suffix, or an empty string when none.
 */
function suffix(tags: string[]): string {
  return tags.map((t) => ` (${t})`).join("");
}

/**
 * Format a {@link Decision} into the adaptive one-line footer string.
 *
 * Normal (served equals chose): `wf  {mode} -> {chose}` with an optional
 * ` . {score}` and flag tags. Failover: `wf  {chose} -> {served}  (failover)`.
 * Offline reroute (served differs, no failover): `wf  {mode} -> {served}  (offline)`.
 *
 * @param decision - The routing decision to render.
 * @returns A compact one-line string for `ctx.ui.setStatus`.
 */
export function formatLine(decision: Decision): string {
  const substituted = decision.servedBy !== decision.chose;

  if (substituted && decision.failover) {
    // Extra tags after (failover), minus offline which is not shown here.
    const extra = suffix(normalTags(decision).filter((t) => t !== "offline" && t !== "cached"));
    return `wf  ${model(decision.chose)} → ${model(decision.servedBy)}  (failover)${extra}`;
  }

  if (substituted) {
    // Offline reroute: mode -> served. offline is encoded in the label already.
    const extra = suffix(normalTags(decision).filter((t) => t !== "offline" && t !== "cached"));
    return `wf  ${decision.mode} → ${model(decision.servedBy)}  (offline)${extra}`;
  }

  const scorePart = decision.score !== undefined ? ` · ${score(decision.score)}` : "";
  return `wf  ${decision.mode} → ${model(decision.chose)}${scorePart}${suffix(normalTags(decision))}`;
}

/**
 * Format a {@link Decision} into the multi-line detail shown by `/wf`, one
 * string per line, built entirely from the captured headers (no extra HTTP).
 *
 * @param decision - The routing decision to render.
 * @returns One string per line, ready to join with newlines.
 */
export function formatDetail(decision: Decision): string[] {
  const flags: string[] = [];
  if (decision.offline) flags.push("offline");
  if (decision.failover) flags.push("failover");
  if (decision.cache !== undefined) flags.push(`cache:${decision.cache}`);
  if (decision.decisionOnly) flags.push("decision-only");

  return [
    "wayfinder - last decision",
    `mode:        ${decision.mode}`,
    `chose:       ${model(decision.chose)}`,
    `served by:   ${model(decision.servedBy)}`,
    `score:       ${decision.score !== undefined ? score(decision.score) : "(n/a)"}`,
    `request-id:  ${decision.requestId ?? "(n/a)"}`,
    `flags:       ${flags.length > 0 ? flags.join(", ") : "(none)"}`,
  ];
}
```

Note: the source uses `→` / `·` escapes so the file stays pure ASCII; equivalently write the literal `->`-style glyphs. Do not use an em dash anywhere.

- [ ] **Step 4: Run tests to verify they pass**

Run: `bun test test/format.test.ts`
Expected: PASS, all tests green.

- [ ] **Step 5: Run the full suite and typecheck**

Run: `bun test`
Expected: PASS, both files green.

Run: `bun run typecheck`
Expected: exits 0.

- [ ] **Step 6: Commit**

```bash
git add src/format.ts test/format.test.ts
git commit -m "feat: format decisions into the adaptive line and /wf detail"
```

---

### Task 5: `src/index.ts` - Pi glue and live smoke test

**Files:**
- Create: `src/index.ts`

**Interfaces:**
- Consumes: `parseDecision` from `src/parse.ts`, `formatLine`/`formatDetail` from `src/format.ts`, `ExtensionAPI` (type-only) from `@earendil-works/pi-coding-agent`.
- Produces: the default-export extension factory. No further tasks depend on it.

- [ ] **Step 1: Implement `src/index.ts`**

```typescript
import type { ExtensionAPI } from "@earendil-works/pi-coding-agent";
import type { Decision } from "./parse";
import { parseDecision } from "./parse";
import { formatDetail, formatLine } from "./format";

/**
 * Pi extension entry point. After each routed provider response it updates a
 * footer status line with the Wayfinder routing decision, and registers a
 * `/wf` command that prints the full last decision.
 *
 * @param pi - The Pi extension API.
 */
export default function (pi: ExtensionAPI): void {
  let last: Decision | null = null;

  pi.on("after_provider_response", (event, ctx) => {
    const decision = parseDecision(event.headers);
    // A non-Wayfinder response yields null; leave the prior line untouched.
    if (!decision) return;
    last = decision;
    if (ctx.hasUI) ctx.ui.setStatus("wayfinder", formatLine(decision));
  });

  pi.on("session_start", (_event, ctx) => {
    last = null;
    if (ctx.hasUI) ctx.ui.setStatus("wayfinder", undefined);
  });

  pi.registerCommand("wf", {
    description: "Show the last Wayfinder routing decision",
    handler: async (_args, ctx) => {
      const lines = last ? formatDetail(last) : ["wayfinder - no routed response yet"];
      ctx.ui.notify(lines.join("\n"), "info");
    },
  });
}
```

If Task 2 found `event.headers` typed as something other than `HeaderMap` (for example a `Headers`-like object), adapt the argument passed to `parseDecision` here (for example `Object.fromEntries(event.headers)`), keeping `parseDecision`'s signature unchanged.

- [ ] **Step 2: Typecheck**

Run: `bun run typecheck`
Expected: exits 0. If `pi.on`, `pi.registerCommand`, `event.headers`, or `ctx.ui` type signatures differ from those used here, reconcile against the installed `@earendil-works/pi-coding-agent` types (the authoritative source) without changing the parse/format modules.

- [ ] **Step 3: Live smoke test in Pi**

Symlink for local dev and reload:

```bash
ln -sf "$(pwd)/src/index.ts" ~/.pi/agent/extensions/wayfinder.ts
```

Start Pi against the gateway (as in Task 2), send a message to a wayfinder-routed model, and confirm:
- the footer shows a line like `wf  scored -> gpt-4o . 0.42`;
- `/wf` prints the full detail block;
- switching to a non-wayfinder model and sending a message leaves the last line unchanged (no clobber);
- `/new` clears the footer line.

- [ ] **Step 4: Commit**

```bash
git add src/index.ts
git commit -m "feat: wire the wayfinder footer line and /wf command into pi"
```

---

### Task 6: Finalize docs

**Files:**
- Modify: `README.md` (fill any gaps found during the smoke test)
- Modify: `CLAUDE.md` (add the confirmed run/reload commands)

**Interfaces:**
- Consumes: findings from Task 5's smoke test.
- Produces: accurate install and dev docs.

- [ ] **Step 1: Update `README.md`**

Reconcile the install snippet with what actually worked in Task 5 (symlink target path, any provider configuration Pi needed to route to the gateway). Correct anything that did not match reality.

- [ ] **Step 2: Update `CLAUDE.md`**

Add a "Local dev" section with the exact symlink command and the `/reload` note confirmed in Task 5.

- [ ] **Step 3: Commit**

```bash
git add README.md CLAUDE.md
git commit -m "docs: finalize install and local-dev instructions"
```

---

## Notes for the implementer

- Run tasks in order. Task 2 is a hard gate: if the headers do not reach Pi, stop and re-plan around fallback approach 2 before writing any display code.
- The pure modules (`parse.ts`, `format.ts`) are the only unit-tested code and must never import the Pi runtime. The `verbatimModuleSyntax` compiler option enforces this: a non-`type` import of a Pi value in those files will fail typecheck.
- The `@earendil-works/pi-coding-agent` types are the authority for `pi.on` event names, event payload shapes, and `ctx.ui` methods. Where this plan's glue signatures differ from the installed types, follow the installed types and adjust `src/index.ts` only.
