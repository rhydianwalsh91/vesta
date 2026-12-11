import type { PantryStatus } from "@vesta/shared";
import { type Db, ObjectId } from "mongodb";
import { collections } from "../db.js";

// How much is left: plenty ("in"), low or out. Returns false when the item
// isn't in this household.
export async function setPantryStatus(
	db: Db,
	householdId: string,
	itemId: string,
	status: PantryStatus,
): Promise<boolean> {
	const r = await collections(db).pantryItems.updateOne(
		{ _id: new ObjectId(itemId), householdId },
		{ $set: { status } },
	);
	return r.matchedCount === 1;
}
