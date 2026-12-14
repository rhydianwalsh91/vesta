import { type SFSymbol, SymbolView } from "expo-symbols";
import { View } from "react-native";

type Icon = [SFSymbol, string];

const OTHER: Icon = ["shippingbox.fill", "#7c8780"];
const ICONS: Record<string, Icon> = {
	produce: ["carrot.fill", "#3a9b5c"],
	bakery: ["basket.fill", "#c98a1b"],
	meat: ["frying.pan.fill", "#d9534f"],
	dairy: ["drop.fill", "#3b82c4"],
	chilled: ["refrigerator.fill", "#2a9db0"],
	frozen: ["snowflake", "#4a9fd6"],
	tins: ["cylinder.fill", "#e07b39"],
	dry: ["laurel.leading", "#a97c50"],
	baking: ["oven.fill", "#d3609a"],
	snacks: ["popcorn.fill", "#8e6bd1"],
	drinks: ["waterbottle.fill", "#1fa392"],
	household: ["bubbles.and.sparkles.fill", "#6574cd"],
	other: OTHER,
	apple: ["leaf.fill", "#d9534f"],
	cherry: ["heart.fill", "#d3609a"],
	beef: ["flame.fill", "#d9534f"],
	fish: ["fish.fill", "#3b82c4"],
	egg: ["oval.portrait.fill", "#c98a1b"],
	sandwich: ["fork.knife", "#a97c50"],
	pizza: ["takeoutbag.and.cup.and.straw.fill", "#e07b39"],
	soup: ["cup.and.heat.waves.fill", "#e07b39"],
	cake: ["birthday.cake.fill", "#d3609a"],
	cookie: ["seal.fill", "#a97c50"],
	candy: ["party.popper.fill", "#8e6bd1"],
	iceCream: ["cone.fill", "#4a9fd6"],
	coffee: ["cup.and.saucer.fill", "#a97c50"],
	wine: ["wineglass.fill", "#d3609a"],
	beer: ["mug.fill", "#c98a1b"],
	baby: ["stroller.fill", "#2a9db0"],
	pet: ["pawprint.fill", "#8e6bd1"],
	pharmacy: ["pills.fill", "#1fa392"],
	garden: ["tree.fill", "#3a9b5c"],
	clothes: ["tshirt.fill", "#6574cd"],
};

// Every icon, for a picker.
export const AISLE_ICONS = Object.keys(ICONS);
// An icon's symbol and colour, for drawing it in SwiftUI.
export const aisleSymbol = (icon: string): Icon => ICONS[icon] ?? OTHER;

export function AisleIcon({
	icon,
	size = 32,
}: {
	icon: string;
	size?: number;
}) {
	const [name, hue] = ICONS[icon] ?? OTHER;
	return (
		<View
			style={{
				width: size,
				height: size,
				borderRadius: size * 0.28,
				borderCurve: "continuous",
				backgroundColor: `${hue}29`,
				alignItems: "center",
				justifyContent: "center",
			}}
		>
			<SymbolView name={name} tintColor={hue} size={size * 0.56} />
		</View>
	);
}
