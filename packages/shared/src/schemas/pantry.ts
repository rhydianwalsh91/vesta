import { z } from "zod";

export const PantryStatusSchema = z.enum(["in", "low", "out"]);

export const PantryItemSchema = z.object({
	id: z.string(),
	householdId: z.string(),
	ingredientId: z.string(),
	name: z.string(),
	location: z.string().optional(),
	status: PantryStatusSchema,
	schemaVersion: z.literal(1),
});

// A new pantry item, typed on the pantry page or on a new tag's scan.
export const PantryItemInputSchema = z.object({
	name: z.string().trim().min(1),
	location: z.string().trim().min(1).optional(),
});

export type PantryStatus = z.infer<typeof PantryStatusSchema>;
export type PantryItem = z.infer<typeof PantryItemSchema>;
export type PantryItemInput = z.infer<typeof PantryItemInputSchema>;
// An item as the pantry page shows it: with its earmarked tag, if it has one.
export type PantryEntry = PantryItem & { earmarkedTagId?: string };
