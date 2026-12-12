import type { PantryItem, PantryItemInput } from "@vesta/shared";
import type { Db } from "mongodb";
import { collections } from "../db.js";
import { insertPantryItem } from "./add.js";

export class TagAlreadyAssignedError extends Error {
	constructor(tagId: string) {
		super(`Tag ${tagId} is already assigned`);
	}
}

export async function assignTag(
	db: Db,
	householdId: string,
	tagId: string,
	input: PantryItemInput,
): Promise<PantryItem> {
	const c = collections(db);
	const existingTag = await c.tags.findOne({ _id: tagId, householdId });
	if (existingTag?.pantryItemId || existingTag?.locationId)
		throw new TagAlreadyAssignedError(tagId);

	const item = await insertPantryItem(db, householdId, input);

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
