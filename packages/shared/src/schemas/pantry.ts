import { z } from "zod";
import type { Category } from "../aisles.js";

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

// How much is left, picked on the pantry page.
export const UpdatePantryItemInputSchema = z.object({
	status: PantryStatusSchema,
});

export type PantryStatus = z.infer<typeof PantryStatusSchema>;
export type PantryItem = z.infer<typeof PantryItemSchema>;
export type PantryItemInput = z.infer<typeof PantryItemInputSchema>;
export type UpdatePantryItemInput = z.infer<typeof UpdatePantryItemInputSchema>;
// An item as the pantry page shows it: its earmarked tag (if it has one), its
// ingredient's aisle, when it was added, and when its photo was set (if it has one).
export type PantryEntry = PantryItem & {
	earmarkedTagId?: string;
	category: Category;
	addedAt: string;
	photoAt?: string;
};
