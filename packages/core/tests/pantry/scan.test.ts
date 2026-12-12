import { describe, expect, it } from "vitest";
import { collections } from "../../src/db.js";
import { assignTag } from "../../src/pantry/assignTag.js";
import { addLocation } from "../../src/pantry/locations.js";
import { scan, scanLocationItem } from "../../src/pantry/scan.js";
import { useTestDb } from "../helpers.js";

const db = useTestDb();

describe("scan", () => {
	it("Scans an unregistered tag", async () => {
		const r = await scan(db(), "h1", "abc234", "u1");
		expect(r).toEqual({ result: "unregistered", tagId: "abc234" });
		expect(await collections(db()).events.countDocuments()).toBe(0);
	});

	it("Scans a registered tag for the first time, added", async () => {
		await assignTag(db(), "h1", "abc234", { name: "Olive oil" });
		const r = await scan(db(), "h1", "abc234", "u1");

		expect(r).toMatchObject({
			result: "added",
			entry: { name: "Olive oil", qty: 1 },
		});
		const events = await collections(db()).events.find().toArray();
		expect(events).toHaveLength(1);
		expect(events[0]).toMatchObject({
			type: "scanned",
			refs: { tagId: "abc234" },
			by: "u1",
		});
	});

	it("Scans an existing scan for the second time, incremented", async () => {
		await assignTag(db(), "h1", "abc234", { name: "Olive oil" });
		await scan(db(), "h1", "abc234", "u1");
		const r = await scan(db(), "h1", "abc234", "u1");

		expect(r).toMatchObject({ result: "incremented", entry: { qty: 2 } });
		expect(await collections(db()).events.countDocuments()).toBe(2);
	});

	it("does not see another household's tag", async () => {
		await assignTag(db(), "h1", "abc234", { name: "Olive oil" });
		const r = await scan(db(), "h2", "abc234", "u2");
		expect(r.result).toBe("unregistered");
	});

	it("a location's tag lists what's kept there and adds nothing", async () => {
		const { id, tagId } = await addLocation(db(), "h1", "Cupboard");
		await assignTag(db(), "h1", "abc234", { name: "Rice", locationId: id });
		await assignTag(db(), "h1", "def567", { name: "Beans", locationId: id });
		await assignTag(db(), "h1", "ghi789", { name: "Soap" });

		const r = await scan(db(), "h1", tagId as string, "u1");

		expect(r).toMatchObject({
			result: "location",
			location: { id, name: "Cupboard" },
			items: [{ name: "Beans" }, { name: "Rice" }],
		});
		expect(await collections(db()).events.countDocuments()).toBe(0);
	});
});

describe("scanLocationItem", () => {
	it("adds an item kept there, like scanning its own tag", async () => {
		const { id, tagId } = await addLocation(db(), "h1", "Cupboard");
		const rice = await assignTag(db(), "h1", "abc234", {
			name: "Rice",
			locationId: id,
		});

		const tag = tagId as string;
		expect(
			await scanLocationItem(db(), "h1", tag, rice.id, "u1"),
		).toMatchObject({ result: "added", entry: { name: "Rice", qty: 1 } });
		expect(
			await scanLocationItem(db(), "h1", tag, rice.id, "u1"),
		).toMatchObject({ result: "incremented", entry: { qty: 2 } });
		expect(await collections(db()).events.findOne()).toMatchObject({
			refs: { tagId: tag, pantryItemId: rice.id },
		});
	});

	it("refuses an item kept somewhere else, or a tag that isn't a location's", async () => {
		const cupboard = await addLocation(db(), "h1", "Cupboard");
		const shelf = await addLocation(db(), "h1", "Shelf");
		const rice = await assignTag(db(), "h1", "abc234", {
			name: "Rice",
			locationId: shelf.id,
		});

		const tag = cupboard.tagId as string;
		expect(await scanLocationItem(db(), "h1", tag, rice.id, "u1")).toBeNull();
		expect(
			await scanLocationItem(db(), "h1", "abc234", rice.id, "u1"),
		).toBeNull();
		expect(await scanLocationItem(db(), "h2", tag, rice.id, "u1")).toBeNull();
	});
});
