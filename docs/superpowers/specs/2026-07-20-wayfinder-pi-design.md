# wayfinder-pi design

A Pi extension that surfaces the Wayfinder router's decision (which model was chosen, and how)
after each routed turn, as a compact adaptive footer line, with a `/wf` command for full detail on
demand.

## Background

[Wayfinder](https://github.com/wyattjoh/wayfinder-router) is an OpenAI-compatible routing gateway.
On every routed `/v1/chat/completions` and `/messages` response it sets HTTP headers describing the
routing decision. [Pi](https://pi.dev/) is a coding-agent client that talks to the gateway as an
`openai-completions` provider. This extension reads those headers inside Pi and displays the
decision so the user can see which model served each turn and why.

This document specifies the Pi-plugin side. The Wayfinder side of the contract is fixed and is
treated here as an external interface.

## The Wayfinder contract (external, fixed)

Response headers present on every routed response:

| Header | Meaning |
|---|---|
| `x-wayfinder-router-mode` | how the model was chosen |
| `x-wayfinder-router-model` | the model the router chose |
| `x-wayfinder-router-served-by` | the model that actually served (differs on failover / offline) |
| `x-wayfinder-router-score` | complexity score, 2 decimals |
| `x-wayfinder-router-request-id` | correlates with `GET /router/recent` |

Situational headers: `x-wayfinder-router-offline`, `x-wayfinder-router-failover`,
`x-wayfinder-router-cache` (`hit`/`miss`), `x-wayfinder-router-decision-only`.

`x-wayfinder-router-mode` values (exhaustive for the Rust fork): `scored`, `pinned`,
`threshold-override`, `sticky`. The extension tolerates an unknown value rather than assuming this
set is closed (upstream Python also has `slash-pinned`, which this fork does not emit).

Gateway default base URL: `http://127.0.0.1:8088/v1`.

## Read path

Approach: read the response headers via Pi's `after_provider_response` event, which fires "after an
HTTP response is received and before its stream body is consumed" and exposes `event.status` and
`event.headers` (normalized). This is zero extra requests and always present on a routed response.

Documented Pi caveat: "Header availability depends on provider and transport. Providers that
abstract HTTP responses may not expose headers." Wayfinder is a plain `openai-completions` provider,
so headers are expected to pass through. This is confirmed empirically in the verification gate
below before the display is built.

Fallbacks (documented in the README, NOT built unless the header path fails):

- Approach 2: send `X-Wayfinder-Debug: true` and parse the `wayfinder` block from the response body.
- Approach 3: poll `GET /router/recent`, joining on `x-wayfinder-router-request-id`.

## Architecture

Three small units under `src/`:

```
src/
  parse.ts    parseDecision(headers) -> Decision | null    (pure; no runtime Pi import)
  format.ts   formatLine(Decision) -> string               (pure)
              formatDetail(Decision) -> string[]            (pure; for /wf)
  index.ts    default factory: wires Pi events to parse + format + UI  (only Pi-aware file)
```

`parse.ts` and `format.ts` import nothing at runtime from `@earendil-works/pi-coding-agent` (any Pi
type import is erased at compile). They are therefore unit-testable in isolation with no Pi runtime.
`index.ts` is the thin glue that subscribes to events and calls the UI.

## The `Decision` type

```ts
type RouterMode = "scored" | "pinned" | "threshold-override" | "sticky";

interface Decision {
  mode: RouterMode | (string & {}); // tolerate unknown values
  chose: string;                    // x-wayfinder-router-model
  servedBy: string;                 // x-wayfinder-router-served-by; falls back to chose if absent
  score?: number;                   // parsed float; absent for pinned / sticky
  requestId?: string;
  offline: boolean;
  failover: boolean;
  cache?: "hit" | "miss";
  decisionOnly: boolean;
}
```

## parseDecision(headers)

Input: the normalized headers object from `after_provider_response`
(`Record<string, string | string[] | undefined>`). Keys are read case-insensitively (normalize to
lowercase before lookup; if a value is an array take the first element).

Rules:

- If `x-wayfinder-router-mode` is absent, return `null`. This is how a non-Wayfinder provider (or a
  transport that hides headers) is distinguished from a routed response; the caller does nothing on
  `null` and never clobbers a prior decision.
- `mode` = the raw header value (not validated against the known set).
- `chose` = `x-wayfinder-router-model` (empty string if somehow absent).
- `servedBy` = `x-wayfinder-router-served-by`, falling back to `chose` when absent.
- `score` = `parseFloat(x-wayfinder-router-score)` when the header is present and parses to a finite
  number; otherwise `undefined`.
- `requestId` = `x-wayfinder-router-request-id` when present.
- `offline` / `failover` / `decisionOnly` = boolean presence-and-truthiness of their headers
  (present and not `"false"`/`"0"`).
- `cache` = `"hit"` / `"miss"` from `x-wayfinder-router-cache`, else `undefined`.

## formatLine(Decision) -> string

Produces the adaptive footer line. Table (one test per row):

| Case | Condition | Output |
|---|---|---|
| normal | `servedBy == chose` | `wf  {mode} → {chose}` + ` · {score}` if score + ` (cached)` if cache hit |
| pinned/sticky (no score) | `servedBy == chose`, no score | `wf  {mode} → {chose}` |
| cache hit | `servedBy == chose`, `cache == "hit"` | `wf  {mode} → {chose} · {score} (cached)` |
| failover | `servedBy != chose` and `failover` | `wf  {chose} → {servedBy}  (failover)` |
| offline reroute | `servedBy != chose` and `!failover` | `wf  {mode} → {servedBy}  (offline)` |

Detail rules:

- `{score}` renders with 2 decimals (the header is already 2 decimals; format defensively).
- When `servedBy == chose`, flags are appended in this precedence as space-separated parenthized
  tags: `(offline)` then `(cached)` then `(decision-only)`. `(cached)` shows only on cache `hit`.
- The `failover` and `offline reroute` rows already encode their state in the arrow; any additional
  co-occurring flag (e.g. offline during failover) is appended as an extra tag.
- Missing fields degrade: absent score omits the ` · x.xx` segment; empty `chose`/`servedBy` render
  as `?` rather than an empty token.

## formatDetail(Decision) -> string[]

Multi-line output for the `/wf` command, one field per line, from the already-captured headers (no
extra HTTP calls):

```
wayfinder - last decision
mode:        {mode}
chose:       {chose}
served by:   {servedBy}
score:       {score ?? "(n/a)"}
request-id:  {requestId ?? "(n/a)"}
flags:       {offline, failover, cache, decision-only joined, or "(none)"}
```

## index.ts (Pi glue)

```ts
import type { ExtensionAPI } from "@earendil-works/pi-coding-agent";
import { parseDecision } from "./parse";
import { formatLine, formatDetail } from "./format";

export default function (pi: ExtensionAPI) {
  let last: Decision | null = null;

  pi.on("after_provider_response", (event, ctx) => {
    const decision = parseDecision(event.headers);
    if (!decision) return;               // non-Wayfinder turn: leave prior line untouched
    last = decision;
    if (ctx.hasUI) ctx.ui.setStatus("wayfinder", formatLine(decision));
  });

  pi.on("session_start", (_event, ctx) => {
    last = null;
    if (ctx.hasUI) ctx.ui.setStatus("wayfinder", undefined); // clear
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

Notes:

- `after_provider_response` fires per provider request, including each turn and each retry, so the
  footer always reflects the most recent served model.
- `ctx.hasUI` guards the fire-and-forget UI calls (true in TUI and RPC; false in print/JSON mode).
- The exact `/wf` output surface (`ctx.ui.notify` vs an appended entry) is finalized during
  implementation against the live API; the pure `formatDetail` output is fixed by this spec.

## Testing (TDD)

`parse` and `format` are the tested surface. A case table drives the tests:

- one row per `mode` value (`scored`, `pinned`, `threshold-override`, `sticky`) plus one unknown
  value to prove tolerance;
- each situational flag: offline, failover, cache hit, cache miss, decision-only;
- served-by present / absent (fallback to chose);
- score present / absent / non-numeric;
- absent `x-wayfinder-router-mode` -> `parseDecision` returns `null`;
- header key casing and array-valued headers normalized correctly.

Test runner: `bun test` (zero-config, matches the default runtime; the pure modules have no Node or
Pi runtime dependency). The extension itself ships as TypeScript and is loaded by Pi via jiti, so
Bun is a development dependency only, not a runtime requirement.

## Project layout and distribution

```
wayfinder-pi/
  package.json          # name, deps, and the pi.extensions manifest
  src/parse.ts
  src/format.ts
  src/index.ts
  test/parse.test.ts
  test/format.test.ts
  README.md             # install, usage, and the approach 2/3 fallbacks
  CLAUDE.md             # project guidance
  AGENTS.md             # symlink -> CLAUDE.md
  docs/superpowers/specs/2026-07-20-wayfinder-pi-design.md
```

- `package.json` declares a `pi.extensions` manifest pointing at `src/index.ts`, making the package
  `pi install`-able via npm or git.
- Runtime dependency: `@earendil-works/pi-coding-agent` (types). `typebox` only if command/tool
  registration needs it; the `/wf` command as specified does not require a parameter schema, so
  `typebox` may be omitted.
- Local development: symlink the repo (or `src/index.ts`) into `~/.pi/agent/extensions/`, or add its
  path to `settings.json` `extensions`. Auto-discovered locations support `/reload` for hot reload.

## Verification gate (before writing display code)

1. Stand up the gateway locally from the wayfinder-router repo and confirm the exact header casing:
   `curl -sD - -o /dev/null http://127.0.0.1:8088/v1/chat/completions -H 'content-type: application/json' -d '{"model":"auto","messages":[{"role":"user","content":"hi"}]}' | grep -i x-wayfinder-router`
2. Run Pi with a stub extension that logs `event.headers` in `after_provider_response`, pointed at
   the gateway, to confirm the `openai-completions` transport surfaces the headers.
3. If headers are not exposed, switch to approach 2 (debug-body parse) before building the display.

## Out of scope (YAGNI)

- Building approach 2 or approach 3 (documented as README fallbacks only).
- `decision_ms` / `p50` latency enrichment (would require the `GET /router/recent` sidecar call).
- Inline transcript cards, widgets, or richer surfaces beyond the footer line and `/wf` command.
