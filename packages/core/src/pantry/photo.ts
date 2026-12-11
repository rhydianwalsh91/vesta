import { Binary, type Db, ObjectId } from "mongodb";
import { collections } from "../db.js";

// Sets or replaces an item's photo. Returns false when the item isn't in
// this household, so nothing is saved for it.
export async function setPantryPhoto(
	db: Db,
	householdId: string,
	itemId: string,
	photo: { contentType: string; data: Uint8Array },
): Promise<boolean> {
	const c = collections(db);
	const _id = new ObjectId(itemId);
	if (!(await c.pantryItems.countDocuments({ _id, householdId }, { limit: 1 })))
		return false;
	await c.photos.replaceOne(
		{ _id, householdId },
		{
			householdId,
			contentType: photo.contentType,
			data: new Binary(photo.data),
			updatedAt: new Date().toISOString(),
		},
		{ upsert: true },
	);
	return true;
}

export async function getPantryPhoto(
	db: Db,
	householdId: string,
	itemId: string,
) {
	const photo = await collections(db).photos.findOne({
		_id: new ObjectId(itemId),
		householdId,
	});
	if (!photo) return null;
	// Copied into a plain Uint8Array, the kind a response body takes.
	return {
		contentType: photo.contentType,
		data: new Uint8Array(photo.data.buffer),
	};
}
