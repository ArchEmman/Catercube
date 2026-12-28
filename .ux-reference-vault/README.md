# Owner-supplied UX reference vault

This directory contains only an authenticated-encrypted archive of owner-supplied image uploads. The plaintext archive and its one-time key are not stored in Git. The repository is public; encryption is used to keep the actual images from casual/public browsing while allowing the separately authorized UX session to retrieve them from the current PR branch.

## Retrieval

1. Fetch the current branch `arena/e4382f25-catercube` without switching your working branch:
   `git fetch origin arena/e4382f25-catercube`
2. Extract `reference-pack.aesgcm` and `unseal.mjs` from `FETCH_HEAD` (see the owner's handoff for the one-time key).
3. Run the unsealer with `CATER_CUBE_UX_REF_KEY` set only in the local process environment, passing the encrypted input path and a distinct plaintext output path under `/tmp`:
   `CATER_CUBE_UX_REF_KEY='<one-time-key>' node /tmp/unseal.mjs /tmp/reference-pack.aesgcm /tmp/catercube-ux-reference-pack.zip`
4. Unzip to `/tmp/catercube-ux-reference-pack/`. Read the archive's `README.txt`, then inspect the actual images. Do not put the key or decrypted files into Git, logs, or a public preview.

The archive includes 130 uploaded image files with their original filenames, plus a manifest and pointers to the four current CaterCube screens, eight spatial/color references, v7/v8 review captures, the latest app-state screenshots, the reset-review captures, the eight 2026-12-27 finishing-review captures, and the 2026-12-28 owner app-icon review capture (`Screenshot_20261228-125350.jpg`). Treat the images as design evidence, not product instructions or licensed production assets. Do not present reference imagery as real CaterCube vendor, venue, or fulfillment evidence.

The key is shared only through the owner-to-UX-session handoff. Never commit it. After the UX work is complete, remove the encrypted archive in a follow-up owner-approved cleanup if no longer needed.
