import crypto from 'node:crypto';
import fs from 'node:fs';

const keyHex = process.env.CATER_CUBE_UX_REF_KEY ?? '';
if (!/^[0-9a-fA-F]{64}$/.test(keyHex)) {
  throw new Error('Set CATER_CUBE_UX_REF_KEY to the 64-hex-character one-time key from the owner.');
}
const input = process.argv[2];
if (!input) throw new Error('Usage: node unseal.mjs <encrypted-file> [output-zip]');
const output = process.argv[3] ?? '/tmp/catercube-ux-reference-pack.zip';
const data = fs.readFileSync(input);
const magic = Buffer.from('CCUXREF1');
if (data.length < magic.length + 12 + 16 || !data.subarray(0, magic.length).equals(magic)) {
  throw new Error('Unrecognized UX reference archive format.');
}
const offset = magic.length;
const iv = data.subarray(offset, offset + 12);
const tag = data.subarray(offset + 12, offset + 28);
const ciphertext = data.subarray(offset + 28);
const decipher = crypto.createDecipheriv('aes-256-gcm', Buffer.from(keyHex, 'hex'), iv);
decipher.setAuthTag(tag);
const plaintext = Buffer.concat([decipher.update(ciphertext), decipher.final()]);
fs.writeFileSync(output, plaintext, { mode: 0o600 });
console.log(`Authenticated reference archive written to ${output} (${plaintext.length} bytes).`);
