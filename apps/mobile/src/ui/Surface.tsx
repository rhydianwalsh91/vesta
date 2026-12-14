import { GlassView, isLiquidGlassAvailable } from "expo-glass-effect";
import { type ColorValue, View, type ViewProps } from "react-native";
import { card } from "../theme";

// What cards, rows and buttons sit on: Liquid Glass on iOS 26, the solid card
// colour before it. tint: a coloured glass (or that solid colour).
const glass = isLiquidGlassAvailable();

export function Surface({
	tint,
	style,
	...props
}: ViewProps & { tint?: ColorValue }) {
	return glass ? (
		<GlassView
			glassEffectStyle="regular"
			tintColor={tint}
			style={style}
			{...props}
		/>
	) : (
		<View style={[{ backgroundColor: tint ?? card }, style]} {...props} />
	);
}
