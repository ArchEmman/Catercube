# k6 performance and reliability checks

**Source:** owner-provided `docs/product/originals/K6-LoadTesting-Agent-Skill.pdf` (adapted; k6 is not assumed installed).

## Apply when
Use a load profile only after identifying the endpoint, isolated environment, realistic non-sensitive workload, and explicit capacity objective. Do not run against Production, public Preview, Supabase/Auth/SMTP provider endpoints, or any third party without explicit authorization.

## Workflow
1. Inspect routes/OpenAPI and choose functional assertions and a bounded SLO for the target.
2. Start with a 1-VU smoke check before increasing concurrency.
3. If justified, model a small, controlled cohort. Use synthetic data, fixed-duration tests, URL grouping for dynamic IDs, and explicit rate/latency thresholds.
4. Observe server-side CPU/memory/errors only in a controlled target; do not export personal or secret values.
5. Increase load only with written target authorization and evidence the environment is isolated; diagnose and retest regressions.

## Pilot guardrails
For a 10-person demo, test only local/ephemeral resources and a bounded workload approximating at most the cohort. Do not send real OTPs or create real bookings/payments during load tests. If the pilot is local-only/offline, network load testing is not applicable; record it as not needed rather than inventing a pass.
