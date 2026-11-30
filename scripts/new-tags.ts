// Prints new tag URLs to write onto NFC stickers with NFC Tools: `pnpm tags 10`.
// No database write: an unknown ID shows the register form on its first scan.
import assert from "node:assert";
import { randomBytes } from "node:crypto";

// No 0/o or 1/l. 32 characters, so `byte % 32` picks each one equally often.
const ALPHABET = "abcdefghijkmnpqrstuvwxyz23456789";
assert.equal(ALPHABET.length, 32);

const count = Number(process.argv[2] ?? 10);
assert(Number.isInteger(count) && count > 0, "usage: pnpm tags <count>");

// ponytail: only unique within this run. 32^6 ≈ 1 billion IDs, so a clash with an
// earlier batch is ~0.05% even at 1000 tags; check the tags collection if that grows.
const ids = new Set<string>();
while (ids.size < count) {
	ids.add(Array.from(randomBytes(6), (b) => ALPHABET[b % 32]).join(""));
}
for (const id of ids) console.log(`https://vesta.rwalsh.uk/t/${id}`);
