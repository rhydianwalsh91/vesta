import { Color } from "expo-router";
import { type SFSymbol, SymbolView } from "expo-symbols";
import { Pressable, StyleSheet, Text } from "react-native";
import { accent, card, onAccent } from "../theme";

// A sheet's button. With an icon it's a square tile (icon over label) that
// shares a row with others; without one it's full width. primary: solid green.
// destructive: red text.
export function Button({
	label,
	icon,
	primary,
	destructive,
	disabled,
	onPress,
}: {
	label: string;
	icon?: SFSymbol;
	primary?: boolean;
	destructive?: boolean;
	disabled?: boolean;
	onPress: () => void;
}) {
	return (
		<Pressable
			accessibilityRole="button"
			disabled={disabled}
			onPress={onPress}
			style={({ pressed }) => [
				styles.button,
				icon && styles.tile,
				primary && styles.primary,
				(pressed || disabled) && styles.dim,
			]}
		>
			{icon && (
				<SymbolView
					name={icon}
					tintColor={primary ? onAccent : accent}
					size={24}
				/>
			)}
			<Text
				style={[
					styles.label,
					primary && styles.primaryLabel,
					destructive && styles.destructive,
				]}
			>
				{label}
			</Text>
		</Pressable>
	);
}

const styles = StyleSheet.create({
	button: {
		alignItems: "center",
		justifyContent: "center",
		gap: 6,
		minHeight: 50,
		borderRadius: 16,
		borderCurve: "continuous",
		backgroundColor: card,
	},
	tile: { flex: 1, paddingVertical: 14 },
	primary: { backgroundColor: accent },
	dim: { opacity: 0.6 },
	label: { fontSize: 15, fontWeight: "600", color: accent },
	primaryLabel: { color: onAccent },
	destructive: { color: Color.ios.systemRed },
});
