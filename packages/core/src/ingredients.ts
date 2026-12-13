import {
	type Aisle,
	type AislesInput,
	DEFAULT_AISLES,
	OTHER_AISLE,
} from "@vesta/shared";
import { type Db, ObjectId } from "mongodb";
import { collections, type IngredientDoc } from "./db.js";

// "milk" finds "Milk": strength 2 compares letters and accents, not case.
// ponytail: a collated query can't use the { householdId, aliases } index.
// Fine for a household's few hundred ingredients; add a collated index if it grows.
const ignoreCase = { locale: "en", strength: 2 };

// Reuses an ingredient that matches by name or alias, otherwise creates one.
export async function findOrCreateIngredient(
	db: Db,
	householdId: string,
	name: string,
): Promise<IngredientDoc> {
	const { ingredients } = collections(db);
	const existing = await ingredients.findOne(
		{ householdId, $or: [{ name }, { aliases: name }] },
		{ collation: ignoreCase },
	);
	if (existing) return existing;

	const ingredient: IngredientDoc = {
		_id: new ObjectId(),
		householdId,
		name,
		aliases: [],
		category: OTHER_AISLE,
		baseUnit: "unit",
		schemaVersion: 1,
	};
	await ingredients.insertOne(ingredient);
	return ingredient;
}

// Returns false when the ingredient isn't in this household.
export async function setIngredientCategory(
	db: Db,
	householdId: string,
	ingredientId: string,
	category: string,
): Promise<boolean> {
	const r = await collections(db).ingredients.updateOne(
		{ _id: new ObjectId(ingredientId), householdId },
		{ $set: { category } },
	);
	// matched, not modified: setting the aisle it already has is still a success.
	return r.matchedCount === 1;
}

// The household's aisles in shop order, or the defaults until it saves its own.
export async function getAisles(db: Db, householdId: string): Promise<Aisle[]> {
	const doc = await collections(db).settings.findOne({ _id: householdId });
	return doc?.aisles ?? DEFAULT_AISLES;
}

// Saves every aisle, in shop order; a new one (no id) gets one. Other always
// stays, last if it was left out. Ingredients in a removed aisle keep its id
// and show under Other (getList, getPantry), so there's nothing to move.
export async function setAisles(
	db: Db,
	householdId: string,
	input: AislesInput,
): Promise<Aisle[]> {
	const aisles: Aisle[] = input.map(({ id, name, icon }) => ({
		id: id ?? new ObjectId().toHexString(),
		name,
		...(icon && { icon }),
	}));
	if (!aisles.some((a) => a.id === OTHER_AISLE))
		aisles.push({ id: OTHER_AISLE, name: "Other" });
	await collections(db).settings.updateOne(
		{ _id: householdId },
		{ $set: { aisles } },
		{ upsert: true },
	);
	return aisles;
}
