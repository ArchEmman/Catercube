# India payment provider & settlement research — options for owner decision

**Status:** Research only. **Nothing here is approved, and no provider choice has been made.** This
document exists so the owner can decide `D-007` (provider), `D-006` (fees/deposit/tax/refund) and the
payout model with the trade-offs in front of them rather than a silent default.

> **Owner/board direction now recorded in `D-020` (2026-12-04).** The **intended** model is a
> **caterer↔customer contract** in which **CaterCube collects one checkout and settles the caterer
> afterwards**, with a **refund if CaterCube fails to deliver a confirmed booking**. That intent makes
> the *split-settlement* column below more important than raw headline rate — but it is **pending
> CA/legal validation**, and the refund amount/timing/exceptions are undecided. Nothing in this file
> moves the project off sandbox-only (`D-019`).

**Date:** 2026-12-04 · **Researched by:** agent, via public web sources · **Network research:** possible.

> **Not advice.** I am not a lawyer, chartered accountant, or compliance officer. Figures below are
> *as published by third parties at the time of research* and several conflict. Treat every number as
> a starting point for a quote from the provider and a review by the owner's CA/advisor — not as a
> CaterCube commitment.

## Why this is a decision and not an implementation detail

CaterCube takes money from the **client** and pays the **partner caterer** for food it prepared.
That means it is not a simple "collect a payment" shop: it collects on behalf of, and then pays out
to, a third party. In India that shape is regulated differently from ordinary e-commerce:

- The provider that touches customer money must be an **RBI-authorised Payment Aggregator (PA)**;
  customer funds must sit in an **escrow account** with a scheduled commercial bank, ring-fenced from
  the aggregator's own money.
- Whether CaterCube is also an **e-commerce operator** for tax purposes (TCS under CGST §52, TDS
  under the income-tax e-commerce provision) depends on whether CaterCube is *legally* the seller to
  the client or only a facilitator. **That is a structural question for the owner and their CA** — it
  changes the tax and settlement design, not just a rate.

So `D-007` is really two decisions: *who acquires the payment*, and *who holds and moves the money
before the caterer is paid*.

## Option A — Razorpay (with Route for marketplace splits)

- **Licence:** RBI-authorised Payment Aggregator (authorised 19 Dec 2023), also holds PA-CB
  (cross-border). Frequently cited as the broadest single-dashboard product set.
- **Published pricing (third-party summaries, Sept 2026):** ~2% domestic cards/UPI/netbanking, up to
  ~3% international cards, ~1% international bank transfers; 18% GST **on the fee**, not on the sale.
  No setup fee reported. New-merchant promo (0% for 90 days or first ₹5 lakh) reported.
- **Settlement:** reported as T+1 or T+2 depending on source and method (cards generally T+2, UPI
  T+1). Instant settlement is a paid add-on; the per-transaction rate is quoted in the dashboard
  rather than published.
- **Marketplace fit:** **Route** does split settlements — collect once, deduct CaterCube's commission
  and pay the caterer on its own schedule. This is the closest match to CaterCube's model.
- **Relevant caution:** Razorpay is a PA, **not** an e-commerce operator under the tax rules — so if
  CaterCube is legally the seller, CaterCube's own TCS/TDS obligations stay with CaterCube and are
  *not* discharged by the gateway.

## Option B — Cashfree Payments

- **Licence:** RBI-authorised PA (same authorisation date as Razorpay), PA-CB, and a prepaid
  instrument authorisation.
- **Published pricing:** ~**1.95% + 18% GST** on domestic methods (≈2.30% all-in) — marginally cheaper
  than Razorpay's headline 2%. International cards ~2.99%. Instant settlement from ~0.30% + GST.
  New-merchant offer reported as 0% platform fee on first ₹20 lakh until 31 Mar 2027, with **GST
  still charged** on the standard 1.95%, so the "free" period is not literally free.
- **Settlement:** T+2 standard per its merchant terms; the T+1 "next-day" headline belongs to the
  promo. Split settlements supported.
- **Relevant caution:** In **March 2026 the RBI fined Cashfree ₹3.10 lakh** for impermissible debits
  from its escrow account (inspection period Apr 2024–Jun 2025). The penalty is small and the RBI did
  not rule on customer transactions — but escrow hygiene is precisely the control that protects
  CaterCube's caterer payouts, so this belongs in the risk conversation rather than being glossed.
  Re-check current status on the RBI's published PA list before signing anything.

## Option C — PhonePe Payment Gateway

- **Licence:** RBI-authorised PA (reported 19 Sept 2025), PA-O and PA-P categories.
- **Fit:** strongest if the customer base is overwhelmingly UPI-first; reported ~1.95% headline, no
  setup fee. Marketplace/split-settlement depth is less well documented in the sources reviewed than
  Route, and pricing is less publicly itemised. Would need a direct quote and a split-settlement
  confirmation before it could be compared like-for-like.

## Option D — Easebuzz / others

- RBI-authorised, T+1 reported, **split payments for marketplaces** supported, but **no public rate
  card** — pricing sector- and volume-based, quote-only. Cannot be compared on published numbers.

## What the sources could NOT agree on

Recorded honestly rather than averaged into a fake certainty:

| Point | Conflict |
| --- | --- |
| Standard settlement | Cashfree: T+2 in its terms vs T+1 in its promo/homepage. Razorpay: T+1 in one summary, T+2 cards in another. |
| Headline domestic rate | 1.95% (Cashfree) vs 2% (Razorpay) — both before 18% GST. Offers move the effective rate around. |
| Income-tax TDS on marketplace payouts | One source says **1%** under old §194-O; two others say **0.1%** (and cite a §393 successor in the Income-tax Act 2025). **Materially different — must be confirmed by a CA.** |
| Who is the "operator" | Depends on CaterCube's legal structure as seller vs facilitator — not resolvable from provider docs. |

## Structural question: answered as *intent*, still needing validation

**Does the client contract with CaterCube, or with the caterer?**

**Owner/board answer (`D-020` A3):** the **intended** structure is a **caterer↔customer contract**, with
**CaterCube collecting one checkout** and **settling the caterer later**. That is confirmed *product
intent* — it is **not** a settled legal position, and it is exactly where the hard questions land:

- **Who is the merchant of record** for the collected payment, and whose name appears on the customer's
  card statement?
- **Who invoices the customer**, and who is liable for **GST on the supply**?
- **Is CaterCube an e-commerce operator** for TCS (§52 CGST) and income-tax TDS purposes once it
  collects on behalf of caterers? The sources disagree on the rate (1% vs 0.1%) before you even reach
  the question of applicability.
- **Who carries refund liability** when CaterCube fails to deliver a confirmed booking — CaterCube,
  the caterer, or both contractually?
- **Escrow and payout timing:** under RBI payment-aggregator rules customer money sits in the
  aggregator's escrow account and is settled to the *merchant*. If the caterer is the supplier but
  CaterCube is the collecting entity, the **payout chain needs explicit design** (Route-style split
  settlement, a nodal/escrow arrangement, or CaterCube as merchant with a separate payout contract).

**Consequence for provider choice:** a gateway that only does "collect and settle to one merchant"
is **not obviously sufficient** for this shape. Split settlement (Razorpay Route, Cashfree/Easebuzz
split payments) is likely to matter more than a few basis points of MDR. That is a hypothesis to
validate with the providers, not a recommendation to act on.

**Still not mine to choose** — the contract structure, tax position and payout design must be
confirmed by the owner's CA/legal adviser before any live checkout.

## Recommendation (provisional — for the owner to accept or reject)

Not a decision, and deliberately not implemented:

1. **Shortlist Razorpay (Route) and Cashfree** for a real quote and a sandbox walkthrough. Route's
   marketplace split is the closest published fit to "collect from client, pay the caterer later".
2. **Do not build any provider-specific integration** until `D-007` is signed off — which is why this
   session's engine sits behind a provider port with a synthetic double and no vendor SDK.
3. **Get the seller-vs-facilitator question and the TCS/TDS position answered by the owner's CA**
   before any live money moves. `R-002` continues to block live capture until then.
4. Then decide: acquiring provider, payout mechanism, settlement cadence, refund window, and who
   absorbs MDR/GST on the fee (CaterCube or the caterer).

**Questions to put to each provider in writing** (they follow directly from `D-020` A3):

1. Can you split-settle a single customer payment to a **third-party caterer** who is the intended
   supplier, and who is the merchant of record on the customer's statement?
2. Whose GSTIN appears on the customer invoice, and how do you report e-commerce-operator TCS/TDS for
   a platform that collects on behalf of suppliers?
3. What is your **refund mechanism when the platform cancels**, and can a refund be issued by the
   platform rather than the supplier?
4. What is the **settlement cadence and reserve** for caterers, and what happens to funds in flight if
   a booking is cancelled after capture?
5. Provide an **auditable, itemised settlement and fee export** usable for a customer-facing charge
   breakdown (`D-020` A6).

## Coverage and capacity are NOT resolved by this direction

Nationwide-India intent (`D-020` A1) says nothing about **where CaterCube can actually serve**:

- There is **no serviceable-area matrix** — no city list, radius, or verified-caterer inventory per area.
- There is **no approved capacity model** — no maximum guests per event, no concurrent-event limit, no
  field-team throughput figure (`D-005` remains open).
- The confirmed **48-hour floor** is feasible only if caterer *and* field-team capacity can be verified
  inside that window for that specific location and date. That is an operational claim, currently
  untested.

**Therefore: never render nationwide coverage as availability.** Any UI must require verified caterer
capacity **and** verified CaterCube field-team capacity for the location/date before implying
availability, and otherwise show "request received, not confirmed".

## What this session's code deliberately does NOT do

- No provider SDK, API key, webhook secret, or network call of any kind.
- No real capture, refund, settlement, payout, or escrow action.
- No fee, tax, deposit, or commission rate encoded as fact — the quote config remains an explicitly
  labelled illustrative sandbox value (`isConfiguredRateNotice`), and `R-002` still blocks live money.
- No claim that the simulated results are payments. Every result carries `isSimulation: true` and the
  `PAYMENT_SIMULATION_NOTICE` string, and the audit actor is `payment_provider_sandbox` with the note
  "No money moved."
- No live checkout, no merchant/contract configuration, no refund policy encoded as a promise. The
  confirmed refund *principle* (`D-020` A5) is deliberately **not** turned into a percentage, deadline
  or user-facing promise, because amount/timing/exceptions are undecided.
