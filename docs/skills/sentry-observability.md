# Sentry observability and error triage

**Source:** owner-provided `docs/product/originals/Sentry-Agent-Skill.pdf` (adapted; not an installed Sentry integration).

## Apply when
Use when the repo has an approved Sentry project/SDK or when diagnosing a Sentry-reported crash. Do not create an account, add an SDK, transmit telemetry, or access a live project merely because this skill exists.

## Workflow
1. Confirm project/environment scope and that access is authorized. Prefer local reproduction and synthetic data.
2. Inspect the exact exception, in-app stack frames, breadcrumbs and traces available; prioritize application frames over vendor-library frames.
3. Reproduce the issue with a focused regression test before changing code; compare against the current commit.
4. Apply the smallest safe patch and run focused plus full relevant checks.
5. Close or mark an issue resolved only when the fixed build contains the passing regression test.

## CaterCube privacy guardrails
- Never commit or expose DSNs/auth tokens; use approved secure config. Treat DSNs as sensitive project configuration even if a vendor classifies a client DSN as public.
- Do not send OTPs, access/refresh tokens, full email/phone, event addresses, allergy details, payment identifiers, or customer content in logs, breadcrumbs, tags, or user context. Scrub before transmission.
- Production issue querying requires explicit authorized access. No production telemetry or user data is to be pulled for a private pilot planning task.
- If Sentry is not configured, use local logs and tester-reported steps; do not claim Sentry monitoring exists.
