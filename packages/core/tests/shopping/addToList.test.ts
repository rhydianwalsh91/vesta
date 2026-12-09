import { describe, expect, it } from "vitest";
import { collections } from "../../src/db.js";
import { addToList } from "../../src/shopping/addToList.js";
import { scanned, useTestDb } from "../helpers.js";

const db = useTestDb();

describe("addToList", () => {
	it("creates the active list and adds an entry on the first scan", async () => {
		const oil = scanned("Olive oil");
		const r = await addToList(db(), "h1", oil, "u1");

		expect(r.result).toBe("added");
		expect(r.entry).toMatchObject({
			name: "Olive oil",
			qty: 1,
			checked: false,
			source: { kind: "scan" },
			addedBy: "u1",
		});

		const lists = await collections(db()).shoppingLists.find().toArray();
		expect(lists).toHaveLength(1);
		expect(lists[0]).toMatchObject({
			householdId: "h1",
			status: "active",
			schemaVersion: 1,
		});
		expect(lists[0]?.entries).toHaveLength(1);
	});

	it("increments the quantity when the same item is scanned again", async () => {
		const oil = scanned("Olive oil");
		await addToList(db(), "h1", oil, "u1");
		const r = await addToList(db(), "h1", oil, "u1");

		expect(r.result).toBe("incremented");
		expect(r.entry.qty).toBe(2);

		const list = await collections(db()).shoppingLists.findOne();
		expect(list?.entries).toHaveLength(1);
		expect(list?.entries[0]?.qty).toBe(2);
	});

	it("adds a fresh entry when the existing one is already checked off", async () => {
		const oil = scanned("Olive oil");
		const first = await addToList(db(), "h1", oil, "u1");
		await collections(db()).shoppingLists.updateOne(
			{ householdId: "h1" },
			{ $set: { "entries.$[e].checked": true } },
			{ arrayFilters: [{ "e.id": first.entry.id }] },
		);

		const r = await addToList(db(), "h1", oil, "u1");

		expect(r.result).toBe("added");
		expect(r.entry.id).not.toBe(first.entry.id);
		const list = await collections(db()).shoppingLists.findOne();
		expect(list?.entries).toHaveLength(2);
		expect(list?.entries.find((e) => e.id === first.entry.id)?.qty).toBe(1);
	});

	it("keeps different items as separate entries", async () => {
		await addToList(db(), "h1", scanned("Olive oil"), "u1");
		await addToList(db(), "h1", scanned("Rice"), "u1");

		const list = await collections(db()).shoppingLists.findOne();
		expect(list?.entries.map((e) => e.name)).toEqual(["Olive oil", "Rice"]);
		expect(list?.entries.every((e) => e.qty === 1)).toBe(true);
	});

	it("merges a typed item into a scanned one of the same ingredient", async () => {
		const oil = scanned("Olive oil");
		await addToList(db(), "h1", oil, "u1");
		const r = await addToList(
			db(),
			"h1",
			{
				ingredientId: oil.ingredientId,
				name: "olive oil",
				source: { kind: "manual" },
			},
			"u1",
		);

		expect(r.result).toBe("incremented");
		expect(r.entry.qty).toBe(2);
		const list = await collections(db()).shoppingLists.findOne();
		expect(list?.entries).toHaveLength(1);
	});

	it("saves a typed item without a pantryItemId", async () => {
		const r = await addToList(
			db(),
			"h1",
			{ ingredientId: "i1", name: "Milk", source: { kind: "manual" } },
			"u1",
		);

		expect(r.entry).not.toHaveProperty("pantryItemId");
		const list = await collections(db()).shoppingLists.findOne();
		expect(list?.entries[0]).not.toHaveProperty("pantryItemId");
	});

	it("keeps households separate", async () => {
		const oil = scanned("Olive oil");
		await addToList(db(), "h1", oil, "u1");
		const r = await addToList(db(), "h2", oil, "u2");

		expect(r.result).toBe("added");
		const lists = await collections(db()).shoppingLists.find().toArray();
		expect(lists).toHaveLength(2);
		const h1 = lists.find((l) => l.householdId === "h1");
		expect(h1?.entries[0]?.qty).toBe(1);
	});
});
