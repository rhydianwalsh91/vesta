import { z } from "zod";

// Aisles in the order you walk the shop: the shopping list is sorted by this order.
// ponytail: fixed in code. Move it into the settings doc (milestone 2) if your shop's layout differs.
export const CategorySchema = z.enum([
	"produce",
	"bakery",
	"meat",
	"dairy",
	"chilled",
	"frozen",
	"tins",
	"dry",
	"baking",
	"snacks",
	"drinks",
	"household",
	"other",
]);

export type Category = z.infer<typeof CategorySchema>;

export const CATEGORY_LABELS: Record<Category, string> = {
	produce: "Fruit & veg",
	bakery: "Bakery",
	meat: "Meat & fish",
	dairy: "Milk, cheese & eggs",
	chilled: "Chilled",
	frozen: "Frozen",
	tins: "Tins & jars",
	dry: "Pasta, rice & cereal",
	baking: "Baking, herbs & spices",
	snacks: "Snacks & sweets",
	drinks: "Drinks",
	household: "Household",
	other: "Other",
};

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
