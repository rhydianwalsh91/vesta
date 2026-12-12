import type { PantryItem, PantryItemInput } from "@vesta/shared";
import { type Db, ObjectId } from "mongodb";
import { collections, type PantryItemDoc } from "../db.js";
import { findOrCreateIngredient } from "../ingredients.js";
import { createTag } from "./createTag.js";

// Saves a new pantry item, and its ingredient if that's new too. The caller
// links a tag to it.
export async function insertPantryItem(
	db: Db,
	householdId: string,
	input: PantryItemInput,
): Promise<PantryItemDoc> {
	const ingredient = await findOrCreateIngredient(db, householdId, input.name);
	const item: PantryItemDoc = {
		_id: new ObjectId(),
		householdId,
		ingredientId: ingredient._id.toHexString(),
		name: input.name,
		...(input.locationId && { locationId: input.locationId }),
		status: "in",
		schemaVersion: 1,
	};
	await collections(db).pantryItems.insertOne(item);
	return item;
}

// An item typed on the pantry page. It gets an earmarked tag: an ID that's
// ready to write onto a sticker whenever you get round to it.
export async function addPantryItem(
	db: Db,
	householdId: string,
	input: PantryItemInput,
): Promise<PantryItem & { earmarkedTagId: string }> {
	const { _id, ...rest } = await insertPantryItem(db, householdId, input);
	const id = _id.toHexString();
	const earmarkedTagId = await createTag(db, householdId, {
		pantryItemId: id,
	});
	return { id, ...rest, earmarkedTagId };
}
