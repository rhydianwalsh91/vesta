import { ObjectId } from "mongodb";
import { describe, expect, it } from "vitest";
import { collections } from "../../src/db.js";
import { assignTag } from "../../src/pantry/assignTag.js";
import { getPantry } from "../../src/pantry/list.js";
import { addLocation } from "../../src/pantry/locations.js";
import { getPantryPhoto, setPantryPhoto } from "../../src/pantry/photo.js";
import { removePantryItem } from "../../src/pantry/remove.js";
import { updatePantryItem } from "../../src/pantry/update.js";
import {
	getList,
	restockChecked,
	restockEntry,
	updateEntry,
} from "../../src/shopping/list.js";
import { useTestDb } from "../helpers.js";

const db = useTestDb();
const jpeg = (...bytes: number[]) => ({
	contentType: "image/jpeg",
	data: new Uint8Array(bytes),
});

describe("updatePantryItem", () => {
	it("sets how much is left, only in the item's own household", async () => {
		const oil = await assignTag(db(), "h1", "abc234", { name: "Olive oil" });

		expect(
			await updatePantryItem(db(), "h2", oil.id, { status: "out" }, "u1"),
		).toBe(false);
		expect(
			await updatePantryItem(db(), "h1", oil.id, { status: "low" }, "u1"),
		).toBe(true);
		expect(await getPantry(db(), "h1")).toMatchObject([{ status: "low" }]);
	});

	it("moves an item, and an empty locationId clears it", async () => {
		const oil = await assignTag(db(), "h1", "abc234", { name: "Olive oil" });
		const { id } = await addLocation(db(), "h1", "Cupboard");

		await updatePantryItem(db(), "h1", oil.id, { locationId: id }, "u1");
		expect(await getPantry(db(), "h1")).toMatchObject([
			{ locationId: id, locationName: "Cupboard", status: "in" },
		]);

		await updatePantryItem(db(), "h1", oil.id, { locationId: "" }, "u1");
		expect((await getPantry(db(), "h1"))[0]).not.toHaveProperty("locationId");
	});
});

describe("low or out", () => {
	it("puts it on the shopping list once, and restocking takes it off", async () => {
		const oil = await assignTag(db(), "h1", "abc234", { name: "Olive oil" });

		await updatePantryItem(db(), "h1", oil.id, { status: "low" }, "u1");
		await updatePantryItem(db(), "h1", oil.id, { status: "out" }, "u1");
		const [entry] = await getList(db(), "h1");
		expect(await getList(db(), "h1")).toMatchObject([
			{ name: "Olive oil", qty: 1, pantryItemId: oil.id, addedBy: "u1" },
		]);

		expect(await restockEntry(db(), "h1", entry?.id as string)).toBe(true);
		expect(await getList(db(), "h1")).toEqual([]);
		expect(await getPantry(db(), "h1")).toMatchObject([{ status: "in" }]);
		expect(await restockEntry(db(), "h1", entry?.id as string)).toBe(false);
	});

	it("restocking the ticked ones clears them and sets them to plenty", async () => {
		const oil = await assignTag(db(), "h1", "abc234", { name: "Olive oil" });
		const rice = await assignTag(db(), "h1", "def567", { name: "Rice" });
		for (const { id } of [oil, rice])
			await updatePantryItem(db(), "h1", id, { status: "out" }, "u1");
		const [oilEntry] = await getList(db(), "h1");
		await updateEntry(db(), "h1", oilEntry?.id as string, { checked: true });

		await restockChecked(db(), "h1");

		expect(await getList(db(), "h1")).toMatchObject([{ name: "Rice" }]);
		expect(await getPantry(db(), "h1")).toMatchObject([
			{ name: "Olive oil", status: "in" },
			{ name: "Rice", status: "out" },
		]);
	});

	it("an occasional item goes on the list when it's out, not when it's low", async () => {
		const saffron = await assignTag(db(), "h1", "abc234", { name: "Saffron" });

		await updatePantryItem(
			db(),
			"h1",
			saffron.id,
			{ status: "low", regular: false },
			"u1",
		);
		expect(await getList(db(), "h1")).toEqual([]);
		expect(await getPantry(db(), "h1")).toMatchObject([
			{ status: "low", regular: false },
		]);

		await updatePantryItem(db(), "h1", saffron.id, { status: "out" }, "u1");
		expect(await getList(db(), "h1")).toMatchObject([{ name: "Saffron" }]);
	});

	it("making a low item regular puts it on the list", async () => {
		const saffron = await assignTag(db(), "h1", "abc234", { name: "Saffron" });
		await updatePantryItem(db(), "h1", saffron.id, { regular: false }, "u1");
		await updatePantryItem(db(), "h1", saffron.id, { status: "low" }, "u1");
		expect(await getList(db(), "h1")).toEqual([]);

		await updatePantryItem(db(), "h1", saffron.id, { regular: true }, "u1");
		expect(await getList(db(), "h1")).toMatchObject([{ name: "Saffron" }]);
	});

	it("plenty, or just moving it, adds nothing", async () => {
		const oil = await assignTag(db(), "h1", "abc234", { name: "Olive oil" });
		const { id } = await addLocation(db(), "h1", "Cupboard");

		await updatePantryItem(db(), "h1", oil.id, { status: "in" }, "u1");
		await updatePantryItem(db(), "h1", oil.id, { locationId: id }, "u1");
		expect(await getList(db(), "h1")).toEqual([]);
	});
});

describe("pantry photos", () => {
	it("saves, replaces and reads back a photo", async () => {
		const oil = await assignTag(db(), "h1", "abc234", { name: "Olive oil" });

		await setPantryPhoto(db(), "h1", oil.id, jpeg(1, 2));
		expect(await setPantryPhoto(db(), "h1", oil.id, jpeg(3, 4, 5))).toBe(true);

		expect(await getPantryPhoto(db(), "h1", oil.id)).toEqual(jpeg(3, 4, 5));
		expect(await getPantryPhoto(db(), "h2", oil.id)).toBeNull();
	});

	it("saves nothing for an item that isn't in the household", async () => {
		const oil = await assignTag(db(), "h1", "abc234", { name: "Olive oil" });
		const nobody = new ObjectId().toHexString();

		expect(await setPantryPhoto(db(), "h2", oil.id, jpeg(1))).toBe(false);
		expect(await setPantryPhoto(db(), "h1", nobody, jpeg(1))).toBe(false);
		expect(await collections(db()).photos.countDocuments()).toBe(0);
	});

	it("goes when its item is deleted", async () => {
		const oil = await assignTag(db(), "h1", "abc234", { name: "Olive oil" });
		await setPantryPhoto(db(), "h1", oil.id, jpeg(1));

		await removePantryItem(db(), "h1", oil.id);

		expect(await collections(db()).photos.countDocuments()).toBe(0);
	});
});
