import { addLocation, assignTag, ensureIndexes, scan } from "@vesta/core";
import type { Db } from "mongodb";
import { describe, expect, it, vi } from "vitest";
import { createApp } from "../src/app.js";
import { useTestDb } from "./helpers.js";

const db = useTestDb();
const auth = { householdId: "h1", userId: "u1" };

describe("app", () => {
	it("GET /health returns ok", async () => {
		const app = createApp(db(), auth);
		const res = await app.request("/health");

		expect(res.status).toBe(200);
		expect(await res.json()).toEqual({ ok: true });
	});

	it("GET /api/shopping returns an empty array when nothing is on the list", async () => {
		const res = await createApp(db(), auth).request("/api/shopping");

		expect(res.status).toBe(200);
		expect(await res.json()).toEqual([]);
	});

	it("GET /api/shopping returns the scanned entries", async () => {
		await assignTag(db(), "h1", "abc234", { name: "Olive oil" });
		await scan(db(), "h1", "abc234", "u1");

		const res = await createApp(db(), auth).request("/api/shopping");

		expect(await res.json()).toMatchObject([{ name: "Olive oil", qty: 1 }]);
	});

	it("GET /api/shopping only returns this household's entries", async () => {
		await assignTag(db(), "h2", "abc234", { name: "Olive oil" });
		await scan(db(), "h2", "abc234", "u2");

		const res = await createApp(db(), auth).request("/api/shopping");

		expect(await res.json()).toEqual([]);
	});

	it("GET /api/pantry returns registered pantry items", async () => {
		const { id } = await addLocation(db(), "h1", "Cupboard");
		await assignTag(db(), "h1", "abc234", {
			name: "Olive oil",
			locationId: id,
		});

		const res = await createApp(db(), auth).request("/api/pantry");

		expect(res.status).toBe(200);
		expect(await res.json()).toMatchObject([
			{ name: "Olive oil", locationName: "Cupboard" },
		]);
	});

	const addToPantry = (body: unknown) =>
		createApp(db(), auth).request("/api/pantry", {
			method: "POST",
			headers: { "content-type": "application/json" },
			body: JSON.stringify(body),
		});

	it("POST /api/pantry adds an item, and POST .../tag reserves its tag", async () => {
		const { id } = await addLocation(db(), "h1", "Cupboard");
		const res = await addToPantry({ name: "Olive oil", locationId: id });

		expect(res.status).toBe(201);
		const item = await res.json();
		expect(item).toMatchObject({ name: "Olive oil", locationId: id });

		const tag = await post(`/api/pantry/${item.id}/tag`);
		expect(tag.status).toBe(201);
		const { id: tagId, url } = await tag.json();
		expect(url).toBe(`https://vesta.rwalsh.uk/t/${tagId}`);
		expect((await post(`/api/pantry/${"0".repeat(24)}/tag`)).status).toBe(404);
	});

	it("POST /api/pantry rejects an empty name with 400", async () => {
		expect((await addToPantry({ name: "  " })).status).toBe(400);
	});

	const post = (path: string) =>
		createApp(db(), auth).request(path, { method: "POST" });

	it("POST /api/scan/:tagId reports an unregistered tag", async () => {
		const res = await post("/api/scan/abc234");

		expect(res.status).toBe(200);
		expect(await res.json()).toEqual({
			result: "unregistered",
			tagId: "abc234",
		});
	});

	it("POST /api/scan/:tagId adds then increments", async () => {
		await assignTag(db(), "h1", "abc234", { name: "Olive oil" });

		const first = await (await post("/api/scan/abc234")).json();
		const second = await (await post("/api/scan/abc234")).json();

		expect(first).toMatchObject({ result: "added", entry: { qty: 1 } });
		expect(second).toMatchObject({ result: "incremented", entry: { qty: 2 } });
	});

	it("POST /api/scan/:tagId rejects a malformed tag id with 400", async () => {
		const res = await post("/api/scan/NOPE!");

		expect(res.status).toBe(400);
	});

	it("GET /api/scan/:tagId is not allowed", async () => {
		const res = await createApp(db(), auth).request("/api/scan/abc234");

		expect(res.status).toBe(404);
	});

	const assign = (tagId: string, body: unknown) =>
		createApp(db(), auth).request(`/api/tags/${tagId}/assign`, {
			method: "POST",
			headers: { "content-type": "application/json" },
			body: JSON.stringify(body),
		});

	it("POST /api/tags/:tagId/assign registers the tag so it can be scanned", async () => {
		const res = await assign("abc234", { name: "Olive oil" });

		expect(res.status).toBe(201);
		const item = await res.json();
		expect(item).toMatchObject({ name: "Olive oil", status: "in" });
		expect(item).toHaveProperty("id");
		expect(item).not.toHaveProperty("_id");
		const scanned = await (await post("/api/scan/abc234")).json();
		expect(scanned).toMatchObject({
			result: "added",
			entry: { name: "Olive oil" },
		});
	});

	it("POST /api/tags/:tagId/assign rejects an empty name with 400", async () => {
		expect((await assign("abc234", { name: "  " })).status).toBe(400);
	});

	it("POST /api/tags/:tagId/assign rejects a malformed tag id with 400", async () => {
		expect((await assign("NOPE!", { name: "Rice" })).status).toBe(400);
	});

	it("POST /api/tags/:tagId/assign returns 409 for an already assigned tag", async () => {
		await assign("abc234", { name: "Rice" });
		const res = await assign("abc234", { name: "Pasta" });

		expect(res.status).toBe(409);
	});

	it("POST /api/tags creates a tag that scans as unregistered until assigned", async () => {
		const res = await post("/api/tags");
		expect(res.status).toBe(201);
		const { id, url } = await res.json();
		expect(url).toBe(`https://vesta.rwalsh.uk/t/${id}`);

		expect(await (await post(`/api/scan/${id}`)).json()).toMatchObject({
			result: "unregistered",
		});
		expect((await assign(id, { name: "Rice" })).status).toBe(201);
	});

	const seedEntry = async () => {
		await assignTag(db(), "h1", "abc234", { name: "Olive oil" });
		const r = await scan(db(), "h1", "abc234", "u1");
		if (r.result !== "added") throw new Error("seed failed");
		return r.entry.id;
	};

	const patch = (id: string, body: unknown) =>
		createApp(db(), auth).request(`/api/shopping/entries/${id}`, {
			method: "PATCH",
			headers: { "content-type": "application/json" },
			body: JSON.stringify(body),
		});

	const del = (id: string) =>
		createApp(db(), auth).request(`/api/shopping/entries/${id}`, {
			method: "DELETE",
		});

	it("PATCH /api/shopping/entries/:id checks off and changes quantity", async () => {
		const id = await seedEntry();
		const res = await patch(id, { checked: true, qty: 3 });

		expect(res.status).toBe(200);
		expect(await res.json()).toMatchObject({ id, checked: true, qty: 3 });
	});

	it("PATCH /api/shopping/entries/:id returns 404 for an unknown entry", async () => {
		expect((await patch("nope", { checked: true })).status).toBe(404);
	});

	it("PATCH /api/shopping/entries/:id rejects an empty or invalid body with 400", async () => {
		const id = await seedEntry();

		expect((await patch(id, {})).status).toBe(400);
		expect((await patch(id, { qty: -1 })).status).toBe(400);
	});

	it("DELETE /api/shopping/entries/:id removes the entry", async () => {
		const id = await seedEntry();
		const res = await del(id);

		expect(res.status).toBe(204);
		const list = await (
			await createApp(db(), auth).request("/api/shopping")
		).json();
		expect(list).toEqual([]);
	});

	it("DELETE /api/shopping/entries/:id returns 404 for an unknown entry", async () => {
		expect((await del("nope")).status).toBe(404);
	});

	const send = (method: string, path: string, body?: unknown) =>
		createApp(db(), auth).request(path, {
			method,
			headers: { "content-type": "application/json" },
			body: body === undefined ? undefined : JSON.stringify(body),
		});
	const getShopping = async () =>
		(await createApp(db(), auth).request("/api/shopping")).json();

	it("POST /api/shopping/entries adds a typed item, then bumps it", async () => {
		const first = await send("POST", "/api/shopping/entries", { name: "Milk" });
		const again = await send("POST", "/api/shopping/entries", {
			name: " milk ",
		});

		expect(first.status).toBe(201);
		expect(await first.json()).toMatchObject({ result: "added" });
		expect(await again.json()).toMatchObject({
			result: "incremented",
			entry: { name: "Milk", qty: 2 },
		});
	});

	it("POST /api/shopping/entries rejects a blank name with 400", async () => {
		const res = await send("POST", "/api/shopping/entries", { name: "   " });

		expect(res.status).toBe(400);
	});

	it("DELETE /api/shopping/checked removes only ticked entries", async () => {
		const id = await seedEntry();
		await send("POST", "/api/shopping/entries", { name: "Milk" });
		await patch(id, { checked: true });

		const res = await send("DELETE", "/api/shopping/checked");

		expect(res.status).toBe(204);
		expect(await getShopping()).toMatchObject([{ name: "Milk" }]);
	});

	it("POST /api/shopping/checked/restock clears ticked entries and sets them to plenty", async () => {
		const id = await seedEntry(); // Olive oil, from a scan
		await send("POST", "/api/shopping/entries", { name: "Milk" });
		const [oil] = await (
			await createApp(db(), auth).request("/api/pantry")
		).json();
		await send("PATCH", `/api/pantry/${oil.id}`, { status: "low" });
		await patch(id, { checked: true });

		const res = await send("POST", "/api/shopping/checked/restock");

		expect(res.status).toBe(204);
		expect(await getShopping()).toMatchObject([{ name: "Milk" }]);
		expect(
			await (await createApp(db(), auth).request("/api/pantry")).json(),
		).toMatchObject([{ name: "Olive oil", status: "in" }]);
	});

	it("PATCH /api/ingredients/:id moves its entries to that aisle", async () => {
		const added = await (
			await send("POST", "/api/shopping/entries", { name: "Milk" })
		).json();

		const res = await send(
			"PATCH",
			`/api/ingredients/${added.entry.ingredientId}`,
			{ category: "dairy" },
		);

		expect(res.status).toBe(204);
		expect(await getShopping()).toMatchObject([{ category: "dairy" }]);
	});

	it("PATCH /api/ingredients/:id returns 404 unknown, 400 for a bad id or aisle", async () => {
		const unknown = "0123456789abcdef01234567";
		const ok = { category: "dairy" };

		expect(
			(await send("PATCH", `/api/ingredients/${unknown}`, ok)).status,
		).toBe(404);
		expect((await send("PATCH", "/api/ingredients/nope", ok)).status).toBe(400);
		expect(
			(
				await send("PATCH", `/api/ingredients/${unknown}`, {
					category: "garden centre",
				})
			).status,
		).toBe(400);
	});

	it("PUT /api/aisles saves the aisles, and an ingredient can move to a new one", async () => {
		const added = await (
			await send("POST", "/api/shopping/entries", { name: "Seeds" })
		).json();

		const res = await send("PUT", "/api/aisles", [
			{ id: "dairy", name: "Dairy" },
			{ name: "Garden" },
		]);
		const aisles = await res.json();
		expect(aisles).toMatchObject([
			{ id: "dairy" },
			{ name: "Garden" },
			{ id: "other" },
		]);
		expect(await (await send("GET", "/api/aisles")).json()).toEqual(aisles);

		const path = `/api/ingredients/${added.entry.ingredientId}`;
		expect((await send("PATCH", path, { category: "bakery" })).status).toBe(
			400,
		);
		expect((await send("PATCH", path, { category: aisles[1].id })).status).toBe(
			204,
		);
		expect(await getShopping()).toMatchObject([{ category: aisles[1].id }]);
	});

	it("PUT /api/aisles returns 400 for a blank name or an aisle twice", async () => {
		const twice = [
			{ id: "dairy", name: "A" },
			{ id: "dairy", name: "B" },
		];
		expect((await send("PUT", "/api/aisles", [{ name: " " }])).status).toBe(
			400,
		);
		expect((await send("PUT", "/api/aisles", twice)).status).toBe(400);
	});

	it("DELETE /api/pantry/:id deletes the item and frees its tag", async () => {
		const item = await assignTag(db(), "h1", "abc234", { name: "Olive oil" });

		const res = await send("DELETE", `/api/pantry/${item.id}`);

		expect(res.status).toBe(204);
		expect(await (await post("/api/scan/abc234")).json()).toMatchObject({
			result: "unregistered",
		});
	});

	it("DELETE /api/pantry/:id returns 404 unknown, 400 for a bad id", async () => {
		const unknown = "0123456789abcdef01234567";

		expect((await send("DELETE", `/api/pantry/${unknown}`)).status).toBe(404);
		expect((await send("DELETE", "/api/pantry/nope")).status).toBe(400);
	});

	it("PATCH /api/pantry/:id sets where it's kept, and refuses an empty body", async () => {
		const { id } = await assignTag(db(), "h1", "abc234", { name: "Rice" });
		const shelf = await addLocation(db(), "h1", "Shelf");

		expect(
			(await send("PATCH", `/api/pantry/${id}`, { locationId: shelf.id }))
				.status,
		).toBe(204);
		expect(
			await (await createApp(db(), auth).request("/api/pantry")).json(),
		).toMatchObject([{ locationName: "Shelf" }]);
		expect(
			(await send("PATCH", `/api/pantry/${id}`, { locationId: "Shelf" }))
				.status,
		).toBe(400);
		expect((await send("PATCH", `/api/pantry/${id}`, {})).status).toBe(400);
	});

	it("PATCH /api/pantry/:id sets how much is left", async () => {
		const { id } = await assignTag(db(), "h1", "abc234", { name: "Rice" });
		const other = "0".repeat(24);

		expect(
			(await send("PATCH", `/api/pantry/${id}`, { status: "low" })).status,
		).toBe(204);
		expect(
			await (await createApp(db(), auth).request("/api/pantry")).json(),
		).toMatchObject([{ status: "low" }]);
		expect(
			(await send("PATCH", `/api/pantry/${other}`, { status: "low" })).status,
		).toBe(404);
		expect(
			(await send("PATCH", `/api/pantry/${id}`, { status: "half" })).status,
		).toBe(400);
	});

	const putPhoto = (id: string, type: string, body: BodyInit) =>
		createApp(db(), auth).request(`/api/pantry/${id}/photo`, {
			method: "PUT",
			headers: { "content-type": type },
			body,
		});

	it("PUT then GET /api/pantry/:id/photo stores and serves the image", async () => {
		const { id } = await assignTag(db(), "h1", "abc234", { name: "Rice" });
		const path = `/api/pantry/${id}/photo`;

		expect((await createApp(db(), auth).request(path)).status).toBe(404);
		expect(
			(await putPhoto(id, "image/jpeg", new Uint8Array([1, 2, 3]))).status,
		).toBe(204);

		const res = await createApp(db(), auth).request(path);
		expect(res.status).toBe(200);
		expect(res.headers.get("content-type")).toBe("image/jpeg");
		expect(new Uint8Array(await res.arrayBuffer())).toEqual(
			new Uint8Array([1, 2, 3]),
		);
	});

	it("PUT /api/pantry/:id/photo refuses non-images, big files and unknown items", async () => {
		const { id } = await assignTag(db(), "h1", "abc234", { name: "Rice" });

		expect((await putPhoto(id, "image/svg+xml", "<svg/>")).status).toBe(400);
		expect(
			(await putPhoto(id, "image/jpeg", new Uint8Array(3 * 1024 * 1024)))
				.status,
		).toBe(413);
		expect(
			(await putPhoto("0".repeat(24), "image/jpeg", new Uint8Array([1])))
				.status,
		).toBe(404);
	});

	it("returns a generic 500 without leaking details when something throws", async () => {
		const brokenDb = {
			collection: () => {
				throw new Error("secret connection string");
			},
		} as unknown as Db;
		const spy = vi.spyOn(console, "error").mockImplementation(() => {});

		const res = await createApp(brokenDb, auth).request("/api/shopping");

		expect(res.status).toBe(500);
		expect(await res.json()).toEqual({ error: "Internal error" });
		expect(spy).toHaveBeenCalled();
		spy.mockRestore();
	});

	it("locations: add, list, rename, refuse a taken name, delete", async () => {
		await ensureIndexes(db());
		const added = await send("POST", "/api/locations", { name: " Cupboard " });
		expect(added.status).toBe(201);
		const { id, tagId } = await added.json();
		expect(tagId).toMatch(/^[a-z0-9]{6}$/);

		expect(
			(await send("POST", "/api/locations", { name: "cupboard" })).status,
		).toBe(409);
		expect(
			(await send("PATCH", `/api/locations/${id}`, { name: "Cupboard 1" }))
				.status,
		).toBe(204);
		expect(
			await (await createApp(db(), auth).request("/api/locations")).json(),
		).toMatchObject([{ id, name: "Cupboard 1", tagId }]);

		expect((await send("DELETE", `/api/locations/${id}`)).status).toBe(204);
		expect((await send("DELETE", `/api/locations/${id}`)).status).toBe(404);
		expect((await send("DELETE", "/api/locations/nope")).status).toBe(400);
	});

	it("POST /api/scan/:tagId/items/:itemId adds an item from a location's list", async () => {
		const { id, tagId } = await addLocation(db(), "h1", "Cupboard");
		const rice = await assignTag(db(), "h1", "abc234", {
			name: "Rice",
			locationId: id,
		});

		expect(await (await post(`/api/scan/${tagId}`)).json()).toMatchObject({
			result: "location",
			items: [{ id: rice.id, name: "Rice" }],
		});
		const res = await post(`/api/scan/${tagId}/items/${rice.id}`);
		expect(res.status).toBe(200);
		expect(await res.json()).toMatchObject({
			result: "added",
			entry: { name: "Rice" },
		});
		// The item's own tag isn't a location's.
		expect((await post(`/api/scan/abc234/items/${rice.id}`)).status).toBe(404);
	});

	it("barcodes: unknown, then said what it is, then known; its sheet adds it to the list", async () => {
		const product = {
			barcode: "5000157024671",
			name: "Beanz",
			genericName: "Baked beans in tomato sauce",
			categories: [],
		};
		const app = createApp(db(), auth, async () => product);
		const get = async () =>
			(await app.request("/api/barcodes/5000157024671")).json();

		expect(await get()).toMatchObject({ result: "unknown", product });
		const linked = await app.request("/api/barcodes/5000157024671", {
			method: "POST",
			headers: { "content-type": "application/json" },
			body: JSON.stringify({ name: "Baked beans" }),
		});
		expect(linked.status).toBe(201);
		const item = await linked.json();
		expect(await get()).toMatchObject({
			result: "known",
			item: { id: item.id },
		});

		expect(
			await (await post(`/api/pantry/${item.id}/shop`)).json(),
		).toMatchObject({
			result: "added",
			entry: { name: "Baked beans", pantryItemId: item.id },
		});
		expect((await post(`/api/pantry/${"0".repeat(24)}/shop`)).status).toBe(404);
	});

	it("barcodes: refuses something that isn't one", async () => {
		const res = await createApp(db(), auth, async () => null).request(
			"/api/barcodes/12ab",
		);
		expect(res.status).toBe(400);
	});

	it("low puts it on the list; swiping Restocked takes it off and sets it to plenty", async () => {
		const { id } = await assignTag(db(), "h1", "abc234", { name: "Rice" });
		expect(
			(await send("PATCH", `/api/pantry/${id}`, { status: "low" })).status,
		).toBe(204);
		const [entry] = await getShopping();
		expect(entry).toMatchObject({ name: "Rice", qty: 1 });

		const restock = () =>
			send("POST", `/api/shopping/entries/${entry.id}/restock`);
		expect((await restock()).status).toBe(204);
		expect(await getShopping()).toEqual([]);
		expect(
			await (await createApp(db(), auth).request("/api/pantry")).json(),
		).toMatchObject([{ status: "in" }]);
		expect((await restock()).status).toBe(404);
	});
});
