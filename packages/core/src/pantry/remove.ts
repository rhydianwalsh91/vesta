import { type Db, ObjectId } from "mongodb";
import { collections } from "../db.js";

// Deletes a pantry item and frees its tags, so scanning one asks "What's this?"
// again. Shopping entries and scan events keep their own copy of the name.
export async function removePantryItem(
	db: Db,
	householdId: string,
	itemId: string,
): Promise<boolean> {
	const c = collections(db);
	// Tags first: if we stop halfway, an item with no tags is harmless,
	// but a tag pointing at a deleted item would make scanning it fail.
	await c.tags.updateMany(
		{ householdId, pantryItemId: itemId },
		// A freed tag is unknown again, so it's no longer earmarked for anything.
		{ $set: { pantryItemId: null }, $unset: { earmarked: "" } },
	);
	const _id = new ObjectId(itemId);
	const r = await c.pantryItems.deleteOne({ _id, householdId });
	await c.photos.deleteOne({ _id, householdId });
	return r.deletedCount === 1;
}
