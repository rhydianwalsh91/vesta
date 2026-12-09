import type { AssignTagInput, PantryItem } from "@vesta/shared";
import { type Db, ObjectId } from "mongodb";
import { collections, type PantryItemDoc } from "../db.js";
import { findOrCreateIngredient } from "../ingredients.js";

export class TagAlreadyAssignedError extends Error {
	constructor(tagId: string) {
		super(`Tag ${tagId} is already assigned`);
	}
}

export async function assignTag(
	db: Db,
	householdId: string,
	tagId: string,
	input: AssignTagInput,
): Promise<PantryItem> {
	const c = collections(db);
	const existingTag = await c.tags.findOne({ _id: tagId, householdId });
	if (existingTag?.pantryItemId) throw new TagAlreadyAssignedError(tagId);

	const ingredient = await findOrCreateIngredient(db, householdId, input.name);

	const item: PantryItemDoc = {
		_id: new ObjectId(),
		householdId,
		ingredientId: ingredient._id.toHexString(),
		name: input.name,
		...(input.location && { location: input.location }),
		status: "in",
		schemaVersion: 1,
	};
	await c.pantryItems.insertOne(item);

	await c.tags.updateOne(
		{ _id: tagId, householdId },
		{
			$set: { pantryItemId: item._id.toHexString() },
			$setOnInsert: { createdAt: new Date().toISOString(), schemaVersion: 1 },
		},
		{ upsert: true },
	);
	const { _id, ...rest } = item;
	return { id: _id.toHexString(), ...rest };
}
