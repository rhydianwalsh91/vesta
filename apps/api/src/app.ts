import { zValidator } from "@hono/zod-validator";
import {
	addLocation,
	addManualEntry,
	addPantryItem,
	assignTag,
	clearChecked,
	createTag,
	getAisles,
	getList,
	getLocations,
	getPantry,
	getPantryPhoto,
	linkBarcode,
	lookupBarcode,
	removeEntry,
	removeLocation,
	removePantryItem,
	renameLocation,
	reserveTag,
	restockChecked,
	restockEntry,
	scan,
	scanBarcode,
	scanLocationItem,
	setAisles,
	setIngredientCategory,
	setPantryPhoto,
	shopPantryItem,
	TagAlreadyAssignedError,
	updateEntry,
	updatePantryItem,
} from "@vesta/core";
import {
	AddEntryInputSchema,
	AislesInputSchema,
	BarcodeSchema,
	LinkBarcodeInputSchema,
	LocationInputSchema,
	PantryItemInputSchema,
	TagIdSchema,
	tagUrl,
	UpdateEntryInputSchema,
	UpdateIngredientInputSchema,
	UpdatePantryItemInputSchema,
} from "@vesta/shared";
import { Hono } from "hono";
import { bodyLimit } from "hono/body-limit";
import { HTTPException } from "hono/http-exception";
import { type Db, MongoServerError } from "mongodb";
import { z } from "zod";

const EntryParamSchema = z.object({ entryId: z.string().min(1) });
// A Mongo id: 24 hex characters. Anything else would make new ObjectId() throw (a 500).
const ObjectIdSchema = z.string().regex(/^[0-9a-f]{24}$/);
const ItemParamSchema = z.object({ itemId: ObjectIdSchema });
const LocationParamSchema = z.object({ locationId: ObjectIdSchema });
// The unique index on a household's location names said no.
const isDuplicate = (err: unknown) =>
	err instanceof MongoServerError && err.code === 11000;
// Images a browser shows as an image, never as a page (so no SVG).
const PhotoHeaderSchema = z.object({
	"content-type": z.enum(["image/jpeg", "image/png", "image/webp"]),
});

export type Auth = { householdId: string; userId: string };

// Routes are chained so the return type records every route; the web app's
// typed client (hono/client) is built from AppType. Tests swap lookup for a
// fake, so they never call Open Food Facts.
export function createApp(db: Db, auth: Auth, lookup = lookupBarcode) {
	return (
		new Hono<{ Variables: Auth }>()
			// Ensures that all API endpoints have the correct auth
			.use("/api/*", async (c, next) => {
				c.set("householdId", auth.householdId);
				c.set("userId", auth.userId);
				await next();
			})

			// Ensure API up and running
			.get("/health", (c) => {
				return c.json({ ok: true });
			})

			// List all the items on the shopping list.
			.get("/api/shopping", async (c) => {
				const list = await getList(db, c.get("householdId"));
				return c.json(list);
			})

			// Everything tracked in the pantry, A to Z.
			.get("/api/pantry", async (c) => {
				return c.json(await getPantry(db, c.get("householdId")));
			})

			// Type an item into the pantry. No tag until its sheet's "Add tag".
			.post(
				"/api/pantry",
				zValidator("json", PantryItemInputSchema),
				async (c) => {
					const item = await addPantryItem(
						db,
						c.get("householdId"),
						c.req.valid("json"),
					);
					return c.json(item, 201);
				},
			)

			// A scan is a POST so link previews and prefetching can never add items.
			.post(
				"/api/scan/:tagId",
				zValidator("param", z.object({ tagId: TagIdSchema })),
				async (c) => {
					const { tagId } = c.req.valid("param");
					const result = await scan(
						db,
						c.get("householdId"),
						tagId,
						c.get("userId"),
					);
					return c.json(result); // "unregistered" is a normal answer, not an error
				},
			)

			// "Add to shopping list" on an item's sheet.
			.post(
				"/api/pantry/:itemId/shop",
				zValidator("param", ItemParamSchema),
				async (c) => {
					const result = await shopPantryItem(
						db,
						c.get("householdId"),
						c.req.valid("param").itemId,
						c.get("userId"),
					);
					return result
						? c.json(result)
						: c.json({ error: "Pantry item not found" }, 404);
				},
			)

			// A scanned barcode: your item with it, or what it might be. A GET: it
			// changes nothing (the lookup's answer isn't saved).
			.get(
				"/api/barcodes/:barcode",
				zValidator("param", z.object({ barcode: BarcodeSchema })),
				async (c) => {
					return c.json(
						await scanBarcode(
							db,
							c.get("householdId"),
							c.req.valid("param").barcode,
							lookup,
						),
					);
				},
			)

			// Say what an unknown barcode is: one of your items, or a new one.
			.post(
				"/api/barcodes/:barcode",
				zValidator("param", z.object({ barcode: BarcodeSchema })),
				zValidator("json", LinkBarcodeInputSchema),
				async (c) => {
					const item = await linkBarcode(
						db,
						c.get("householdId"),
						c.req.valid("param").barcode,
						c.req.valid("json"),
					);
					return item
						? c.json(item, 201)
						: c.json({ error: "Pantry item not found" }, 404);
				},
			)

			// "Add tag" on an item's sheet: its earmarked tag, made the first time.
			.post(
				"/api/pantry/:itemId/tag",
				zValidator("param", ItemParamSchema),
				async (c) => {
					const id = await reserveTag(
						db,
						c.get("householdId"),
						c.req.valid("param").itemId,
					);
					return id
						? c.json({ id, url: tagUrl(id) }, 201)
						: c.json({ error: "Pantry item not found" }, 404);
				},
			)

			// Picked from a location tag's list: the same as scanning the item's own tag.
			.post(
				"/api/scan/:tagId/items/:itemId",
				zValidator(
					"param",
					z.object({ tagId: TagIdSchema, itemId: ObjectIdSchema }),
				),
				async (c) => {
					const { tagId, itemId } = c.req.valid("param");
					const result = await scanLocationItem(
						db,
						c.get("householdId"),
						tagId,
						itemId,
						c.get("userId"),
					);
					return result
						? c.json(result)
						: c.json({ error: "Not kept at this tag's location" }, 404);
				},
			)

			// Where things are kept, A to Z, each with its tag.
			.get("/api/locations", async (c) => {
				return c.json(await getLocations(db, c.get("householdId")));
			})

			// A new location, with a tag to write onto its sticker.
			.post(
				"/api/locations",
				zValidator("json", LocationInputSchema),
				async (c) => {
					try {
						const location = await addLocation(
							db,
							c.get("householdId"),
							c.req.valid("json").name,
						);
						return c.json(location, 201);
					} catch (err) {
						if (isDuplicate(err))
							return c.json({ error: "That location already exists" }, 409);
						throw err;
					}
				},
			)

			.patch(
				"/api/locations/:locationId",
				zValidator("param", LocationParamSchema),
				zValidator("json", LocationInputSchema),
				async (c) => {
					try {
						const found = await renameLocation(
							db,
							c.get("householdId"),
							c.req.valid("param").locationId,
							c.req.valid("json").name,
						);
						return found
							? c.body(null, 204)
							: c.json({ error: "Location not found" }, 404);
					} catch (err) {
						if (isDuplicate(err))
							return c.json({ error: "That location already exists" }, 409);
						throw err;
					}
				},
			)

			// Its items are kept nowhere, and its tags ask "What's this?" next scan.
			.delete(
				"/api/locations/:locationId",
				zValidator("param", LocationParamSchema),
				async (c) => {
					const removed = await removeLocation(
						db,
						c.get("householdId"),
						c.req.valid("param").locationId,
					);
					return removed
						? c.body(null, 204)
						: c.json({ error: "Location not found" }, 404);
				},
			)

			// A new, unassigned tag ID to write onto a sticker.
			.post("/api/tags", async (c) => {
				const id = await createTag(db, c.get("householdId"));
				return c.json({ id, url: tagUrl(id) }, 201);
			})

			// Registers a tag: creates the pantry item (and ingredient) and links the tag.
			.post(
				"/api/tags/:tagId/assign",
				zValidator("param", z.object({ tagId: TagIdSchema })),
				zValidator("json", PantryItemInputSchema),
				async (c) => {
					const { tagId } = c.req.valid("param");
					try {
						const item = await assignTag(
							db,
							c.get("householdId"),
							tagId,
							c.req.valid("json"),
						);
						return c.json(item, 201);
					} catch (err) {
						if (err instanceof TagAlreadyAssignedError) {
							return c.json({ error: err.message }, 409);
						}
						throw err;
					}
				},
			)

			// Check an entry off or change its quantity.
			.patch(
				"/api/shopping/entries/:entryId",
				zValidator("param", EntryParamSchema),
				zValidator("json", UpdateEntryInputSchema),
				async (c) => {
					const { entryId } = c.req.valid("param");
					const entry = await updateEntry(
						db,
						c.get("householdId"),
						entryId,
						c.req.valid("json"),
					);
					return entry
						? c.json(entry)
						: c.json({ error: "Entry not found" }, 404);
				},
			)

			.delete(
				"/api/shopping/entries/:entryId",
				zValidator("param", EntryParamSchema),
				async (c) => {
					const { entryId } = c.req.valid("param");
					const removed = await removeEntry(db, c.get("householdId"), entryId);
					return removed
						? c.body(null, 204)
						: c.json({ error: "Entry not found" }, 404);
				},
			)

			// Swiped "Restocked": off the list, and the pantry has plenty of it again.
			.post(
				"/api/shopping/entries/:entryId/restock",
				zValidator("param", EntryParamSchema),
				async (c) => {
					const found = await restockEntry(
						db,
						c.get("householdId"),
						c.req.valid("param").entryId,
					);
					return found
						? c.body(null, 204)
						: c.json({ error: "Entry not found" }, 404);
				},
			)

			// Type an item onto the list. Already there and unticked? Its qty goes up.
			.post(
				"/api/shopping/entries",
				zValidator("json", AddEntryInputSchema),
				async (c) => {
					const result = await addManualEntry(
						db,
						c.get("householdId"),
						c.req.valid("json").name,
						c.get("userId"),
					);
					return c.json(result, 201);
				},
			)

			// Back from the shop: everything ticked comes off, and has plenty again.
			.post("/api/shopping/checked/restock", async (c) => {
				await restockChecked(db, c.get("householdId"));
				return c.body(null, 204);
			})

			// Done shopping: remove everything ticked.
			.delete("/api/shopping/checked", async (c) => {
				await clearChecked(db, c.get("householdId"));
				return c.body(null, 204);
			})

			// The household's aisles, in the order you walk the shop.
			.get("/api/aisles", async (c) => {
				return c.json(await getAisles(db, c.get("householdId")));
			})

			// Settings → Aisles: the whole list, in order. Sends back the saved list.
			.put("/api/aisles", zValidator("json", AislesInputSchema), async (c) => {
				return c.json(
					await setAisles(db, c.get("householdId"), c.req.valid("json")),
				);
			})

			// Move an ingredient to another aisle. Every list entry for it moves too.
			.patch(
				"/api/ingredients/:ingredientId",
				zValidator("param", z.object({ ingredientId: ObjectIdSchema })),
				zValidator("json", UpdateIngredientInputSchema),
				async (c) => {
					const householdId = c.get("householdId");
					const { category } = c.req.valid("json");
					const aisles = await getAisles(db, householdId);
					if (!aisles.some((a) => a.id === category))
						return c.json({ error: "No such aisle" }, 400);
					const found = await setIngredientCategory(
						db,
						householdId,
						c.req.valid("param").ingredientId,
						category,
					);
					return found
						? c.body(null, 204)
						: c.json({ error: "Ingredient not found" }, 404);
				},
			)

			// Say how much of an item is left (out, or low if it's used regularly, puts it on the list), how often it's used, or where it's kept.
			.patch(
				"/api/pantry/:itemId",
				zValidator("param", ItemParamSchema),
				zValidator("json", UpdatePantryItemInputSchema),
				async (c) => {
					const found = await updatePantryItem(
						db,
						c.get("householdId"),
						c.req.valid("param").itemId,
						c.req.valid("json"),
						c.get("userId"),
					);
					return found
						? c.body(null, 204)
						: c.json({ error: "Pantry item not found" }, 404);
				},
			)

			// Set or replace an item's photo: the raw image is the body. The app
			// shrinks photos to ~200 KB first; the limit stops a full-size one.
			.put(
				"/api/pantry/:itemId/photo",
				zValidator("param", ItemParamSchema),
				zValidator("header", PhotoHeaderSchema),
				bodyLimit({ maxSize: 2 * 1024 * 1024 }),
				async (c) => {
					const found = await setPantryPhoto(
						db,
						c.get("householdId"),
						c.req.valid("param").itemId,
						{
							contentType: c.req.valid("header")["content-type"],
							data: new Uint8Array(await c.req.arrayBuffer()),
						},
					);
					return found
						? c.body(null, 204)
						: c.json({ error: "Pantry item not found" }, 404);
				},
			)

			.get(
				"/api/pantry/:itemId/photo",
				zValidator("param", ItemParamSchema),
				async (c) => {
					const photo = await getPantryPhoto(
						db,
						c.get("householdId"),
						c.req.valid("param").itemId,
					);
					if (!photo) return c.json({ error: "No photo" }, 404);
					// The page asks for ?v=<when it was set>, so a new photo is a new
					// URL and the cached copy can be kept for good.
					return c.body(photo.data, 200, {
						"Content-Type": photo.contentType,
						"Cache-Control": "private, max-age=31536000, immutable",
					});
				},
			)

			// Delete a pantry item. Its tags ask "What's this?" on the next scan.
			.delete(
				"/api/pantry/:itemId",
				zValidator("param", ItemParamSchema),
				async (c) => {
					const removed = await removePantryItem(
						db,
						c.get("householdId"),
						c.req.valid("param").itemId,
					);
					return removed
						? c.body(null, 204)
						: c.json({ error: "Pantry item not found" }, 404);
				},
			)

			// Anything unexpected: log it, but never leak details to the client.
			// An HTTPException is an answer a middleware chose (bodyLimit's 413), so send it.
			.onError((err, c) => {
				if (err instanceof HTTPException) return err.getResponse();
				console.error(err);
				return c.json({ error: "Internal error" }, 500);
			})
	);
}

export type AppType = ReturnType<typeof createApp>;
