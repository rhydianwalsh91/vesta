import type { PantryEntry } from "@vesta/shared";
import type { Db } from "mongodb";
import { collections } from "../db.js";

// Everything in the pantry, A to Z. Items still waiting for a sticker carry
// their earmarked tag's id, so the page can show the URL to write.
export async function getPantry(
	db: Db,
	householdId: string,
): Promise<PantryEntry[]> {
	const c = collections(db);
	const [items, earmarked] = await Promise.all([
		c.pantryItems.find({ householdId }).sort({ name: 1 }).toArray(),
		c.tags.find({ householdId, earmarked: true }).toArray(),
	]);
	const tagFor = new Map(earmarked.map((t) => [t.pantryItemId, t._id]));

	return items.map(({ _id, ...rest }) => {
		const id = _id.toHexString();
		const earmarkedTagId = tagFor.get(id);
		return { id, ...rest, ...(earmarkedTagId && { earmarkedTagId }) };
	});
}
