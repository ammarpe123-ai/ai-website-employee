# AI Website Employee

A safety-first, platform-agnostic website inspection and maintenance assistant.

## Current scope: MVP 0.1

The first milestone is deliberately **read-only**: inspect a public website, collect a bounded set of pages, detect basic technical and accessibility issues, and produce an evidence-backed report. It does not modify customer websites, access private areas, submit forms, or run destructive tests.

## Design principles

- **Customer-hosted execution where practical:** no mandatory always-on central worker in the initial architecture.
- **Bounded work:** explicit page, depth, timeout, and response-size limits.
- **Evidence before conclusions:** every finding should include the affected URL and observable evidence.
- **Safe by default:** read-only inspection first; any future repair workflow requires backups, staging, tests, approval gates, and rollback.
- **Honest capabilities:** advanced AI analysis may require a separately configured model provider; no claim of free, unlimited, autonomous AI.

## Repository layout

- `engine/` — inspection and reporting core.
- `docs/` — architecture, safety model, and roadmap.
- `tests/` — automated tests.
- `.github/workflows/` — CI.

## Run locally

Requires Node.js 20+.

```bash
npm test
npm run inspect -- https://example.com
```

The inspector only makes bounded HTTP GET requests to public HTTP(S) pages. Respect website terms, robots directives, rate limits, and authorization.

## Status

Foundation in progress. This repository is not yet a production-ready security scanner or autonomous repair agent.
