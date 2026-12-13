import type {
	Aisle,
	Ingredient,
	Location,
	PantryItem,
	ShoppingList,
	Tag,
} from "@vesta/shared";
import { type Binary, type Db, MongoClient, type ObjectId } from "mongodb";
import { migrateLocations } from "./pantry/locations.js";

// Override with MongoDb ids for documents.
export type IngredientDoc = Omit<Ingredient, "id"> & { _id: ObjectId };
export type LocationDoc = Omit<Location, "id"> & { _id: ObjectId };
export type PantryItemDoc = Omit<PantryItem, "id"> & { _id: ObjectId };
export type ShoppingListDoc = Omit<ShoppingList, "id"> & { _id: ObjectId };
export type TagDoc = Omit<Tag, "id"> & { _id: string };
// A household's settings, one doc each: _id is the householdId. A missing
// setting means the default.
export type SettingsDoc = { _id: string; aisles?: Aisle[] };

//TODO potentially move somewhere else?
export type EventDoc = {
	_id: ObjectId;
	householdId: string;
	type: "scanned";
	refs: { tagId: string; pantryItemId: string };
	at: string;
	by: string;
};

// A pantry item's photo, kept apart so listing the pantry never loads the bytes.
// _id is the pantry item's _id: one photo per item.
// ponytail: photos live in Mongo (and so in the backups). Move them to R2 (PLAN.md's
// file storage) if they outgrow a few hundred small JPEGs.
export type PhotoDoc = {
	_id: ObjectId;
	householdId: string;
	contentType: string;
	data: Binary;
	updatedAt: string;
};

export function collections(db: Db) {
	return {
		ingredients: db.collection<IngredientDoc>("ingredients"),
		locations: db.collection<LocationDoc>("locations"),
		pantryItems: db.collection<PantryItemDoc>("pantryItems"),
		shoppingLists: db.collection<ShoppingListDoc>("shoppingLists"),
		tags: db.collection<TagDoc>("tags"),
		events: db.collection<EventDoc>("events"),
		photos: db.collection<PhotoDoc>("photos"),
		settings: db.collection<SettingsDoc>("settings"),
	};
}
// Connection function for connecting to the mongo database.
export async function connect(uri: string) {
	const client = new MongoClient(uri);
	await client.connect();
	const db = client.db();
	await ensureIndexes(db);
	await migrateLocations(db);
	return { client, db };
}

// Function that creates/ensures the indexes within the Mongo Database exists (i.e. Ingredient, shopping lists etc.)
export async function ensureIndexes(db: Db) {
	const c = collections(db);
	// createIndexes, not createIndex: the driver deprecated createIndex(spec, options).
	await c.shoppingLists.createIndexes([{ key: { householdId: 1, status: 1 } }]);
	await c.ingredients.createIndexes([{ key: { householdId: 1, aliases: 1 } }]);
	await c.pantryItems.createIndexes([
		{ key: { householdId: 1, ingredientId: 1 } },
		{ key: { householdId: 1, locationId: 1 } },
		{ key: { householdId: 1, barcodes: 1 } },
	]);
	await c.tags.createIndexes([
		{ key: { householdId: 1, pantryItemId: 1 } },
		{ key: { householdId: 1, locationId: 1 } },
	]);
	// One "Cupboard 1" per household, whatever the case.
	await c.locations.createIndexes([
		{
			key: { householdId: 1, name: 1 },
			unique: true,
			collation: { locale: "en", strength: 2 },
		},
	]);
	await c.events.createIndexes([{ key: { householdId: 1, type: 1, at: 1 } }]);
}
