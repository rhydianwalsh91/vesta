import { Host, Picker, Text as SwiftUIText } from "@expo/ui/swift-ui";
import { pickerStyle, tag } from "@expo/ui/swift-ui/modifiers";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type { PantryEntry, PantryStatus } from "@vesta/shared";
import { Color, useLocalSearchParams } from "expo-router";
import {
	ActivityIndicator,
	ScrollView,
	StyleSheet,
	Text,
	View,
} from "react-native";
import { AisleIcon } from "../../AisleIcon";
import { client } from "../../api";
import { pantryQuery, shoppingQuery } from "../../queries";
import { useAisles } from "../../useAisles";

const LEFT: Record<PantryStatus, string> = {
	in: "Plenty",
	low: "Low",
	out: "Out",
};
// Regular things go on the list when they're low, occasional ones only when out.
const USE = { regular: "Regularly", occasional: "Now and then" };
type Use = keyof typeof USE;

// One pantry item, in a sheet over the pantry. It reads the pantry's cache, so
// it opens instantly and shows each change as soon as the pantry reloads.
export default function ItemScreen() {
	const { id } = useLocalSearchParams<{ id: string }>();
	const { data: items, isPending } = useQuery(pantryQuery);
	const item = items?.find((i) => i.id === id);

	if (!item) {
		return isPending ? (
			<ActivityIndicator style={styles.gone} />
		) : (
			<Text style={styles.gone}>This isn't in the pantry any more.</Text>
		);
	}
	return <ItemDetails item={item} />;
}

function ItemDetails({ item }: { item: PantryEntry }) {
	const queryClient = useQueryClient();
	const { iconOf, nameOf } = useAisles();
	const change = useMutation({
		mutationFn: async (json: { status?: PantryStatus; regular?: boolean }) => {
			const res = await client.api.pantry[":itemId"].$patch({
				param: { itemId: item.id },
				json,
			});
			if (!res.ok) throw new Error(`Saving ${item.name} failed: ${res.status}`);
		},
		// Settled, not success: a failed save reloads too, undoing what the sheet
		// showed. The list too, as low or out can add the item to it.
		onSettled: () =>
			Promise.all([
				queryClient.invalidateQueries(pantryQuery),
				queryClient.invalidateQueries(shoppingQuery),
			]),
	});
	// Shows the change at once, then saves it.
	const patch = (json: { status?: PantryStatus; regular?: boolean }) => {
		queryClient.setQueryData(pantryQuery.queryKey, (items) =>
			items?.map((i) => (i.id === item.id ? { ...i, ...json } : i)),
		);
		change.mutate(json);
	};
	const regular = item.regular !== false;

	return (
		<ScrollView contentContainerStyle={styles.sheet}>
			<View style={styles.title}>
				<AisleIcon icon={iconOf(item.category)} size={48} />
				<View style={styles.titleText}>
					<Text style={styles.name}>{item.name}</Text>
					<Text style={styles.sub}>
						{item.locationName ?? "No location"} · {nameOf(item.category)}
					</Text>
				</View>
			</View>

			<View style={styles.section}>
				<Text style={styles.header}>How much is left</Text>
				<Host matchContents={{ vertical: true }}>
					<Picker
						selection={item.status}
						onSelectionChange={(status) => patch({ status })}
						modifiers={[pickerStyle("segmented")]}
					>
						{(Object.keys(LEFT) as PantryStatus[]).map((value) => (
							<SwiftUIText key={value} modifiers={[tag(value)]}>
								{LEFT[value]}
							</SwiftUIText>
						))}
					</Picker>
				</Host>
			</View>

			<View style={styles.section}>
				<Text style={styles.header}>How often you use it</Text>
				<Host matchContents={{ vertical: true }}>
					<Picker
						selection={regular ? "regular" : "occasional"}
						onSelectionChange={(use: Use) =>
							patch({ regular: use === "regular" })
						}
						modifiers={[pickerStyle("segmented")]}
					>
						{(Object.keys(USE) as Use[]).map((value) => (
							<SwiftUIText key={value} modifiers={[tag(value)]}>
								{USE[value]}
							</SwiftUIText>
						))}
					</Picker>
				</Host>
				<Text style={styles.footnote}>
					{regular
						? "Goes on the shopping list when it's low."
						: "Goes on the shopping list only when it's out."}
				</Text>
			</View>

			{change.isError && (
				<Text style={styles.error}>Couldn't save that. Try again.</Text>
			)}
			<Text style={styles.footnote}>
				Added{" "}
				{new Date(item.addedAt).toLocaleDateString(undefined, {
					dateStyle: "long",
				})}
			</Text>
		</ScrollView>
	);
}

const styles = StyleSheet.create({
	sheet: { padding: 20, paddingTop: 28, gap: 24 },
	title: { flexDirection: "row", alignItems: "center", gap: 14 },
	titleText: { flex: 1 },
	name: { fontSize: 28, fontWeight: "bold", color: Color.ios.label },
	sub: { fontSize: 15, color: Color.ios.secondaryLabel },
	section: { gap: 8 },
	header: {
		marginLeft: 4,
		fontSize: 13,
		textTransform: "uppercase",
		color: Color.ios.secondaryLabel,
	},
	footnote: { marginLeft: 4, fontSize: 13, color: Color.ios.secondaryLabel },
	error: { marginLeft: 4, fontSize: 15, color: Color.ios.systemRed },
	gone: { marginTop: 48, textAlign: "center", color: Color.ios.secondaryLabel },
});
