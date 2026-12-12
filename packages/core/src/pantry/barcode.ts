import type {
	BarcodeScan,
	LinkBarcodeInput,
	PantryItem,
	Product,
} from "@vesta/shared";
import { type Db, ObjectId } from "mongodb";
import { lookupBarcode } from "../barcode/lookup.js";
import { collections, type PantryItemDoc } from "../db.js";
import { insertPantryItem } from "./add.js";

const toItem = ({ _id, ...rest }: PantryItemDoc): PantryItem => ({
	id: _id.toHexString(),
	...rest,
});

// A scanned barcode. One of your items has it: that's the item, and nothing
// is looked up. Otherwise ask the barcode databases what it is, and suggest
// what to call it.
export async function scanBarcode(
	db: Db,
	householdId: string,
	barcode: string,
	lookup: typeof lookupBarcode = lookupBarcode,
): Promise<BarcodeScan> {
	const c = collections(db);
	const known = await c.pantryItems.findOne({ householdId, barcodes: barcode });
	if (known) return { result: "known", item: toItem(known) };

	const [product, items] = await Promise.all([
		// Down or slow? You can still say what it is.
		lookup(barcode).catch((err) => {
			console.error(`Looking up ${barcode} failed:`, err);
			return null;
		}),
		c.pantryItems.find({ householdId }, { projection: { name: 1 } }).toArray(),
	]);
	const match = product ? suggestItem(product, items) : undefined;
	return {
		result: "unknown",
		barcode,
		product,
		...(match && { suggestedItemId: match._id.toHexString() }),
		// The database's own generic name is the best start ("Baked beans in
		// tomato sauce"): you trim it to what you'd write on a list.
		suggestedName: product?.genericName ?? product?.name ?? "",
	};
}

// Your item whose name appears in what the database says the product is:
// "Baked beans" in "Baked beans in tomato sauce", "Toothpaste" in the
// "toothpastes" category. The longest name wins, so "Baked beans" beats "Beans".
// ponytail: plain text matching, no LLM. Add one (milestone 5's generate())
// if it guesses wrong too often.
export function suggestItem<T extends { name: string }>(
	product: Product,
	items: T[],
): T | undefined {
	const about = [product.name, product.genericName, ...product.categories]
		.join(" | ")
		.toLowerCase();
	const literal = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
	return items
		.filter((i) =>
			new RegExp(`\\b${literal(i.name.toLowerCase())}`).test(about),
		)
		.sort((a, b) => b.name.length - a.name.length)[0];
}

// Says what an unknown barcode is: one of your items, or a new one. A barcode
// means one item, so it moves off any other. Null if the item isn't yours.
export async function linkBarcode(
	db: Db,
	householdId: string,
	barcode: string,
	input: LinkBarcodeInput,
): Promise<PantryItem | null> {
	const c = collections(db);
	// Off whichever item had it before.
	const release = () =>
		c.pantryItems.updateMany(
			{ householdId, barcodes: barcode },
			{ $pull: { barcodes: barcode } },
		);

	if (!("itemId" in input)) {
		await release();
		return toItem(await insertPantryItem(db, householdId, input, barcode));
	}
	const _id = new ObjectId(input.itemId);
	if (!(await c.pantryItems.findOne({ _id, householdId }))) return null;
	await release();
	const item = await c.pantryItems.findOneAndUpdate(
		{ _id, householdId },
		{ $addToSet: { barcodes: barcode } },
		{ returnDocument: "after" },
	);
	return item && toItem(item);
}
