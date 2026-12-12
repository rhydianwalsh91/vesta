import { z } from "zod";
import { PantryItemInputSchema, PantryItemSchema } from "./pantry.js";

// The digits under a product's barcode: EAN-8, UPC-A (12), EAN-13 or GTIN-14.
export const BarcodeSchema = z.string().regex(/^\d{8,14}$/);

// What a barcode database says a product is. Volunteers fill these databases
// in, so any field may be missing. categories are plain English, most general
// first ("legumes", ..., "baked beans in tomato sauce").
export const ProductSchema = z.object({
	barcode: BarcodeSchema,
	name: z.string().optional(),
	genericName: z.string().optional(),
	brand: z.string().optional(),
	categories: z.array(z.string()),
	imageUrl: z.string().optional(),
});

export const BarcodeScanSchema = z.discriminatedUnion("result", [
	// One of your items already has this barcode.
	z.object({ result: z.literal("known"), item: PantryItemSchema }),
	// First time: what the database says (null if it doesn't know), your item
	// that looks like a match, and a name to start from for a new one.
	z.object({
		result: z.literal("unknown"),
		barcode: BarcodeSchema,
		product: ProductSchema.nullable(),
		suggestedItemId: z.string().optional(),
		suggestedName: z.string(),
	}),
]);

// Saying what an unknown barcode is: one of your items, or a new one.
export const LinkBarcodeInputSchema = z.union([
	z.object({ itemId: z.string().regex(/^[0-9a-f]{24}$/) }),
	PantryItemInputSchema,
]);

export type Product = z.infer<typeof ProductSchema>;
export type BarcodeScan = z.infer<typeof BarcodeScanSchema>;
export type LinkBarcodeInput = z.infer<typeof LinkBarcodeInputSchema>;
