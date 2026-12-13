import {
	Apple,
	Baby,
	Beef,
	Beer,
	Cake,
	CakeSlice,
	Can,
	Candy,
	Carrot,
	Cherry,
	Coffee,
	Cookie,
	Croissant,
	CupSoda,
	Drumstick,
	Egg,
	Fish,
	Flower2,
	IceCreamCone,
	type LucideIcon,
	Milk,
	Package,
	PawPrint,
	Pill,
	Pizza,
	Popcorn,
	Refrigerator,
	Sandwich,
	Shirt,
	Snowflake,
	Soup,
	SprayCan,
	Wheat,
	Wine,
} from "lucide-react";
import type { CSSProperties } from "react";
import styles from "./AisleIcon.module.css";

// The icons an aisle can have: one Lucide icon (lucide.dev) and one colour
// each. The first ones are named after the default aisle that uses them, so an
// aisle with no icon of its own shows its id's. The colours sit mid-way, so
// the icon clears 3:1 on both the light and the dark surface.
const ICONS: Record<string, [LucideIcon, string]> = {
	produce: [Carrot, "#3a9b5c"],
	bakery: [Croissant, "#c98a1b"],
	meat: [Drumstick, "#d9534f"],
	dairy: [Milk, "#3b82c4"],
	chilled: [Refrigerator, "#2a9db0"],
	frozen: [Snowflake, "#4a9fd6"],
	tins: [Can, "#e07b39"],
	dry: [Wheat, "#a97c50"],
	baking: [CakeSlice, "#d3609a"],
	snacks: [Popcorn, "#8e6bd1"],
	drinks: [CupSoda, "#1fa392"],
	household: [SprayCan, "#6574cd"],
	other: [Package, "#7c8780"],
	apple: [Apple, "#d9534f"],
	cherry: [Cherry, "#d3609a"],
	beef: [Beef, "#d9534f"],
	fish: [Fish, "#3b82c4"],
	egg: [Egg, "#c98a1b"],
	sandwich: [Sandwich, "#a97c50"],
	pizza: [Pizza, "#e07b39"],
	soup: [Soup, "#e07b39"],
	cake: [Cake, "#d3609a"],
	cookie: [Cookie, "#a97c50"],
	candy: [Candy, "#8e6bd1"],
	iceCream: [IceCreamCone, "#4a9fd6"],
	coffee: [Coffee, "#a97c50"],
	wine: [Wine, "#d3609a"],
	beer: [Beer, "#c98a1b"],
	baby: [Baby, "#2a9db0"],
	pet: [PawPrint, "#8e6bd1"],
	pharmacy: [Pill, "#1fa392"],
	garden: [Flower2, "#3a9b5c"],
	clothes: [Shirt, "#6574cd"],
};

// Every icon, for a picker.
export const AISLE_ICONS = Object.keys(ICONS);

// What kind of thing an item is, on a tile tinted in its icon's colour.
// icon: a key of ICONS; anything else shows Other's. size: the tile's width
// in px. Lucide hides the icon from screen readers: the item's name next to
// it says what it is.
export function AisleIcon({
	icon,
	size = 32,
}: {
	icon: string;
	size?: number;
}) {
	const [Icon, hue] = ICONS[icon] ?? ICONS.other;
	return (
		<span
			className={styles.tile}
			style={{ "--hue": hue, "--size": `${size}px` } as CSSProperties}
		>
			<Icon size={Math.round(size * 0.56)} />
		</span>
	);
}
