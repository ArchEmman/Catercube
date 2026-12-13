# Grafana observability and dashboards-as-code

**Source:** owner-provided `docs/product/originals/Grafana-Agent-Skill.pdf` (adapted; no Grafana project is currently assumed).

## Apply when
Use only if a Grafana stack/datasource is selected and provisioned for a real need. Do not add Grafana, provision cloud resources, or send metrics to an external service just to satisfy this playbook.

## Workflow
- Keep dashboard JSON/YAML versioned with a companion README defining metrics, labels, owners and alert runbooks.
- Discover datasource identifiers from the target environment; do not hardcode environment-specific datasource IDs.
- Prefer low-cardinality RED/USE metrics and bounded PromQL/LogQL/TraceQL; avoid email, phone, booking IDs, user IDs, event locations or other personal data in labels.
- Validate queries, units, 24-column layout positions, alert thresholds and runbook links locally before syncing.
- Connect to an instance or push dashboards only with explicit authorization; never expose service tokens.

## Pilot default
A 10-person private demo does not by itself justify standing up Grafana. Use available local/build telemetry and a small manually maintained issue log unless the owner approves an observability service and its data handling.
