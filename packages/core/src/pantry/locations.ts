import type { LocationEntry } from "@vesta/shared";
import { type Db, ObjectId } from "mongodb";
import { collections } from "../db.js";
import { createTag } from "./createTag.js";

// Every location, A to Z (any case), each with the tag for its sticker.
export async function getLocations(
	db: Db,
	householdId: string,
): Promise<LocationEntry[]> {
	const c = collections(db);
	const [locations, tags] = await Promise.all([
		c.locations
			.find({ householdId })
			.collation({ locale: "en", strength: 2 })
			.sort({ name: 1 })
			.toArray(),
		c.tags.find({ householdId, locationId: { $exists: true } }).toArray(),
	]);
	const tagFor = new Map(tags.map((t) => [t.locationId, t._id]));
	return locations.map(({ _id, ...rest }) => {
		const id = _id.toHexString();
		const tagId = tagFor.get(id);
		return { id, ...rest, ...(tagId && { tagId }) };
	});
}

// A new location comes with its tag, ready to write onto a sticker. A name
// that's already taken (any case) throws a duplicate key error (code 11000).
export async function addLocation(
	db: Db,
	householdId: string,
	name: string,
): Promise<LocationEntry> {
	const _id = new ObjectId();
	const location = { householdId, name, schemaVersion: 1 as const };
	await collections(db).locations.insertOne({ _id, ...location });
	const id = _id.toHexString();
	const tagId = await createTag(db, householdId, { locationId: id });
	return { id, ...location, tagId };
}

// Returns false when the location isn't in this household. A taken name throws, as above.
export async function renameLocation(
	db: Db,
	householdId: string,
	locationId: string,
	name: string,
): Promise<boolean> {
	const r = await collections(db).locations.updateOne(
		{ _id: new ObjectId(locationId), householdId },
		{ $set: { name } },
	);
	return r.matchedCount === 1;
}

// Its items are kept nowhere, and its tags ask "What's this?" on the next scan.
export async function removeLocation(
	db: Db,
	householdId: string,
	locationId: string,
): Promise<boolean> {
	const c = collections(db);
	// Location last: if we stop halfway, the location still exists to delete again.
	await c.pantryItems.updateMany(
		{ householdId, locationId },
		{ $unset: { locationId: "" } },
	);
	await c.tags.updateMany(
		{ householdId, locationId },
		{ $unset: { locationId: "" } },
	);
	const r = await c.locations.deleteOne({
		_id: new ObjectId(locationId),
		householdId,
	});
	return r.deletedCount === 1;
}

// Items saved before locations were a list kept their place as text. Each
// name becomes a location (with a tag), and the item points at it instead.
// Only touches items that still have text, so running it again does nothing.
// ponytail: runs on every start. Delete it once prod has started with it.
export async function migrateLocations(db: Db) {
	const c = collections(db);
	const old = db.collection<{
		_id: ObjectId;
		householdId: string;
		location: string;
	}>("pantryItems");
	for await (const item of old.find({ location: { $type: "string" } })) {
		const name = item.location.trim();
		const found = name
			? await c.locations.findOne(
					{ householdId: item.householdId, name },
					{ collation: { locale: "en", strength: 2 } },
				)
			: null;
		const locationId = !name
			? undefined
			: (found?._id.toHexString() ??
				(await addLocation(db, item.householdId, name)).id);
		await old.updateOne(
			{ _id: item._id },
			{
				$unset: { location: "" },
				...(locationId && { $set: { locationId } }),
			},
		);
	}
}
