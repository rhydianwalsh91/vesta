import { type Db, MongoServerError } from "mongodb";
import { collections } from "../db.js";

// No 0/o or 1/l, so an ID can be read off a sticker. 32 characters, so
// `byte % 32` picks each one equally often.
const ALPHABET = "abcdefghijkmnpqrstuvwxyz23456789";

// Creates an unassigned tag for a new sticker. Its first scan shows the
// register form, the same as any unknown tag.
export async function createTag(db: Db, householdId: string): Promise<string> {
	const { tags } = collections(db);
	// 32^6 ≈ 1 billion IDs: a clash is rare, five in a row means something's wrong.
	for (let attempt = 0; attempt < 5; attempt++) {
		// Web Crypto, not node:crypto: the web app's tsc follows AppType into core.
		const bytes = crypto.getRandomValues(new Uint8Array(6));
		const id = Array.from(bytes, (b) => ALPHABET[b % 32]).join("");
		try {
			await tags.insertOne({
				_id: id,
				householdId,
				pantryItemId: null,
				createdAt: new Date().toISOString(),
				schemaVersion: 1,
			});
			return id;
		} catch (err) {
			// The unique _id rejected an ID that's already taken: pick another.
			if (!(err instanceof MongoServerError && err.code === 11000)) throw err;
		}
	}
	throw new Error("Couldn't find an unused tag ID");
}
