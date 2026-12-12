import { describe, expect, it } from "vitest";
import { setIngredientCategory } from "../../src/ingredients.js";
import { assignTag } from "../../src/pantry/assignTag.js";
import { getPantry } from "../../src/pantry/list.js";
import { addLocation } from "../../src/pantry/locations.js";
import { setPantryPhoto } from "../../src/pantry/photo.js";
import { useTestDb } from "../helpers.js";

const db = useTestDb();

describe("getPantry", () => {
	it("returns this household's items sorted by name, with id not _id", async () => {
		const cupboard = await addLocation(db(), "h1", "Cupboard");
		await assignTag(db(), "h1", "abc234", { name: "Rice" });
		await assignTag(db(), "h1", "def567", {
			name: "Olive oil",
			locationId: cupboard.id,
		});
		await assignTag(db(), "h2", "ghi789", { name: "Pasta" });

		const items = await getPantry(db(), "h1");

		expect(items).toMatchObject([
			{ name: "Olive oil", locationName: "Cupboard" },
			{ name: "Rice" },
		]);
		expect(items[0]).toHaveProperty("id");
		expect(items[0]).not.toHaveProperty("_id");
	});

	it("adds each item's aisle, when it was added, and when its photo was set", async () => {
		const before = Date.now() - 1000; // ObjectId times are whole seconds
		const milk = await assignTag(db(), "h1", "abc234", { name: "Milk" });
		await assignTag(db(), "h1", "def567", { name: "Rice" });
		await setIngredientCategory(db(), "h1", milk.ingredientId, "dairy");
		await setPantryPhoto(db(), "h1", milk.id, {
			contentType: "image/jpeg",
			data: new Uint8Array([1, 2, 3]),
		});

		const items = await getPantry(db(), "h1");

		expect(items).toMatchObject([
			{ name: "Milk", category: "dairy", photoAt: expect.any(String) },
			{ name: "Rice", category: "other" },
		]);
		expect(items[1]).not.toHaveProperty("photoAt");
		const addedAt = Date.parse(items[0]?.addedAt ?? "");
		expect(addedAt).toBeGreaterThanOrEqual(before);
		expect(addedAt).toBeLessThanOrEqual(Date.now());
	});
});
