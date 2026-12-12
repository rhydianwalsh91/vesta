import { z } from "zod";
import { LocationSchema } from "./location.js";
import { PantryItemSchema } from "./pantry.js";
import { ShoppingEntrySchema } from "./shopping.js";
import { TagIdSchema } from "./tag.js";

export const ScanResultSchema = z.discriminatedUnion("result", [
	z.object({ result: z.literal("added"), entry: ShoppingEntrySchema }),
	z.object({ result: z.literal("incremented"), entry: ShoppingEntrySchema }),
	z.object({ result: z.literal("unregistered"), tagId: TagIdSchema }),
	// First scan of an earmarked tag: it's on a sticker now. Nothing is added.
	z.object({ result: z.literal("activated"), item: PantryItemSchema }),
	// A location's tag: what's kept there. Nothing is added until you pick one.
	z.object({
		result: z.literal("location"),
		tagId: TagIdSchema,
		location: LocationSchema,
		items: z.array(PantryItemSchema),
	}),
]);

export type ScanResult = z.infer<typeof ScanResultSchema>;
