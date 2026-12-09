import type { Category } from "@vesta/shared";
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
		category: "other",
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
	category: Category,
): Promise<boolean> {
	const r = await collections(db).ingredients.updateOne(
		{ _id: new ObjectId(ingredientId), householdId },
		{ $set: { category } },
	);
	// matched, not modified: setting the aisle it already has is still a success.
	return r.matchedCount === 1;
}
