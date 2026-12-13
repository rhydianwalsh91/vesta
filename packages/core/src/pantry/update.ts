import type { UpdatePantryItemInput } from "@vesta/shared";
import { type Db, ObjectId } from "mongodb";
import { collections } from "../db.js";
import { addToList } from "../shopping/addToList.js";

// Changes how much is left, how often it's used, and/or where it's kept. An
// empty locationId is removed, the way an item added without one has none.
// Out puts it on the shopping list, and so does low if it's used regularly
// (an item without the flag is). Once: already there (unticked), nothing
// changes, so going from low to out doesn't make it 2. Returns false when the
// item isn't in this household.
export async function updatePantryItem(
	db: Db,
	householdId: string,
	itemId: string,
	{ status, regular, locationId }: UpdatePantryItemInput,
	userId: string,
): Promise<boolean> {
	const c = collections(db);
	// The item as it was: the change only sets what was sent.
	const item = await c.pantryItems.findOneAndUpdate(
		{ _id: new ObjectId(itemId), householdId },
		{
			// Mongo 5+ accepts an empty $set, so a location-only clear is fine.
			$set: {
				...(status && { status }),
				...(regular !== undefined && { regular }),
				...(locationId && { locationId }),
			},
			...(locationId === "" && { $unset: { locationId: "" as const } }),
		},
	);
	if (!item) return false;

	// Only when how much is left, or how often it's used, was just set: moving
	// a low item somewhere else doesn't add it again.
	const left = status ?? item.status;
	const isRegular = regular ?? item.regular !== false;
	const changed = status !== undefined || regular !== undefined;
	if (changed && (left === "out" || (left === "low" && isRegular))) {
		const { ingredientId } = item;
		const listed = await c.shoppingLists.findOne({
			householdId,
			status: "active",
			entries: { $elemMatch: { ingredientId, checked: false } },
		});
		if (!listed)
			await addToList(
				db,
				householdId,
				{
					ingredientId,
					name: item.name,
					pantryItemId: itemId,
					source: { kind: "manual" },
				},
				userId,
			);
	}
	return true;
}

// Bought more: every pantry item of these ingredients has plenty again.
export async function restockIngredients(
	db: Db,
	householdId: string,
	ingredientIds: string[],
) {
	await collections(db).pantryItems.updateMany(
		{ householdId, ingredientId: { $in: ingredientIds } },
		{ $set: { status: "in" } },
	);
}
