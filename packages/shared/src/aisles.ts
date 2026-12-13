// No zod in this file on purpose: the web app imports it, and anything that
// imports zod would pull all of zod into the browser bundle.

// An aisle: ingredients store its id, so renaming one moves nothing. icon is
// one the web app draws (AisleIcon); without one, a default aisle shows its own.
export type Aisle = { id: string; name: string; icon?: string };

// Where new ingredients go, and those whose aisle was removed. It always stays.
export const OTHER_AISLE = "other";

// The aisles a household starts with, in the order you walk the shop: the
// shopping list is sorted by this order. Settings → Aisles changes them, and
// saves the household's own list.
export const DEFAULT_AISLES: Aisle[] = [
	{ id: "produce", name: "Fruit & veg" },
	{ id: "bakery", name: "Bakery" },
	{ id: "meat", name: "Meat & fish" },
	{ id: "dairy", name: "Milk, cheese & eggs" },
	{ id: "chilled", name: "Chilled" },
	{ id: "frozen", name: "Frozen" },
	{ id: "tins", name: "Tins & jars" },
	{ id: "dry", name: "Pasta, rice & cereal" },
	{ id: "baking", name: "Baking, herbs & spices" },
	{ id: "snacks", name: "Snacks & sweets" },
	{ id: "drinks", name: "Drinks" },
	{ id: "household", name: "Household" },
	{ id: OTHER_AISLE, name: "Other" },
];
