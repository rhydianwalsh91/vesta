import { z } from "zod";

export const PantryStatusSchema = z.enum(["in", "low", "out"]);

export const PantryItemSchema = z.object({
	id: z.string(),
	householdId: z.string(),
	ingredientId: z.string(),
	name: z.string(),
	locationId: z.string().optional(),
	// Product barcodes that mean this item (any brand, any size). Each barcode
	// belongs to one item per household.
	barcodes: z.array(z.string()).optional(),
	status: PantryStatusSchema,
	// Used regularly: low puts it on the list. Otherwise only out does.
	// Missing means regular, as every item was before there was a choice.
	regular: z.boolean().optional(),
	schemaVersion: z.literal(1),
});

// A location's id: a Mongo id, 24 hex characters.
const LocationIdSchema = z.string().regex(/^[0-9a-f]{24}$/);

// A new pantry item, typed on the pantry page or on a new tag's scan.
export const PantryItemInputSchema = z.object({
	name: z.string().trim().min(1),
	locationId: LocationIdSchema.optional(),
});

// Edited in a pantry item's sheet: how much is left, how often it's used,
// where it's kept ("" clears it).
export const UpdatePantryItemInputSchema = z
	.object({
		status: PantryStatusSchema.optional(),
		regular: z.boolean().optional(),
		locationId: LocationIdSchema.or(z.literal("")).optional(),
	})
	.refine((v) => Object.values(v).some((x) => x !== undefined), {
		message: "Provide status, regular or locationId",
	});

export type PantryStatus = z.infer<typeof PantryStatusSchema>;
export type PantryItem = z.infer<typeof PantryItemSchema>;
export type PantryItemInput = z.infer<typeof PantryItemInputSchema>;
export type UpdatePantryItemInput = z.infer<typeof UpdatePantryItemInputSchema>;
// An item as the pantry page shows it: its earmarked tag (if it has one), its
// location's name, its ingredient's aisle, when it was added, and when its
// photo was set (if it has one).
export type PantryEntry = PantryItem & {
	earmarkedTagId?: string;
	locationName?: string;
	category: string;
	addedAt: string;
	photoAt?: string;
};
