import type { Product } from "@vesta/shared";
import { z } from "zod";

// Open Food Facts runs four barcode databases (food, beauty, household
// products, pet food), and product_type=all asks them all in one call: it
// redirects to whichever has the product. Free, no key. The data is ODbL, so
// credit Open Food Facts wherever it's shown.
// Nothing here knows about the pantry, so a food diary could reuse it.
const OFF_URL = "https://world.openfoodfacts.org/api/v3/product";
const FIELDS = [
	"product_name",
	"product_name_en",
	"generic_name_en",
	"brands",
	"categories_tags",
	"image_front_small_url",
].join(",");

// Only what we read. Missing fields are often "" rather than absent.
const AnswerSchema = z.object({
	product: z
		.object({
			product_name: z.string().optional(),
			product_name_en: z.string().optional(),
			generic_name_en: z.string().optional(),
			brands: z.string().optional(),
			categories_tags: z.array(z.string()).optional(),
			image_front_small_url: z.string().optional(),
		})
		.optional(),
});

const text = (s: string | undefined) => s?.trim() || undefined;

// What the product is, or null when no database knows it (or knows only a
// photo). Throws when Open Food Facts can't be reached.
export async function lookupBarcode(
	barcode: string,
	fetchFn: typeof fetch = fetch,
): Promise<Product | null> {
	const res = await fetchFn(
		`${OFF_URL}/${barcode}?product_type=all&fields=${FIELDS}`,
		{
			// They ask apps to say who they are. No contact details: it's a personal app.
			headers: { "User-Agent": "Vesta/1.0 (personal pantry app)" },
			signal: AbortSignal.timeout(5000),
		},
	);
	if (res.status === 404) return null;
	if (!res.ok) throw new Error(`Open Food Facts answered ${res.status}`);

	const p = AnswerSchema.parse(await res.json()).product ?? {};
	const name = text(p.product_name_en) ?? text(p.product_name);
	const genericName = text(p.generic_name_en);
	if (!name && !genericName) return null;
	// "Colgate,Colgate-Palmolive": the first is the one on the pack.
	const brand = text(p.brands?.split(",")[0]);
	const imageUrl = text(p.image_front_small_url);
	return {
		barcode,
		...(name && { name }),
		...(genericName && { genericName }),
		...(brand && { brand }),
		// "en:baked-beans-in-tomato-sauce" → "baked beans in tomato sauce".
		// Tags in other languages are ones nobody has translated yet: skip them.
		categories: (p.categories_tags ?? [])
			.filter((t) => t.startsWith("en:"))
			.map((t) => t.slice(3).replaceAll("-", " ")),
		...(imageUrl && { imageUrl }),
	};
}
