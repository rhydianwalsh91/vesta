import { Color } from "expo-router";
import { type SFSymbol, SymbolView } from "expo-symbols";
import { Pressable, StyleSheet, Text } from "react-native";
import { accent, onAccent } from "../theme";
import { Surface } from "./Surface";

// A small rounded button for filters and quick picks. selected: green glass.
export function Chip({
	label,
	icon,
	selected = false,
	onPress,
}: {
	label: string;
	icon?: SFSymbol;
	selected?: boolean;
	onPress: () => void;
}) {
	return (
		<Pressable
			accessibilityRole="button"
			accessibilityState={{ selected }}
			onPress={onPress}
			style={({ pressed }) => pressed && styles.pressed}
		>
			<Surface tint={selected ? accent : undefined} style={styles.chip}>
				{icon && (
					<SymbolView
						name={icon}
						tintColor={selected ? onAccent : accent}
						size={14}
						weight="semibold"
					/>
				)}
				<Text style={[styles.text, selected && styles.textOn]}>{label}</Text>
			</Surface>
		</Pressable>
	);
}

const styles = StyleSheet.create({
	chip: {
		flexDirection: "row",
		alignItems: "center",
		gap: 6,
		paddingHorizontal: 14,
		paddingVertical: 7,
		borderRadius: 999,
	},
	text: { fontSize: 15, fontWeight: "500", color: Color.ios.label },
	textOn: { color: onAccent },
	pressed: { opacity: 0.6 },
});
