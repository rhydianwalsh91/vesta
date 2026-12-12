import type { UpdatePantryItemInput } from "@vesta/shared";
import { type Db, ObjectId } from "mongodb";
import { collections } from "../db.js";
import { addToList } from "../shopping/addToList.js";

// Changes how much is left and/or where it's kept. An empty locationId is
// removed, the way an item added without one has none. Low or out puts it on
// the shopping list, once: already there (unticked), nothing changes, so
// going from low to out doesn't make it 2. Returns false when the item isn't
// in this household.
export async function updatePantryItem(
	db: Db,
	householdId: string,
	itemId: string,
	{ status, locationId }: UpdatePantryItemInput,
	userId: string,
): Promise<boolean> {
	const c = collections(db);
	const item = await c.pantryItems.findOneAndUpdate(
		{ _id: new ObjectId(itemId), householdId },
		{
			// Mongo 5+ accepts an empty $set, so a location-only clear is fine.
			$set: { ...(status && { status }), ...(locationId && { locationId }) },
			...(locationId === "" && { $unset: { locationId: "" as const } }),
		},
	);
	if (!item) return false;

	if (status === "low" || status === "out") {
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
