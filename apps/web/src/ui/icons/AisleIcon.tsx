import type { Category } from "@vesta/shared";
import {
	CakeSlice,
	Can,
	Carrot,
	Croissant,
	CupSoda,
	Drumstick,
	type LucideIcon,
	Milk,
	Package,
	Popcorn,
	Refrigerator,
	Snowflake,
	SprayCan,
	Wheat,
} from "lucide-react";
import type { CSSProperties } from "react";
import styles from "./AisleIcon.module.css";

// One Lucide icon (lucide.dev) and one colour per aisle. The colours sit
// mid-way, so the icon clears 3:1 on both the light and the dark surface.
const ICONS: Record<Category, [LucideIcon, string]> = {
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
};

// What kind of thing an item is, on a tile tinted in its aisle's colour.
// size: the tile's width in px. Lucide hides the icon from screen readers:
// the item's name next to it says what it is.
export function AisleIcon({
	aisle,
	size = 32,
}: {
	aisle: Category;
	size?: number;
}) {
	const [Icon, hue] = ICONS[aisle];
	return (
		<span
			className={styles.tile}
			style={{ "--hue": hue, "--size": `${size}px` } as CSSProperties}
		>
			<Icon size={Math.round(size * 0.56)} />
		</span>
	);
}
