# Bundled brand fonts

| Role | Family | Files | Source | Licence |
| --- | --- | --- | --- | --- |
| Display, screen titles, section titles | **Newsreader** (Production Type) | `Newsreader_400Regular.ttf`, `Newsreader_600SemiBold.ttf` | Google Fonts / `@expo-google-fonts/newsreader` 0.4.1 | SIL Open Font License 1.1 |
| Body, captions, controls, numerals | **IBM Plex Sans** (IBM) | `IBMPlexSans_400Regular.ttf`, `IBMPlexSans_600SemiBold.ttf` | Google Fonts / `@expo-google-fonts/ibm-plex-sans` 0.4.1 | SIL Open Font License 1.1 |

Both families are bundled **locally** as TTFs (required as app assets in `src/font-loader.ts`);
there is no network font request, no CDN and no telemetry. OFL permits bundling and redistribution
with the notice retained — the licence text ships with the upstream packages.

Why this pair: CaterCube is hospitality *and* operations. Newsreader is an editorial serif with open
counters and a warm, non-decorative voice — it names the moment (event date, screen title, section)
without looking like a marketing hero. IBM Plex Sans is drawn for interfaces, stays legible at
14–16 px on a phone, has true tabular figures for money/guest counts, and carries a real ₹ glyph.
Neither family is on the rejected list (Inter, Roboto, Poppins, Montserrat, Open Sans, Lato,
Archivo, DM Sans, Manrope, Plus Jakarta Sans, Space Grotesk, Geist, Funnel, *Grotesk, Instrument
Serif, Playfair Display, Fraunces).

Glyph coverage verified with fontkit at bundle time: U+20B9 (₹) present in both files.
Sizes: 116 KB / 118 KB / 218 KB / 218 KB (670 KB total).
