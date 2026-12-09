import { describe, expect, it } from "vitest";
import { addToList } from "../../src/shopping/addToList.js";
import {
	addManualEntry,
	clearChecked,
	getList,
	removeEntry,
	updateEntry,
} from "../../src/shopping/list.js";
import { scanned, useTestDb } from "../helpers.js";

const db = useTestDb();

describe("list", () => {
	it("returns an empty list when nothing has been added", async () => {
		expect(await getList(db(), "h1")).toEqual([]);
	});

	it("checks off and changes quantity of only the target entry", async () => {
		const { entry } = await addToList(db(), "h1", scanned("Oil"), "u1");
		await addToList(db(), "h1", scanned("Rice"), "u1");

		const updated = await updateEntry(db(), "h1", entry.id, {
			checked: true,
			qty: 3,
		});
		expect(updated).toMatchObject({ checked: true, qty: 3 });

		const list = await getList(db(), "h1");
		expect(list[0]).toMatchObject({ checked: true, qty: 3 });
		expect(list[1]).toMatchObject({ name: "Rice", checked: false, qty: 1 });
	});

	it("returns null / false for an unknown entry or other household", async () => {
		const { entry } = await addToList(db(), "h1", scanned("Oil"), "u1");
		expect(await updateEntry(db(), "h1", "nope", { checked: true })).toBeNull();
		expect(
			await updateEntry(db(), "h2", entry.id, { checked: true }),
		).toBeNull();
		expect(await removeEntry(db(), "h2", entry.id)).toBe(false);
	});

	it("removes an entry", async () => {
		const { entry } = await addToList(db(), "h1", scanned("Oil"), "u1");
		expect(await removeEntry(db(), "h1", entry.id)).toBe(true);
		expect(await getList(db(), "h1")).toEqual([]);
	});

	it("adds a typed item, then bumps it when typed again in any case", async () => {
		const first = await addManualEntry(db(), "h1", "Milk", "u1");
		const again = await addManualEntry(db(), "h1", "milk", "u1");

		expect(first).toMatchObject({
			result: "added",
			entry: { name: "Milk", qty: 1, source: { kind: "manual" } },
		});
		expect(again).toMatchObject({
			result: "incremented",
			entry: { name: "Milk", qty: 2 },
		});
		expect(await getList(db(), "h1")).toHaveLength(1);
	});

	it("clears only the ticked entries", async () => {
		const { entry } = await addManualEntry(db(), "h1", "Milk", "u1");
		await addManualEntry(db(), "h1", "Bread", "u1");
		await updateEntry(db(), "h1", entry.id, { checked: true });

		await clearChecked(db(), "h1");

		const names = (await getList(db(), "h1")).map((e) => e.name);
		expect(names).toEqual(["Bread"]);
	});

	it("clearing works when there's no list yet", async () => {
		await expect(clearChecked(db(), "h1")).resolves.toBeUndefined();
	});
});
