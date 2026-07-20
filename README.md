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
