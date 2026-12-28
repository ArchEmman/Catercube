# OWASP ZAP DAST for authorized local targets

**Source:** owner-provided `docs/product/originals/OWASP-ZAP-DAST-Agent-Skill.pdf` (adapted; does not authorize a scan).

## Apply when
Use for a scoped dynamic security smoke test of a local isolated app/API or explicitly authorized staging target. Do not scan public Vercel Preview, third-party providers, or Production without explicit written scope/authorization. Do not scan shared targets as a routine CI shortcut.

## Workflow
1. Record target, owner/authorization, environment, test accounts and excluded paths. Prefer disposable local data.
2. Start with passive baseline/header checks. Use an OpenAPI definition and test credentials only when safely available; keep tokens out of reports/logs.
3. Review each medium/high finding with its request/response evidence and confidence; distinguish false positives from confirmed issues.
4. Fix confirmed source-level causes, then rerun the same bounded scan against the same isolated target.
5. Retain sanitized reports; never commit auth cookies, access tokens, PII or raw sensitive bodies.

## CaterCube guardrails
- No destructive active scan against a shared backend. For the 10-person pilot, use a local/ephemeral target and synthetic principals only.
- Follow `security-and-privacy.md` execution restrictions. If OS-level isolation or safe target ownership cannot be established, perform static review and report DAST as unrun.
- ZAP output is triage evidence, not a certification or automatic release pass.
