import { z } from "zod";
import { AISLES } from "../aisles.js";

// Built from the plain list in aisles.ts, so there's one source of truth.
export const CategorySchema = z.enum(AISLES);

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

export type Ingredient = z.infer<typeof IngredientSchema>;
export type UpdateIngredientInput = z.infer<typeof UpdateIngredientInputSchema>;
