# Preview provenance — which build is the live preview serving?

The owner rejected a preview and asked, correctly, "which commit am I actually looking at?".
From Session 38 the preview answers that itself, from the bundle, not from a sentence in a report.

## What the build records

`.rendercheck/build-live.mjs` reads the repository at build time and writes `.rendercheck/out/build.json`:

```json
{
  "commit": "10d6a5b…",
  "commitShort": "10d6a5b",
  "workingTree": "dirty | clean",
  "stamp": "20261227003832",
  "tokens": "v8",
  "bundle": { "file": "live.js", "bytes": 3233452, "sha256": "17460cf1…" },
  "builtAt": "2026-12-27T00:38:32.000Z"
}
```

The same short commit and stamp appear in the page `<title>`, in `<meta name="build">`, in
`<meta name="commit">` (full sha), and in the small tag at the bottom right of the preview which
fades to a faint mark after six seconds. `workingTree` says `dirty` when the bundle was built from
uncommitted edits — that is stated, never hidden.

## The two stamps that caused the confusion

| Stamp | Commit | What it contained |
| --- | --- | --- |
| `20261227000714` | `1b025da` | colour study, tokens v7, photo-band hero; announced in the Session-37 report |
| `20261227001155` | `10d6a5b` | the same app bytes, plus the v7 browser frame and the first build tag — **harness only**, no screen changed |

Both were real builds of real commits; the second was a rebuild made while adding the build tag, so
the screenshot carried a stamp that appeared nowhere in the report. That gap is exactly why the
stamp is now derived from the commit and the bundle hash instead of being quoted by hand.

## How to verify a running preview

```sh
curl -s http://127.0.0.1:8080/build.json
sha256sum .rendercheck/out/live.js          # must equal build.bundle.sha256
curl -s http://127.0.0.1:8080/ | grep -o 'build [0-9]*'   # stamp in the page
```

The preview host serves with `cache-control: no-store`; every rebuild replaces `out/live.html`,
`out/live.js` and `out/build.json` together, and `/live.js?v=<stamp>` is busted by the stamp in the
page itself.

## Rule for reports

Never write a build stamp from memory. Quote `build.json`, or quote the tag the owner can see.
