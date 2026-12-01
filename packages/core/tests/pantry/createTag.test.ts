import { afterEach, describe, expect, it, vi } from "vitest";
import { collections } from "../../src/db.js";
import { createTag } from "../../src/pantry/createTag.js";
import { useTestDb } from "../helpers.js";

const db = useTestDb();

describe("createTag", () => {
	afterEach(() => vi.restoreAllMocks());

	it("creates an unassigned tag with a short ID", async () => {
		const id = await createTag(db(), "h1");

		expect(id).toMatch(/^[a-km-np-z2-9]{6}$/);
		expect(await collections(db()).tags.findOne({ _id: id })).toMatchObject({
			householdId: "h1",
			pantryItemId: null,
		});
	});

	it("picks another ID when the first one is taken", async () => {
		// Leaving the bytes as zeros gives "aaaaaa", so the second call clashes.
		vi.spyOn(crypto, "getRandomValues")
			.mockImplementationOnce((array) => array)
			.mockImplementationOnce((array) => array);

		expect(await createTag(db(), "h1")).toBe("aaaaaa");
		expect(await createTag(db(), "h1")).not.toBe("aaaaaa");
		expect(await collections(db()).tags.countDocuments()).toBe(2);
	});
});
