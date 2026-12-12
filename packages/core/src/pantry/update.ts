import type { UpdatePantryItemInput } from "@vesta/shared";
import { type Db, ObjectId } from "mongodb";
import { collections } from "../db.js";

// Changes how much is left and/or where it's kept. An empty locationId is
// removed, the way an item added without one has none. Returns false when
// the item isn't in this household.
export async function updatePantryItem(
	db: Db,
	householdId: string,
	itemId: string,
	{ status, locationId }: UpdatePantryItemInput,
): Promise<boolean> {
	const r = await collections(db).pantryItems.updateOne(
		{ _id: new ObjectId(itemId), householdId },
		{
			// Mongo 5+ accepts an empty $set, so a location-only clear is fine.
			$set: { ...(status && { status }), ...(locationId && { locationId }) },
			...(locationId === "" && { $unset: { locationId: "" as const } }),
		},
	);
	return r.matchedCount === 1;
}
