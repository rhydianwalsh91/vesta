import { type Db, MongoServerError, ObjectId } from "mongodb";
import { collections } from "../db.js";

// No 0/o or 1/l, so an ID can be read off a sticker. 32 characters, so
// `byte % 32` picks each one equally often.
const ALPHABET = "abcdefghijkmnpqrstuvwxyz23456789";

// Creates a tag for a new sticker. Unassigned, its first scan shows the
// register form, the same as any unknown tag. Given a pantry item, it's
// earmarked for it instead: its first scan just says the sticker is set up.
// Given a location, every scan lists what's kept there.
export async function createTag(
	db: Db,
	householdId: string,
	link?: { pantryItemId: string } | { locationId: string },
): Promise<string> {
	const pantryItemId =
		link && "pantryItemId" in link ? link.pantryItemId : null;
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
				pantryItemId,
				...(pantryItemId && { earmarked: true }),
				...(link && "locationId" in link && { locationId: link.locationId }),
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

// "Add tag" on an item's sheet: a tag earmarked for it, ready to write onto a
// sticker. Until that sticker's first scan, asking again gives the same one.
// Null when the item isn't in this household.
export async function reserveTag(
	db: Db,
	householdId: string,
	pantryItemId: string,
): Promise<string | null> {
	const { pantryItems, tags } = collections(db);
	const item = await pantryItems.findOne(
		{ _id: new ObjectId(pantryItemId), householdId },
		{ projection: { _id: 1 } },
	);
	if (!item) return null;
	const reserved = await tags.findOne({
		householdId,
		pantryItemId,
		earmarked: true,
	});
	return reserved?._id ?? createTag(db, householdId, { pantryItemId });
}
