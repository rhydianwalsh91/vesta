import { describe, expect, it } from "vitest";
import { collections } from "../../src/db.js";
import { addPantryItem } from "../../src/pantry/add.js";
import { assignTag } from "../../src/pantry/assignTag.js";
import { reserveTag } from "../../src/pantry/createTag.js";
import { getPantry } from "../../src/pantry/list.js";
import { addLocation } from "../../src/pantry/locations.js";
import { removePantryItem } from "../../src/pantry/remove.js";
import { scan } from "../../src/pantry/scan.js";
import { getList } from "../../src/shopping/list.js";
import { useTestDb } from "../helpers.js";

const db = useTestDb();

describe("addPantryItem", () => {
	it("saves the item without a tag", async () => {
		const cupboard = await addLocation(db(), "h1", "Cupboard");
		const item = await addPantryItem(db(), "h1", {
			name: "Olive oil",
			locationId: cupboard.id,
		});

		expect(item).toMatchObject({ name: "Olive oil", locationId: cupboard.id });
		const [entry] = await getPantry(db(), "h1");
		expect(entry).toMatchObject({ ...item, locationName: "Cupboard" });
		expect(entry).not.toHaveProperty("earmarkedTagId");
		// Only the location's own tag.
		expect(await collections(db()).tags.countDocuments()).toBe(1);
	});

	it("reserves one tag on request, the same one until it's on a sticker", async () => {
		const item = await addPantryItem(db(), "h1", { name: "Olive oil" });

		const tagId = await reserveTag(db(), "h1", item.id);
		expect(tagId).toMatch(/^[a-z0-9]{6}$/);
		expect(await reserveTag(db(), "h1", item.id)).toBe(tagId);
		expect(await getPantry(db(), "h1")).toMatchObject([
			{ earmarkedTagId: tagId },
		]);
		expect(await reserveTag(db(), "h2", item.id)).toBeNull();

		await scan(db(), "h1", tagId as string, "u1"); // stuck on
		expect(await reserveTag(db(), "h1", item.id)).not.toBe(tagId);
	});

	it("first scan sets the tag up without adding to the list; the next one adds", async () => {
		const item = await addPantryItem(db(), "h1", { name: "Olive oil" });
		const tagId = (await reserveTag(db(), "h1", item.id)) as string;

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
		const tagId = (await reserveTag(db(), "h1", item.id)) as string;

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
