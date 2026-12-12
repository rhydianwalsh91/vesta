import { ObjectId } from "mongodb";
import { describe, expect, it } from "vitest";
import { collections, ensureIndexes } from "../../src/db.js";
import { assignTag } from "../../src/pantry/assignTag.js";
import { getPantry } from "../../src/pantry/list.js";
import {
	addLocation,
	getLocations,
	migrateLocations,
	removeLocation,
	renameLocation,
} from "../../src/pantry/locations.js";
import { scan } from "../../src/pantry/scan.js";
import { useTestDb } from "../helpers.js";

const db = useTestDb();

describe("locations", () => {
	it("each comes with its own tag, listed A to Z in any case", async () => {
		await addLocation(db(), "h1", "cupboard 2");
		const bathroom = await addLocation(db(), "h1", "Bathroom");
		await addLocation(db(), "h2", "Garage");

		expect(bathroom.tagId).toMatch(/^[a-z0-9]{6}$/);
		expect(await getLocations(db(), "h1")).toMatchObject([
			{ name: "Bathroom", tagId: bathroom.tagId },
			{ name: "cupboard 2", tagId: expect.any(String) },
		]);
	});

	it("refuses a name that's taken, whatever the case", async () => {
		await ensureIndexes(db());
		const shelf = await addLocation(db(), "h1", "Shelf");
		const cupboard = await addLocation(db(), "h1", "Cupboard");

		await expect(addLocation(db(), "h1", "CUPBOARD")).rejects.toThrow(/E11000/);
		await expect(
			renameLocation(db(), "h1", shelf.id, "cupboard"),
		).rejects.toThrow(/E11000/);
		expect(await renameLocation(db(), "h1", cupboard.id, "Cupboard 1")).toBe(
			true,
		);
		expect(await addLocation(db(), "h2", "Cupboard")).toHaveProperty("id");
	});

	it("deleting one leaves its items nowhere and frees its tag", async () => {
		const { id, tagId } = await addLocation(db(), "h1", "Cupboard");
		await assignTag(db(), "h1", "abc234", { name: "Rice", locationId: id });

		expect(await removeLocation(db(), "h2", id)).toBe(false);
		expect(await removeLocation(db(), "h1", id)).toBe(true);

		expect((await getPantry(db(), "h1"))[0]).not.toHaveProperty("locationId");
		expect(await scan(db(), "h1", tagId as string, "u1")).toEqual({
			result: "unregistered",
			tagId,
		});
	});

	it("turns old text locations into locations, once", async () => {
		const old = (location: string) => ({
			_id: new ObjectId(),
			householdId: "h1",
			ingredientId: "i",
			name: "x",
			status: "in",
			schemaVersion: 1,
			location,
		});
		const existing = await addLocation(db(), "h1", "Shelf");
		await db()
			.collection("pantryItems")
			.insertMany([old("Cupboard"), old("cupboard"), old("shelf"), old(" ")]);

		await migrateLocations(db());
		await migrateLocations(db());

		const locations = await getLocations(db(), "h1");
		expect(locations.map((l) => l.name)).toEqual(["Cupboard", "Shelf"]);
		expect(locations.every((l) => l.tagId)).toBe(true);
		const items = await collections(db()).pantryItems.find().toArray();
		expect(items.map((i) => i.locationId)).toEqual([
			locations[0]?.id,
			locations[0]?.id,
			existing.id,
			undefined,
		]);
		expect(items.some((i) => "location" in i)).toBe(false);
	});
});
