import type { ShoppingEntry, UpdateEntryInput } from "@vesta/shared";
import type { Db } from "mongodb";
import { collections } from "../db.js";
import { findOrCreateIngredient } from "../ingredients.js";
import { addToList } from "./addToList.js";

export async function getList(db: Db, householdId: string) {
	const list = await collections(db).shoppingLists.findOne({
		householdId,
		status: "active",
	});
	return list?.entries ?? [];
}

// Returns the updated entry, or null if it doesn't exist.
export async function updateEntry(
	db: Db,
	householdId: string,
	entryId: string,
	input: UpdateEntryInput,
): Promise<ShoppingEntry | null> {
	const set: Record<string, unknown> = {};
	if (input.checked !== undefined) set["entries.$[e].checked"] = input.checked;
	if (input.qty !== undefined) set["entries.$[e].qty"] = input.qty;

	const list = await collections(db).shoppingLists.findOneAndUpdate(
		{ householdId, status: "active", "entries.id": entryId },
		{ $set: set },
		{ arrayFilters: [{ "e.id": entryId }], returnDocument: "after" },
	);
	return list?.entries.find((e) => e.id === entryId) ?? null;
}

// Typing an item onto the list. It's saved under the ingredient's own name,
// so "milk" typed today and "Milk" from last week show the same.
export async function addManualEntry(
	db: Db,
	householdId: string,
	name: string,
	userId: string,
) {
	const ingredient = await findOrCreateIngredient(db, householdId, name);
	return addToList(
		db,
		householdId,
		{
			ingredientId: ingredient._id.toHexString(),
			name: ingredient.name,
			source: { kind: "manual" },
		},
		userId,
	);
}

// Done shopping: drop everything that's ticked.
export async function clearChecked(db: Db, householdId: string) {
	await collections(db).shoppingLists.updateOne(
		{ householdId, status: "active" },
		{ $pull: { entries: { checked: true } } },
	);
}

export async function removeEntry(
	db: Db,
	householdId: string,
	entryId: string,
): Promise<boolean> {
	const r = await collections(db).shoppingLists.updateOne(
		{ householdId, status: "active", "entries.id": entryId },
		{ $pull: { entries: { id: entryId } } },
	);
	return r.modifiedCount === 1;
}
