# Roadmap

## Phase 0 — repository foundation
- [x] Define read-only MVP scope.
- [x] Document architecture and safety boundaries.
- [ ] Add CI and baseline tests.

## Phase 1 — safe website inspector
- [ ] Validate public URLs and defend against SSRF.
- [ ] Implement bounded same-origin crawler.
- [ ] Extract metadata and accessibility signals.
- [ ] Check internal links without crawling off-origin.
- [ ] Emit evidence-backed JSON report.
- [ ] Test malformed URLs, redirects, private IPs, timeouts, and oversized responses.

## Phase 2 — repeatable monitoring
- [ ] Snapshot findings and compare runs.
- [ ] Customer-controlled scheduling.
- [ ] Alerting without central always-on infrastructure.

## Phase 3 — browser QA
- [ ] Browser-based checks in an isolated environment.
- [ ] Explicit critical user journeys and reproducible evidence.

## Phase 4 — guarded repair
- [ ] Staging-only patch proposals.
- [ ] Backup and rollback integration.
- [ ] Regression gate and human approval.
- [ ] Production rollout only after all safety gates pass.

## Release rule

A phase is complete only when its acceptance tests pass and limitations are documented. No feature is considered production-ready based on code existence alone.
