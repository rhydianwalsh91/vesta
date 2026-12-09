import { ObjectId } from "mongodb";
import { describe, expect, it } from "vitest";
import { assignTag } from "../../src/pantry/assignTag.js";
import { getPantry } from "../../src/pantry/list.js";
import { removePantryItem } from "../../src/pantry/remove.js";
import { scan } from "../../src/pantry/scan.js";
import { useTestDb } from "../helpers.js";

const db = useTestDb();

describe("removePantryItem", () => {
	it("deletes the item and frees its tag to be registered again", async () => {
		const oil = await assignTag(db(), "h1", "abc234", { name: "Olive oil" });

		expect(await removePantryItem(db(), "h1", oil.id)).toBe(true);

		expect(await getPantry(db(), "h1")).toEqual([]);
		expect(await scan(db(), "h1", "abc234", "u1")).toEqual({
			result: "unregistered",
			tagId: "abc234",
		});
		await expect(
			assignTag(db(), "h1", "abc234", { name: "Rapeseed oil" }),
		).resolves.toMatchObject({ name: "Rapeseed oil" });
	});

	it("returns false for an unknown id or another household's item", async () => {
		const theirs = await assignTag(db(), "h2", "abc234", { name: "Olive oil" });

		expect(await removePantryItem(db(), "h1", theirs.id)).toBe(false);
		expect(
			await removePantryItem(db(), "h1", new ObjectId().toHexString()),
		).toBe(false);

		expect(await getPantry(db(), "h2")).toHaveLength(1);
		expect(await scan(db(), "h2", "abc234", "u2")).toMatchObject({
			result: "added",
		});
	});
});
