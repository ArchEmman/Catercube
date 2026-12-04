# CaterCube security, safety, and privacy engineering

**Mandatory for all work; especially auth, orders, user/venue data, allergies, payments, media, location, messaging, admin, or deployment.** Distilled from Cloudflare security-audit-skill with additional application/mobile, API, privacy, and business-specific controls. It is defensive project guidance, not a formal certification, legal opinion, or replacement for a qualified independent audit.

## Core objective and evidence
Find and prevent concrete violations of trust boundaries. For a finding, identify affected principal, resource, path, security/privacy/safety outcome, evidence, severity rationale, smallest fix, and verification. Distinguish confirmed source-validated defects from hypotheses that need a safe test or owner/provider/legal answer. Never report unresolved candidates as confirmed vulnerabilities. Do not make claims of complete security based on passing automated checks.

## Threat model at every sensitive boundary
Map assets, principals, trust boundaries, entry points, flows, abuse cases, mitigations, residual risks and evidence. Consider:
- Accounts, sessions, OTP abuse, recovery, brute force, SIM swap, device/session revocation.
- Multi-tenant vendor/organization boundaries and role escalation; IDOR/BOLA across booking IDs, private media, invoices, admin operations.
- Booking/price/coupon/capacity/availability tampering, duplicate booking, unsafe state transitions, race conditions and replay.
- Payment/webhook forgery, idempotency/replay, refund/payout manipulation, settlement mismatch, duplicate event delivery, secret leakage.
- Allergy/dietary event data and safety-critical instruction alteration, omission, stale view, vendor/team non-acknowledgment, insider misuse.
- Private images/video, signed URL leakage, metadata/EXIF location, improper sharing/retention, upload malware/size abuse.
- GPS/location, contact phone numbers, masked calling, message links, notification leaks on lock screens, call recording consent.
- Admin/support privilege abuse, vendor/staff identity/KYC leakage, exports, audit-log tampering.
- API abuse, injection, SSRF, XSS/CSRF as relevant to architecture, unsafe deserialization, weak CORS, rate-limit/resource exhaustion, denial-of-wallet/paid API abuse.
- Supply-chain/build/deployment/signing risk, dependencies, CI secrets, release artifact integrity, config drift, backup/restore and deletion lifecycle.
- Privacy/data protection obligations, purpose/consent, minimization, retention, deletion, data subject rights, cross-border access, breach response.

## Minimum controls
- Deny-by-default server authorization on every operation/object, scoped to user, role, tenant, assignment, and lifecycle; never rely on UI hiding.
- Strong session/authentication design appropriate to chosen market; OTP throttling, abuse controls, secure recovery, device/session revocation; no OTP/token in logs.
- Input schemas and business invariants enforced server-side; allowlisted state transitions; idempotency and concurrency protection for critical operations.
- Least privilege, separate duties, audited high-risk admin actions, break-glass process, no shared production users; protect audit records from casual editing.
- Payment handling delegated to approved provider; no card data storage; verify signed webhooks, validate amount/currency/order, idempotently process and reconcile; sandbox first.
- Encrypt data in transit and at rest using provider/platform controls; secure key/secret storage and rotation, minimal scope, no secrets committed or pasted in chat.
- Restrict file type/size/metadata, scan or safely process uploads, use private object storage and short-lived access after authorization; defined retention/deletion.
- Minimize sensitive information in analytics, notifications, logs, crash reports and support tooling; redact phones, tokens, allergy detail, payment identifiers and GPS unless required.
- Rate limits, abuse monitoring, alerting, backups and restore tests, dependency review, secure headers/config, documented patch and incident process.
- Clear notice and valid consent/purpose for location, photos/video, notifications, messaging, calls, and recording. Call recording disabled until reviewed and approved; do not store call media by default.
- Allergy safety: clear structured data plus safe free text; separate medical allergy from preference; time/version visibility, mandatory acknowledgments, escalation and incident reporting. Do not claim the app guarantees allergen-free food.

## Safe assessment process
1. Static reconnaissance: repository architecture, roles, data flows, endpoints, migrations, auth/policy rules, secrets handling, dependencies/config. No destructive action.
2. Maintain coverage ledger in a project-appropriate security review note: each trust boundary/entry surface, checked files/tests, status, findings and gaps. Revisit changed sources.
3. Validate suspected issues with the smallest deterministic local unit/integration test using synthetic principals/data. Do not test live systems, production identities/data, shared infrastructure, or paid quotas.
4. Review findings critically; attempt to disprove before escalating. Document source references and safe reproduction. Separate confirmed, needs-validation and rejected.
5. Fix and regression-test; independently re-check critical auth/payment/media/safety changes where team/tooling permits.
6. Re-run the targeted review after changes and record residual gaps.

Do not run target-controlled/untrusted builds, scripts, browser payloads, fuzzers or dependencies in a security audit unless an OS-enforced sandbox provides the needed network isolation, restricted filesystem/environment and resource limits. If the environment cannot enforce safe execution, restrict to read-only analysis and report that executable validation remains untested. Do not probe deployed systems without explicit scope/authorization, and do not perform live penetration tests as routine app development.

## Security release gates
- Threat model and data classification reviewed; sensitive-data flows/retention approved.
- Role/object authorization tests cover negative cross-user and cross-tenant access.
- Payment/webhook, media access, booking lifecycle and allergy acknowledgment tests pass in sandbox.
- Dependency/config/secrets scans checked; no known untriaged critical/high issue in release scope; false positives documented, not hidden.
- Privacy notice/consent, incident/contact/retention policy, vendor and operations process reviewed by responsible people for chosen jurisdiction.
- Backup/restore, monitoring, access revocation and incident escalation rehearsed.
- Independent security assessment planned where risk, law, payment contracts, or app-store requirements demand it.

## Report templates
For each issue record: ID; status (`confirmed`, `needs-validation`, `rejected`); severity only where evidence supports it; affected principal/resource; source path and lines or test; preconditions; observed impact; safe reproduction; fix; verification; scope/limitations. Never invent CVEs or claim exploitation without evidence.