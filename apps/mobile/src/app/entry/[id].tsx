import { Host, Picker, Stepper, Text as SwiftUIText } from "@expo/ui/swift-ui";
import { pickerStyle, tag, tint } from "@expo/ui/swift-ui/modifiers";
import { useQuery } from "@tanstack/react-query";
import type { ListEntry } from "@vesta/shared";
import * as Haptics from "expo-haptics";
import { Color, router, useLocalSearchParams } from "expo-router";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { AisleIcon } from "../../AisleIcon";
import { pantryQuery, shoppingQuery } from "../../queries";
import { accent, card, onAccent } from "../../theme";
import { useAisles } from "../../useAisles";
import { useEntryActions } from "../../useEntryActions";

// One shopping list entry, in a small sheet: how many, which aisle, and
// Restocked or Remove. Opened from a row's long-press menu.
export default function EntryScreen() {
	const { id } = useLocalSearchParams<{ id: string }>();
	const { data: entries } = useQuery(shoppingQuery);
	const entry = entries?.find((e) => e.id === id);
	return entry ? (
		<EntryDetails entry={entry} />
	) : (
		<Text style={styles.gone}>This isn't on the list any more.</Text>
	);
}

function EntryDetails({ entry }: { entry: ListEntry }) {
	const { change, patch, remove, restock, setAisle } = useEntryActions(entry);
	const { aisles, iconOf } = useAisles();
	const { data: items } = useQuery(pantryQuery);
	const kept = items?.find((i) => i.ingredientId === entry.ingredientId);
	// Both take it off the list, so the sheet closes with it.
	const andClose = (action: () => void) => () => {
		action();
		router.back();
	};

	return (
		<View style={styles.sheet}>
			<View style={styles.title}>
				<AisleIcon icon={iconOf(entry.category)} size={48} />
				<View style={styles.titleText}>
					<Text style={styles.name}>{entry.name}</Text>
					<Text style={styles.sub}>
						{kept
							? `Pantry${kept.locationName ? ` · ${kept.locationName}` : ""}`
							: "A one-off, not kept in the pantry"}
					</Text>
				</View>
			</View>

			<View style={styles.card}>
				<View style={styles.row}>
					<Host matchContents={{ vertical: true }} style={styles.grow}>
						<Stepper
							label={`Quantity: ${entry.qty}${entry.unit ? ` ${entry.unit}` : ""}`}
							value={entry.qty}
							min={1}
							max={99}
							onValueChange={(qty) => patch({ qty })}
						/>
					</Host>
				</View>
				<View style={styles.line} />
				<View style={styles.row}>
					<Text style={styles.rowLabel}>Aisle</Text>
					<Host matchContents alignment="trailing">
						<Picker
							selection={entry.category}
							onSelectionChange={setAisle}
							modifiers={[pickerStyle("menu"), tint(accent)]}
						>
							{aisles.map((aisle) => (
								<SwiftUIText key={aisle.id} modifiers={[tag(aisle.id)]}>
									{aisle.name}
								</SwiftUIText>
							))}
						</Picker>
					</Host>
				</View>
			</View>

			{change.isError && (
				<Text style={styles.error}>Couldn't save that. Try again.</Text>
			)}
			{/* One-offs get Add to pantry here once the Add sheet exists (Phase 4). */}
			{kept && (
				<Button
					label="Restocked"
					primary
					onPress={andClose(() => {
						Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
						restock();
					})}
				/>
			)}
			<Button label="Remove from list" destructive onPress={andClose(remove)} />
		</View>
	);
}

function Button({
	label,
	primary,
	destructive,
	onPress,
}: {
	label: string;
	primary?: boolean;
	destructive?: boolean;
	onPress: () => void;
}) {
	return (
		<Pressable
			accessibilityRole="button"
			onPress={onPress}
			style={({ pressed }) => [
				styles.button,
				primary && styles.primary,
				pressed && styles.pressed,
			]}
		>
			<Text
				style={[
					styles.buttonText,
					primary && styles.primaryText,
					destructive && styles.destructive,
				]}
			>
				{label}
			</Text>
		</Pressable>
	);
}

const styles = StyleSheet.create({
	sheet: { padding: 20, paddingTop: 28, gap: 16 },
	title: { flexDirection: "row", alignItems: "center", gap: 14 },
	titleText: { flex: 1 },
	name: { fontSize: 28, fontWeight: "bold", color: Color.ios.label },
	sub: { fontSize: 15, color: Color.ios.secondaryLabel },
	card: {
		paddingLeft: 16,
		borderRadius: 16,
		borderCurve: "continuous",
		backgroundColor: card,
	},
	row: {
		flexDirection: "row",
		alignItems: "center",
		minHeight: 48,
		paddingRight: 12,
	},
	grow: { flex: 1 },
	rowLabel: { flex: 1, fontSize: 17, color: Color.ios.label },
	line: {
		height: StyleSheet.hairlineWidth,
		backgroundColor: Color.ios.separator,
	},
	button: {
		alignItems: "center",
		justifyContent: "center",
		minHeight: 50,
		borderRadius: 16,
		borderCurve: "continuous",
		backgroundColor: card,
	},
	primary: { backgroundColor: accent },
	buttonText: { fontSize: 17, fontWeight: "600", color: accent },
	primaryText: { color: onAccent },
	destructive: { color: Color.ios.systemRed },
	pressed: { opacity: 0.6 },
	error: { marginLeft: 4, fontSize: 15, color: Color.ios.systemRed },
	gone: { marginTop: 48, textAlign: "center", color: Color.ios.secondaryLabel },
});
