import { Color, DefaultTheme } from "expo-router";
import { DynamicColorIOS } from "react-native";

// Vesta's one colour: the web's deep green, lighter in dark mode so it stays
// readable. Everything else uses iOS's own colours (Color.ios.label and so on),
// which switch between light and dark by themselves.
export const accent = DynamicColorIOS({ light: "#2e6b4b", dark: "#6ccb94" });

// The colours the stacks draw with: titles, back buttons, screen backgrounds.
// A grey page with white cards on it, like the Settings app.
export const navigationTheme = {
	...DefaultTheme,
	colors: {
		primary: accent,
		background: Color.ios.systemGroupedBackground,
		card: Color.ios.systemGroupedBackground,
		text: Color.ios.label,
		border: Color.ios.separator,
		notification: Color.ios.systemRed,
	},
};
