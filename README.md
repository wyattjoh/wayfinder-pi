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

    ln -sf "$(pwd)/src/index.ts" ~/.pi/agent/extensions/wayfinder.ts

Auto-discovered extensions support `/reload` for quick iteration.

Or add the repo path to `settings.json` `extensions`.

As a package: `pi install` from npm or git once published.

## Provider Configuration

To route through a Wayfinder gateway, configure Pi with an `openai-completions`
provider in `~/.pi/agent/models.json`:

```json
{
  "providers": {
    "wayfinder": {
      "baseUrl": "http://127.0.0.1:8088/v1",
      "apiKey": "local",
      "api": "openai-completions",
      "models": [{ "id": "auto", "name": "Wayfinder (auto)", "input": ["text"], "contextWindow": 131072, "maxTokens": 32768, "cost": { "input": 0, "output": 0, "cacheRead": 0, "cacheWrite": 0 } }]
    }
  }
}
```

Then select the `wayfinder` provider and `auto` model (or set as
`defaultProvider` and `defaultModel` in `~/.pi/agent/settings.json`).

The example `baseUrl` assumes a local gateway; substitute your own host as
needed. The `apiKey` can be any placeholder for the gateway's keyless local
preset.

## Fallbacks (not built)

If a future Pi provider does not expose response headers, two other read-paths
exist on the Wayfinder side:

1. Send `X-Wayfinder-Debug: true` and parse the `wayfinder` block from the body.
2. Poll `GET /router/recent`, joining on `x-wayfinder-router-request-id`.

Neither is implemented; the header read-path is used exclusively and has been
verified end-to-end against a live gateway on the `openai-completions` transport.
