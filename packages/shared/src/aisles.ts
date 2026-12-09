// No zod in this file on purpose: the web app imports it, and anything that
// imports zod would pull all of zod into the browser bundle.

// Aisles in the order you walk the shop: the shopping list is sorted by this order.
// ponytail: fixed in code. Move it into the settings doc (milestone 2) if your shop's layout differs.
export const AISLES = [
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
] as const;

export type Category = (typeof AISLES)[number];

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
