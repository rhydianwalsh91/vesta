import type { PantryItem, PantryItemInput } from "@vesta/shared";
import { type Db, ObjectId } from "mongodb";
import { collections, type PantryItemDoc } from "../db.js";
import { findOrCreateIngredient } from "../ingredients.js";

// Saves a new pantry item, and its ingredient if that's new too. The caller
// links a tag to it, or gives the barcode it was scanned by.
export async function insertPantryItem(
	db: Db,
	householdId: string,
	input: PantryItemInput,
	barcode?: string,
): Promise<PantryItemDoc> {
	const ingredient = await findOrCreateIngredient(db, householdId, input.name);
	const item: PantryItemDoc = {
		_id: new ObjectId(),
		householdId,
		ingredientId: ingredient._id.toHexString(),
		name: input.name,
		...(input.locationId && { locationId: input.locationId }),
		...(barcode && { barcodes: [barcode] }),
		status: "in",
		schemaVersion: 1,
	};
	await collections(db).pantryItems.insertOne(item);
	return item;
}

// An item typed on the pantry page. No tag: its location's tag may be all it
// needs. Its sheet's "Add tag" reserves one (reserveTag).
export async function addPantryItem(
	db: Db,
	householdId: string,
	input: PantryItemInput,
): Promise<PantryItem> {
	const { _id, ...rest } = await insertPantryItem(db, householdId, input);
	return { id: _id.toHexString(), ...rest };
}
