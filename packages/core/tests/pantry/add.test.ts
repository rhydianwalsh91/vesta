import { describe, expect, it } from "vitest";
import { collections } from "../../src/db.js";
import { addPantryItem } from "../../src/pantry/add.js";
import { assignTag } from "../../src/pantry/assignTag.js";
import { getPantry } from "../../src/pantry/list.js";
import { addLocation } from "../../src/pantry/locations.js";
import { removePantryItem } from "../../src/pantry/remove.js";
import { scan } from "../../src/pantry/scan.js";
import { getList } from "../../src/shopping/list.js";
import { useTestDb } from "../helpers.js";

const db = useTestDb();

describe("addPantryItem", () => {
	it("saves the item with an earmarked tag that the pantry shows", async () => {
		const cupboard = await addLocation(db(), "h1", "Cupboard");
		const item = await addPantryItem(db(), "h1", {
			name: "Olive oil",
			locationId: cupboard.id,
		});

		expect(item).toMatchObject({ name: "Olive oil", locationId: cupboard.id });
		expect(item.earmarkedTagId).toMatch(/^[a-z0-9]{6}$/);
		expect(await getPantry(db(), "h1")).toMatchObject([
			{ ...item, locationName: "Cupboard" },
		]);
	});

	it("first scan sets the tag up without adding to the list; the next one adds", async () => {
		const { earmarkedTagId: tagId } = await addPantryItem(db(), "h1", {
			name: "Olive oil",
		});
		if (!tagId) throw new Error("no earmarked tag");

		expect(await scan(db(), "h1", tagId, "u1")).toMatchObject({
			result: "activated",
			item: { name: "Olive oil" },
		});
		expect(await getList(db(), "h1")).toEqual([]);
		expect(await collections(db()).events.countDocuments()).toBe(0);
		expect(await getPantry(db(), "h1")).toEqual([
			expect.not.objectContaining({ earmarkedTagId: expect.anything() }),
		]);

		expect(await scan(db(), "h1", tagId, "u1")).toMatchObject({
			result: "added",
			entry: { name: "Olive oil" },
		});
	});

	it("deleting the item frees its earmarked tag like any other", async () => {
		const item = await addPantryItem(db(), "h1", { name: "Olive oil" });
		const tagId = item.earmarkedTagId as string;

		await removePantryItem(db(), "h1", item.id);
		expect(await scan(db(), "h1", tagId, "u1")).toMatchObject({
			result: "unregistered",
		});

		// Registered from a scan, so it's on a sticker: the next scan adds.
		await assignTag(db(), "h1", tagId, { name: "Rice" });
		expect(await scan(db(), "h1", tagId, "u1")).toMatchObject({
			result: "added",
		});
	});
});
