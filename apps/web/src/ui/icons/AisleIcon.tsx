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
import styles from "./AisleIcon.module.css";

// One Lucide icon per aisle (lucide.dev). They're drawn on the same 24px grid
// with the same 2px round stroke as icons.tsx, so the two sets match.
const ICONS: Record<Category, LucideIcon> = {
	produce: Carrot,
	bakery: Croissant,
	meat: Drumstick,
	dairy: Milk,
	chilled: Refrigerator,
	frozen: Snowflake,
	tins: Can,
	dry: Wheat,
	baking: CakeSlice,
	snacks: Popcorn,
	drinks: CupSoda,
	household: SprayCan,
	other: Package,
};

// What kind of thing an item is, on a soft tile. Lucide hides the icon from
// screen readers: the item's name next to it says what it is.
export function AisleIcon({ aisle }: { aisle: Category }) {
	const Icon = ICONS[aisle];
	return (
		<span className={styles.tile}>
			<Icon size={20} />
		</span>
	);
}
