import type { PantryItem } from "@vesta/shared";
import type { Db } from "mongodb";
import { collections } from "../db.js";

export async function getPantry(
	db: Db,
	householdId: string,
): Promise<PantryItem[]> {
	const items = await collections(db)
		.pantryItems.find({ householdId })
		.sort({ name: 1 })
		.toArray();
	return items.map(({ _id, ...rest }) => ({ id: _id.toHexString(), ...rest }));
}
