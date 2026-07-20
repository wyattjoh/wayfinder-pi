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

## Local dev

Symlink into Pi's extension directory for auto-discovery:

    ln -sf "$(pwd)/src/index.ts" ~/.pi/agent/extensions/wayfinder.ts

After any code change, use `/reload` in Pi to reload the extension without
restarting the session.

## Commands

- `bun test` - run unit tests.
- `bun run typecheck` - type-check with tsc.
