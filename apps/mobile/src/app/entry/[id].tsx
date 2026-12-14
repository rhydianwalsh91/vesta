import { Host, Stepper } from "@expo/ui/swift-ui";
import { useQuery } from "@tanstack/react-query";
import type { ListEntry } from "@vesta/shared";
import * as Haptics from "expo-haptics";
import { Color, router, useLocalSearchParams } from "expo-router";
import { StyleSheet, Text, View } from "react-native";
import { pantryQuery, shoppingQuery } from "../../queries";
import { AisleIcon, Button, FormCard, FormRow, MenuRow } from "../../ui";
import { useAisles } from "../../useAisles";
import { addToPantry, useEntryActions } from "../../useEntryActions";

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

			<FormCard>
				<FormRow>
					<Host matchContents={{ vertical: true }} style={styles.grow}>
						<Stepper
							label={`Quantity: ${entry.qty}${entry.unit ? ` ${entry.unit}` : ""}`}
							value={entry.qty}
							min={1}
							max={99}
							onValueChange={(qty) => patch({ qty })}
						/>
					</Host>
				</FormRow>
				<MenuRow
					label="Aisle"
					value={entry.category}
					options={aisles.map((a): [string, string] => [a.id, a.name])}
					onChange={setAisle}
				/>
			</FormCard>

			{change.isError && (
				<Text style={styles.error}>Couldn't save that. Try again.</Text>
			)}
			{kept ? (
				<Button
					label="Restocked"
					primary
					onPress={andClose(() => {
						Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
						restock();
					})}
				/>
			) : (
				<Button
					label="Add to pantry"
					primary
					onPress={() => addToPantry(entry.name)}
				/>
			)}
			<Button label="Remove from list" destructive onPress={andClose(remove)} />
		</View>
	);
}

const styles = StyleSheet.create({
	sheet: { padding: 20, paddingTop: 28, gap: 16 },
	title: { flexDirection: "row", alignItems: "center", gap: 14 },
	titleText: { flex: 1 },
	name: { fontSize: 28, fontWeight: "bold", color: Color.ios.label },
	sub: { fontSize: 15, color: Color.ios.secondaryLabel },
	grow: { flex: 1 },
	error: { marginLeft: 4, fontSize: 15, color: Color.ios.systemRed },
	gone: { marginTop: 48, textAlign: "center", color: Color.ios.secondaryLabel },
});
