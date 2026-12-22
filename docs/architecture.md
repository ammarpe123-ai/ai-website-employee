# Architecture

## MVP pipeline

1. **Input validation** — accept one public HTTP(S) origin; reject credentials, localhost, private and link-local IP ranges.
2. **Bounded crawler** — same-origin GET requests only, limited page count/depth/bytes/time, honoring robots.txt and a conservative request delay.
3. **Page analyzer** — inspect response status, title, description, headings, canonical URL, viewport metadata, image alt attributes, and basic link health.
4. **Finding normalizer** — produce stable IDs, severity, evidence, URL, and remediation guidance.
5. **Report** — machine-readable JSON and concise terminal summary.

## Future modules (not implemented yet)

- Site intelligence: persistent, versioned site inventory.
- Planner: prioritize work based on evidence and impact.
- Bug hunter: deeper browser-based behavioral checks.
- Repair engine: isolated patch generation; disabled until safety gates exist.
- QA engine: regression and critical-path tests.
- Security guard: policy enforcement and risk classification.
- Memory: auditable history of findings and accepted changes.
- Revenue intelligence: optional analytics, never fabricated from page content alone.

These are logical capabilities, not a promise of separate autonomous AI agents.

## Deployment direction

GitHub Pages may host public documentation or a static dashboard. It cannot run a persistent backend worker. The initial inspector runs as a Node.js CLI or a customer-triggered scheduled job on infrastructure the customer controls. A WordPress adapter or hosted control plane is a later, separately evaluated milestone.
