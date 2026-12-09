import type { EntrySource, ShoppingEntry } from "@vesta/shared";
import { type Db, ObjectId } from "mongodb";
import { collections } from "../db.js";

// What goes on the list. A scan brings its pantryItemId; a typed item has none.
export type NewEntry = {
	ingredientId: string;
	name: string;
	pantryItemId?: string;
	source: EntrySource;
};

export async function addToList(
	db: Db,
	householdId: string,
	item: NewEntry,
	userId: string,
): Promise<{ result: "added" | "incremented"; entry: ShoppingEntry }> {
	const { shoppingLists } = collections(db);
	const { ingredientId } = item;

	// Same ingredient already on the list and unticked? Bump its quantity,
	// however each one got there (scanned or typed).
	const list = await shoppingLists.findOneAndUpdate(
		{
			householdId,
			status: "active",
			entries: { $elemMatch: { ingredientId, checked: false } },
		},
		{ $inc: { "entries.$.qty": 1 } },
		{ returnDocument: "after" },
	);
	const existing = list?.entries.find(
		(e) => e.ingredientId === ingredientId && !e.checked,
	);
	if (existing) {
		return { result: "incremented", entry: existing };
	}

	// Otherwise add a new entry
	const entry: ShoppingEntry = {
		id: new ObjectId().toHexString(),
		ingredientId,
		// Left out rather than undefined, which Mongo would save as null.
		...(item.pantryItemId && { pantryItemId: item.pantryItemId }),
		name: item.name,
		qty: 1,
		checked: false,
		source: item.source,
		addedBy: userId,
		addedAt: new Date().toISOString(),
	};
	await shoppingLists.updateOne(
		{ householdId, status: "active" },
		{ $push: { entries: entry }, $setOnInsert: { schemaVersion: 1 } },
		{ upsert: true },
	);
	return { result: "added", entry };
}
