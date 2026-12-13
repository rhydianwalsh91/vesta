import { Color, DefaultTheme } from "expo-router";
import { DynamicColorIOS } from "react-native";

// Vesta's own colours; everything else is iOS's (Color.ios.label and so on).
export const accent = DynamicColorIOS({ light: "#2e6b4b", dark: "#6ccb94" });
// The page and the cards on it: green-tinted, deep green in dark mode.
export const page = DynamicColorIOS({ light: "#f5f6f3", dark: "#0f1d16" });
export const card = DynamicColorIOS({ light: "#ffffff", dark: "#1b2d23" });

export const navigationTheme = {
	...DefaultTheme,
	colors: {
		primary: accent,
		background: page,
		card: page,
		text: Color.ios.label,
		border: Color.ios.separator,
		notification: Color.ios.systemRed,
	},
};
