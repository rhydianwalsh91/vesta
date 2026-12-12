import type { Product } from "@vesta/shared";
import { describe, expect, it } from "vitest";
import { addPantryItem } from "../../src/pantry/add.js";
import {
	linkBarcode,
	scanBarcode,
	suggestItem,
} from "../../src/pantry/barcode.js";
import { getPantry } from "../../src/pantry/list.js";
import { useTestDb } from "../helpers.js";

const db = useTestDb();

const beans: Product = {
	barcode: "5000157024671",
	name: "Beanz in a rich tomato sauce",
	genericName: "Baked beans in tomato sauce",
	categories: ["legumes", "baked beans in tomato sauce"],
};
const knows = (product: Product | null) => async () => product;

describe("suggestItem", () => {
	const items = (...names: string[]) => names.map((name) => ({ name }));

	it("picks the longest of your item names found in the product", () => {
		expect(suggestItem(beans, items("Beans", "Baked beans", "Rice"))).toEqual({
			name: "Baked beans",
		});
	});

	it("finds a name in a category, plural or not", () => {
		const paste = {
			barcode: "1",
			name: "Little kids smiles",
			categories: ["toothpastes"],
		};
		expect(suggestItem(paste, items("Toothpaste"))).toEqual({
			name: "Toothpaste",
		});
	});

	it("only matches from the start of a word", () => {
		expect(suggestItem(beans, items("Sauce pan", "Gume"))).toBeUndefined();
	});
});

describe("scanBarcode", () => {
	it("first time: looks it up and suggests your matching item", async () => {
		const item = await addPantryItem(db(), "h1", { name: "Baked beans" });

		expect(await scanBarcode(db(), "h1", beans.barcode, knows(beans))).toEqual({
			result: "unknown",
			barcode: beans.barcode,
			product: beans,
			suggestedItemId: item.id,
			suggestedName: "Baked beans in tomato sauce",
		});
	});

	it("no product, or a failed lookup: you name it from scratch", async () => {
		const failing = async () => {
			throw new Error("offline");
		};
		for (const lookup of [knows(null), failing])
			expect(await scanBarcode(db(), "h1", "123456789", lookup)).toEqual({
				result: "unknown",
				barcode: "123456789",
				product: null,
				suggestedName: "",
			});
	});

	it("once linked, it's that item, without a lookup", async () => {
		const item = await addPantryItem(db(), "h1", { name: "Baked beans" });
		await linkBarcode(db(), "h1", beans.barcode, { itemId: item.id });
		const never = async () => {
			throw new Error("looked up");
		};

		expect(await scanBarcode(db(), "h1", beans.barcode, never)).toMatchObject({
			result: "known",
			item: { id: item.id, barcodes: [beans.barcode] },
		});
		expect(
			(await scanBarcode(db(), "h2", beans.barcode, knows(null))).result,
		).toBe("unknown");
	});
});

describe("linkBarcode", () => {
	it("makes a new item with the barcode", async () => {
		const item = await linkBarcode(db(), "h1", beans.barcode, {
			name: "Baked beans",
		});

		expect(item).toMatchObject({
			name: "Baked beans",
			barcodes: [beans.barcode],
		});
		expect(await getPantry(db(), "h1")).toHaveLength(1);
	});

	it("adds to an item's barcodes, moving one off another item", async () => {
		const wrong = await addPantryItem(db(), "h1", { name: "Spaghetti hoops" });
		const right = await addPantryItem(db(), "h1", { name: "Baked beans" });
		await linkBarcode(db(), "h1", "11111111", { itemId: right.id });
		await linkBarcode(db(), "h1", beans.barcode, { itemId: wrong.id });

		await linkBarcode(db(), "h1", beans.barcode, { itemId: right.id });

		expect(await getPantry(db(), "h1")).toMatchObject([
			{ name: "Baked beans", barcodes: ["11111111", beans.barcode] },
			{ name: "Spaghetti hoops", barcodes: [] },
		]);
	});

	it("is null for an item that isn't yours, and changes nothing", async () => {
		const theirs = await addPantryItem(db(), "h2", { name: "Baked beans" });
		const mine = await linkBarcode(db(), "h1", beans.barcode, {
			name: "Beans",
		});

		expect(
			await linkBarcode(db(), "h1", beans.barcode, { itemId: theirs.id }),
		).toBeNull();
		expect(await getPantry(db(), "h1")).toMatchObject([
			{ id: mine?.id, barcodes: [beans.barcode] },
		]);
	});
});
