import { describe, expect, it } from "vitest";
import { assignTag } from "../../src/pantry/assignTag.js";
import { getPantry } from "../../src/pantry/list.js";
import { useTestDb } from "../helpers.js";

const db = useTestDb();

describe("getPantry", () => {
	it("returns this household's items sorted by name, with id not _id", async () => {
		await assignTag(db(), "h1", "abc234", { name: "Rice" });
		await assignTag(db(), "h1", "def567", {
			name: "Olive oil",
			location: "Cupboard",
		});
		await assignTag(db(), "h2", "ghi789", { name: "Pasta" });

		const items = await getPantry(db(), "h1");

		expect(items).toMatchObject([
			{ name: "Olive oil", location: "Cupboard" },
			{ name: "Rice" },
		]);
		expect(items[0]).toHaveProperty("id");
		expect(items[0]).not.toHaveProperty("_id");
	});
});
