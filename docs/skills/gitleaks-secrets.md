# Gitleaks secret detection and remediation

**Source:** owner-provided `docs/product/originals/Gitleaks-Secrets-Agent-Skill.pdf` (adapted; no Gitleaks binary is assumed installed).

## Apply when
Use before commits/builds and before distributing a release artifact; run staged/worktree scans and, when available, an authorized repository-history audit. If the tool is unavailable, say so and use repository secret-scan CI/manual checks without claiming a Gitleaks pass.

## Workflow and guardrails
1. Scan uncommitted/staged content and the repository with redacted output. Never print secret values in logs or transcripts.
2. Triage by rule, file, line, entropy and commit; synthetic fixtures/placeholders are not real credentials, but verify rather than blanket-allowlist.
3. For confirmed secrets, remove from current code, rotate/revoke any shared/remote credential immediately, and treat history as still exposed. A cleanup commit alone does not erase Git history.
4. Keep `.env` ignored and templates value-free. Add pre-commit/CI enforcement only after inspecting the repository's existing hooks/tooling.
5. Do not add broad allowlists to hide findings; allowlist only verified synthetic fixtures or non-secret hashes with rationale.

Never paste secrets into chat or reports. For the private pilot, scan both source and the generated APK/build metadata for accidental embedded service credentials.
