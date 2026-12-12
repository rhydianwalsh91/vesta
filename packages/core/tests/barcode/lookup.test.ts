import { describe, expect, it } from "vitest";
import { lookupBarcode } from "../../src/barcode/lookup.js";

// Answers shaped like Open Food Facts' real ones (trimmed), so no network.
const answer = (status: number, body: unknown) => async () =>
	new Response(JSON.stringify(body), { status });

describe("lookupBarcode", () => {
	it("reads a food product", async () => {
		const heinz = answer(200, {
			product: {
				brands: "H J Heinz Foods UK Ltd",
				categories_tags: [
					"en:legumes",
					"fr:haricots",
					"en:baked-beans-in-tomato-sauce",
				],
				generic_name_en: "Baked beans in tomato sauce",
				image_front_small_url: "https://images.openfoodfacts.org/x.jpg",
				product_name: "Beanz in a rich tomato sauce",
				product_name_en: "",
			},
		});

		expect(await lookupBarcode("5000157024671", heinz)).toEqual({
			barcode: "5000157024671",
			name: "Beanz in a rich tomato sauce",
			genericName: "Baked beans in tomato sauce",
			brand: "H J Heinz Foods UK Ltd",
			categories: ["legumes", "baked beans in tomato sauce"],
			imageUrl: "https://images.openfoodfacts.org/x.jpg",
		});
	});

	it("reads a beauty product, first brand only", async () => {
		const colgate = answer(200, {
			product: {
				brands: "Colgate,Colgate-Palmolive",
				categories_tags: ["en:hygiene", "en:toothpastes"],
				product_name_en: "Little kids smiles",
			},
		});

		expect(await lookupBarcode("8718951265592", colgate)).toEqual({
			barcode: "8718951265592",
			name: "Little kids smiles",
			brand: "Colgate",
			categories: ["hygiene", "toothpastes"],
		});
	});

	it("is null when no database knows it, or knows only a photo", async () => {
		expect(await lookupBarcode("1", answer(404, { status: "failure" }))).toBe(
			null,
		);
		expect(
			await lookupBarcode(
				"2",
				answer(200, { product: { image_front_small_url: "x" } }),
			),
		).toBe(null);
	});

	it("throws when Open Food Facts is having trouble", async () => {
		await expect(lookupBarcode("1", answer(503, {}))).rejects.toThrow(/503/);
	});
});
