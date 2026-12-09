import { ObjectId } from "mongodb";
import { describe, expect, it } from "vitest";
import { collections } from "../src/db.js";
import {
	findOrCreateIngredient,
	setIngredientCategory,
} from "../src/ingredients.js";
import { useTestDb } from "./helpers.js";

const db = useTestDb();

describe("findOrCreateIngredient", () => {
	it("creates a new ingredient in the Other aisle", async () => {
		const milk = await findOrCreateIngredient(db(), "h1", "Milk");

		expect(milk).toMatchObject({ name: "Milk", category: "other" });
		expect(await collections(db()).ingredients.countDocuments()).toBe(1);
	});

	it("finds an existing ingredient by name or alias, ignoring case", async () => {
		const milk = await findOrCreateIngredient(db(), "h1", "Milk");
		await collections(db()).ingredients.updateOne(
			{ _id: milk._id },
			{ $set: { aliases: ["Semi-skimmed"] } },
		);

		const byName = await findOrCreateIngredient(db(), "h1", "milk");
		const byAlias = await findOrCreateIngredient(db(), "h1", "SEMI-SKIMMED");

		expect(byName._id).toEqual(milk._id);
		expect(byAlias._id).toEqual(milk._id);
		expect(await collections(db()).ingredients.countDocuments()).toBe(1);
	});

	it("doesn't reuse another household's ingredient", async () => {
		const theirs = await findOrCreateIngredient(db(), "h2", "Milk");
		const ours = await findOrCreateIngredient(db(), "h1", "Milk");

		expect(ours._id).not.toEqual(theirs._id);
	});
});

describe("setIngredientCategory", () => {
	it("sets the aisle, and setting the same one again still succeeds", async () => {
		const milk = await findOrCreateIngredient(db(), "h1", "Milk");
		const id = milk._id.toHexString();

		expect(await setIngredientCategory(db(), "h1", id, "dairy")).toBe(true);
		expect(await setIngredientCategory(db(), "h1", id, "dairy")).toBe(true);
		const saved = await collections(db()).ingredients.findOne({
			_id: milk._id,
		});
		expect(saved?.category).toBe("dairy");
	});

	it("returns false for an unknown id or another household", async () => {
		const milk = await findOrCreateIngredient(db(), "h1", "Milk");
		const unknown = new ObjectId().toHexString();

		expect(await setIngredientCategory(db(), "h1", unknown, "dairy")).toBe(
			false,
		);
		expect(
			await setIngredientCategory(db(), "h2", milk._id.toHexString(), "dairy"),
		).toBe(false);
		const saved = await collections(db()).ingredients.findOne({
			_id: milk._id,
		});
		expect(saved?.category).toBe("other");
	});
});
