import { ObjectId } from "mongodb";
import { describe, expect, it } from "vitest";
import { collections } from "../src/db.js";
import {
	findOrCreateIngredient,
	getAisles,
	setAisles,
	setIngredientCategory,
} from "../src/ingredients.js";
import { addManualEntry, getList } from "../src/shopping/list.js";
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

describe("aisles", () => {
	it("starts with the defaults, then keeps the household's own, with Other always there", async () => {
		expect((await getAisles(db(), "h1"))[0]).toEqual({
			id: "produce",
			name: "Fruit & veg",
		});

		const saved = await setAisles(db(), "h1", [
			{ id: "dairy", name: "Fridge" },
			{ name: "Garden centre", icon: "garden" },
		]);

		expect(saved).toEqual([
			{ id: "dairy", name: "Fridge" },
			{
				id: expect.stringMatching(/^[0-9a-f]{24}$/),
				name: "Garden centre",
				icon: "garden",
			},
			{ id: "other", name: "Other" },
		]);
		expect(await getAisles(db(), "h1")).toEqual(saved);
		expect((await getAisles(db(), "h2"))[0]?.id).toBe("produce");
	});

	it("sorts the list in the saved order, and a removed aisle's items go under Other", async () => {
		const milk = await addManualEntry(db(), "h1", "Milk", "u1");
		const bread = await addManualEntry(db(), "h1", "Bread", "u1");
		const seeds = await addManualEntry(db(), "h1", "Seeds", "u1");
		await setIngredientCategory(db(), "h1", milk.entry.ingredientId, "dairy");
		await setIngredientCategory(db(), "h1", bread.entry.ingredientId, "bakery");
		const [, garden] = await setAisles(db(), "h1", [
			{ id: "other", name: "Other" },
			{ name: "Garden" },
			{ id: "dairy", name: "Dairy" },
		]);
		await setIngredientCategory(
			db(),
			"h1",
			seeds.entry.ingredientId,
			garden?.id as string,
		);

		expect(
			(await getList(db(), "h1")).map((e) => [e.name, e.category]),
		).toEqual([
			["Bread", "other"], // bakery was removed
			["Seeds", garden?.id],
			["Milk", "dairy"],
		]);
	});
});
