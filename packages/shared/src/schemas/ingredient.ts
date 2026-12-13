import { z } from "zod";

// An aisle's id: one of the defaults ("dairy") or a Mongo id for one you added.
// Whether the household has that aisle is checked against its settings.
export const CategorySchema = z.string().min(1).max(40);

export const IngredientSchema = z.object({
	id: z.string(),
	householdId: z.string(),
	name: z.string(),
	aliases: z.array(z.string()),
	category: CategorySchema,
	baseUnit: z.string(),
	schemaVersion: z.literal(1),
});

export const UpdateIngredientInputSchema = z.object({
	category: CategorySchema,
});

// Settings → Aisles: every aisle, in shop order. A new one has no id yet.
export const AislesInputSchema = z
	.array(
		z.object({
			id: CategorySchema.optional(),
			name: z.string().trim().min(1).max(40),
			icon: z.string().max(40).optional(),
		}),
	)
	.max(50)
	.refine((aisles) => {
		const ids = aisles.flatMap((a) => (a.id ? [a.id] : []));
		return new Set(ids).size === ids.length;
	}, "Each aisle once");

export type Ingredient = z.infer<typeof IngredientSchema>;
export type UpdateIngredientInput = z.infer<typeof UpdateIngredientInputSchema>;
export type AislesInput = z.infer<typeof AislesInputSchema>;
