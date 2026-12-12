import type { ScanResult } from "@vesta/shared";
import { type Db, ObjectId } from "mongodb";
import { collections, type PantryItemDoc } from "../db.js";
import { addToList } from "../shopping/addToList.js";

type Shopped = Extract<ScanResult, { result: "added" | "incremented" }>;

export async function scan(
	db: Db,
	householdId: string,
	tagId: string,
	userId: string,
): Promise<ScanResult> {
	const c = collections(db);
	const tag = await c.tags.findOne({ _id: tagId, householdId });

	// A location's tag lists what's kept there. You pick what's run out.
	if (tag?.locationId) {
		const location = await c.locations.findOne({
			_id: new ObjectId(tag.locationId),
			householdId,
		});
		if (!location) throw new Error(`Tag ${tagId} points at a missing location`);
		const { _id, ...rest } = location;
		const items = await c.pantryItems
			.find({ householdId, locationId: tag.locationId })
			.sort({ name: 1 })
			.toArray();
		return {
			result: "location",
			tagId,
			location: { id: _id.toHexString(), ...rest },
			items: items.map(({ _id, ...rest }) => ({
				id: _id.toHexString(),
				...rest,
			})),
		};
	}

	// If no tag found, return unregistered
	if (!tag?.pantryItemId) return { result: "unregistered", tagId };

	const item = await c.pantryItems.findOne({
		_id: new ObjectId(tag.pantryItemId),
		householdId,
	});
	if (!item) throw new Error(`Tag ${tagId} points at a missing pantry item`);

	// You've just stuck it on: that's not running out, so nothing is added.
	if (tag.earmarked) {
		await c.tags.updateOne(
			{ _id: tagId, householdId },
			{ $unset: { earmarked: "" } },
		);
		const { _id, ...rest } = item;
		return { result: "activated", item: { id: _id.toHexString(), ...rest } };
	}

	return shopItem(db, householdId, item, tagId, userId);
}

// An item picked from a location tag's list: the same as scanning its own tag.
// Null when the tag isn't that location's, or the item isn't kept there.
export async function scanLocationItem(
	db: Db,
	householdId: string,
	tagId: string,
	itemId: string,
	userId: string,
): Promise<Shopped | null> {
	const c = collections(db);
	const tag = await c.tags.findOne({ _id: tagId, householdId });
	if (!tag?.locationId) return null;
	const item = await c.pantryItems.findOne({
		_id: new ObjectId(itemId),
		householdId,
		locationId: tag.locationId,
	});
	return item && shopItem(db, householdId, item, tagId, userId);
}

// "Add to shopping list" on an item's sheet (where a known barcode opens).
// Typed in, not scanned, so there's no "scanned" event. Null if it isn't yours.
export async function shopPantryItem(
	db: Db,
	householdId: string,
	itemId: string,
	userId: string,
): Promise<Shopped | null> {
	const item = await collections(db).pantryItems.findOne({
		_id: new ObjectId(itemId),
		householdId,
	});
	if (!item) return null;
	return addToList(
		db,
		householdId,
		{
			ingredientId: item.ingredientId,
			name: item.name,
			pantryItemId: item._id.toHexString(),
			source: { kind: "manual" },
		},
		userId,
	);
}

// Onto the shopping list (or one more of it), and a "scanned" event.
async function shopItem(
	db: Db,
	householdId: string,
	item: PantryItemDoc,
	tagId: string,
	userId: string,
): Promise<Shopped> {
	const pantryItemId = item._id.toHexString();
	const { result, entry } = await addToList(
		db,
		householdId,
		{
			ingredientId: item.ingredientId,
			name: item.name,
			pantryItemId,
			source: { kind: "scan" },
		},
		userId,
	);
	await collections(db).events.insertOne({
		_id: new ObjectId(),
		householdId,
		type: "scanned",
		refs: { tagId, pantryItemId },
		at: new Date().toISOString(),
		by: userId,
	});
	return { result, entry };
}
