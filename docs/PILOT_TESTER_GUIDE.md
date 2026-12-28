# CaterCube pilot tester guide (private Android APK)

**What this is:** a private demo build for ~10 invited testers. It helps the CaterCube team learn
whether the booking journey is understandable and usable. **It is not a real service:** every
identity, caterer, booking, price and status inside is synthetic demo data, and nothing you do here
is binding, billed, stored on a server, or visible to anyone else.

**What this is not:** no real sign-in (no OTP/email/SMS), no real bookings, no payments, no live
server calls, no messaging, no tracking. The app works fully offline.

---

## Install (one time, ~2 minutes)

1. Open the build link the CaterCube team sent you **on your Android phone** (Android 8.0 or newer).
2. Tap **Download** / **Install**. Android will ask to allow installs from that app (browser or
   email) — allow it once ("Install unknown apps").
3. Open **CaterCube**. You should see a dark screen titled **Sandbox only · no live sign-in** with a
   "Choose a demo identity" list. That screen is the proof you have the right build.

## Choose a role and explore

- Pick any identity (Host, caterer, field crew, supervisor). Each is a **fixed test principal** — the
  label says so on screen.
- Walk the booking journey for that role: bookings list, action button, status change, quote
  estimate. Changes are **local only** and reset if you reinstall.
- Try airplane mode: everything must keep working. If anything demands the network, please tell us
  (that would be a bug).

## Update to a newer build

- Install the new APK over the old one (same app, higher version number). No uninstall needed.
- If installation refuses, uninstall and reinstall — **no real data can be lost**, there is no backend.

## What we ask you to notice (mirrors the feedback form)

- Could you tell, at every moment, what the app was showing you and what you could do next?
- Did any label, status or number confuse you? (Prices are configurable **estimates**, not quotes.)
- Did the demo/synthetic labelling feel clear or intrusive?
- Anything that looked broken, stuck, or contradictory.

**Do not enter real personal data, real phone numbers, real event details, or real payment
information. There is nothing to break, but we also collect nothing — feedback comes back to us as a
form, not telemetry.**

---

*Build identity: version `0.1.0`, profile `pilot-android`, package `com.catercube.pilot`. The exact
APK SHA-256 and source commit are recorded by the team when the build is produced (see
`docs/PILOT_RELEASE_PLAN.md` §5).* 
