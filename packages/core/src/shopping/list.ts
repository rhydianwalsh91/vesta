import {
	type ListEntry,
	OTHER_AISLE,
	type ShoppingEntry,
	type UpdateEntryInput,
} from "@vesta/shared";
import { type Db, ObjectId } from "mongodb";
import { collections } from "../db.js";
import { findOrCreateIngredient, getAisles } from "../ingredients.js";
import { restockIngredients } from "../pantry/update.js";
import { addToList } from "./addToList.js";

// The list in aisle order, each entry with its aisle attached.
export async function getList(
	db: Db,
	householdId: string,
): Promise<ListEntry[]> {
	const c = collections(db);
	const list = await c.shoppingLists.findOne({ householdId, status: "active" });
	const entries = list?.entries ?? [];

	// One query for every entry's ingredient, then a Map to look each aisle up.
	// An aisle that's since been removed is left out of the Map: that's Other.
	const [ingredients, aisles] = await Promise.all([
		c.ingredients
			.find({
				householdId,
				_id: { $in: entries.map((e) => new ObjectId(e.ingredientId)) },
			})
			.toArray(),
		getAisles(db, householdId),
	]);
	const order = aisles.map((a) => a.id);
	const aisleOf = new Map(
		ingredients
			.filter((i) => order.includes(i.category))
			.map((i) => [i._id.toHexString(), i.category]),
	);

	// sort() is stable, so items in the same aisle stay in the order they were added.
	return entries
		.map((e) => ({
			...e,
			category: aisleOf.get(e.ingredientId) ?? OTHER_AISLE,
		}))
		.sort((a, b) => order.indexOf(a.category) - order.indexOf(b.category));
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

// Swiped "Restocked": off the list, and the pantry has plenty of it again
// (every item of that ingredient, typed or scanned). False if it's not on the list.
export async function restockEntry(
	db: Db,
	householdId: string,
	entryId: string,
): Promise<boolean> {
	const list = await collections(db).shoppingLists.findOneAndUpdate(
		{ householdId, status: "active", "entries.id": entryId },
		{ $pull: { entries: { id: entryId } } },
	);
	const entry = list?.entries.find((e) => e.id === entryId);
	if (!entry) return false;
	await restockIngredients(db, householdId, [entry.ingredientId]);
	return true;
}

// Back from the shop: everything ticked comes off the list, and the pantry has
// plenty of it again. The pull and the read are one step, so an item ticked
// meanwhile is either cleared and restocked, or left alone.
export async function restockChecked(db: Db, householdId: string) {
	const list = await collections(db).shoppingLists.findOneAndUpdate(
		{ householdId, status: "active" },
		{ $pull: { entries: { checked: true } } },
	);
	const bought = list?.entries.filter((e) => e.checked) ?? [];
	await restockIngredients(
		db,
		householdId,
		bought.map((e) => e.ingredientId),
	);
}
