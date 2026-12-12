import type { PantryEntry } from "@vesta/shared";
import type { Db } from "mongodb";
import { collections } from "../db.js";

// Everything in the pantry, A to Z. Each item carries its location's name,
// its ingredient's aisle (for its icon), when it was added, when its photo
// was set, and, if it's still waiting for a sticker, its earmarked tag's id
// so the page can show the URL.
export async function getPantry(
	db: Db,
	householdId: string,
): Promise<PantryEntry[]> {
	const c = collections(db);
	const [items, earmarked, ingredients, photos, locations] = await Promise.all([
		c.pantryItems.find({ householdId }).sort({ name: 1 }).toArray(),
		c.tags.find({ householdId, earmarked: true }).toArray(),
		c.ingredients
			.find({ householdId }, { projection: { category: 1 } })
			.toArray(),
		c.photos.find({ householdId }, { projection: { updatedAt: 1 } }).toArray(),
		c.locations.find({ householdId }, { projection: { name: 1 } }).toArray(),
	]);
	const tagFor = new Map(earmarked.map((t) => [t.pantryItemId, t._id]));
	const aisleOf = new Map(
		ingredients.map((i) => [i._id.toHexString(), i.category]),
	);
	const photoAt = new Map(
		photos.map((p) => [p._id.toHexString(), p.updatedAt]),
	);
	const placeName = new Map(
		locations.map((l) => [l._id.toHexString(), l.name]),
	);

	return items.map(({ _id, ...rest }) => {
		const id = _id.toHexString();
		const earmarkedTagId = tagFor.get(id);
		const photo = photoAt.get(id);
		const locationName = rest.locationId && placeName.get(rest.locationId);
		return {
			id,
			...rest,
			category: aisleOf.get(rest.ingredientId) ?? "other",
			// An ObjectId starts with the time it was made, so every item,
			// old ones too, already knows when it was added.
			addedAt: _id.getTimestamp().toISOString(),
			...(earmarkedTagId && { earmarkedTagId }),
			...(locationName && { locationName }),
			...(photo && { photoAt: photo }),
		};
	});
}
