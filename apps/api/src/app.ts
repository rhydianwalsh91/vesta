import { zValidator } from "@hono/zod-validator";
import {
	addManualEntry,
	addPantryItem,
	assignTag,
	clearChecked,
	createTag,
	getList,
	getPantry,
	removeEntry,
	removePantryItem,
	scan,
	setIngredientCategory,
	TagAlreadyAssignedError,
	updateEntry,
} from "@vesta/core";
import {
	AddEntryInputSchema,
	PantryItemInputSchema,
	TagIdSchema,
	tagUrl,
	UpdateEntryInputSchema,
	UpdateIngredientInputSchema,
} from "@vesta/shared";
import { Hono } from "hono";
import type { Db } from "mongodb";
import { z } from "zod";

const EntryParamSchema = z.object({ entryId: z.string().min(1) });
// A Mongo id: 24 hex characters. Anything else would make new ObjectId() throw (a 500).
const ObjectIdSchema = z.string().regex(/^[0-9a-f]{24}$/);

export type Auth = { householdId: string; userId: string };

// Routes are chained so the return type records every route; the web app's
// typed client (hono/client) is built from AppType.
export function createApp(db: Db, auth: Auth) {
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

			// Type an item into the pantry. It comes with an earmarked tag to write later.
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

			// Done shopping: remove everything ticked.
			.delete("/api/shopping/checked", async (c) => {
				await clearChecked(db, c.get("householdId"));
				return c.body(null, 204);
			})

			// Move an ingredient to another aisle. Every list entry for it moves too.
			.patch(
				"/api/ingredients/:ingredientId",
				zValidator("param", z.object({ ingredientId: ObjectIdSchema })),
				zValidator("json", UpdateIngredientInputSchema),
				async (c) => {
					const found = await setIngredientCategory(
						db,
						c.get("householdId"),
						c.req.valid("param").ingredientId,
						c.req.valid("json").category,
					);
					return found
						? c.body(null, 204)
						: c.json({ error: "Ingredient not found" }, 404);
				},
			)

			// Delete a pantry item. Its tags ask "What's this?" on the next scan.
			.delete(
				"/api/pantry/:itemId",
				zValidator("param", z.object({ itemId: ObjectIdSchema })),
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
			.onError((err, c) => {
				console.error(err);
				return c.json({ error: "Internal error" }, 500);
			})
	);
}

export type AppType = ReturnType<typeof createApp>;
