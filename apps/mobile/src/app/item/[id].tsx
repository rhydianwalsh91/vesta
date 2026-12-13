import { useQuery } from "@tanstack/react-query";
import { Color, useLocalSearchParams } from "expo-router";
import {
	ActivityIndicator,
	ScrollView,
	StyleSheet,
	Text,
	View,
} from "react-native";
import { AisleIcon } from "../../AisleIcon";
import { pantryQuery } from "../../queries";
import { useAisles } from "../../useAisles";

// One pantry item, in a sheet over the pantry. It reads the pantry's cache, so
// it opens instantly and shows each change as soon as the pantry reloads.
export default function ItemScreen() {
	const { id } = useLocalSearchParams<{ id: string }>();
	const { data: items, isPending } = useQuery(pantryQuery);
	const { iconOf, nameOf } = useAisles();
	const item = items?.find((i) => i.id === id);

	if (!item) {
		return isPending ? (
			<ActivityIndicator style={styles.gone} />
		) : (
			<Text style={styles.gone}>This isn't in the pantry any more.</Text>
		);
	}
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
			<Text style={styles.added}>
				Added{" "}
				{new Date(item.addedAt).toLocaleDateString(undefined, {
					dateStyle: "long",
				})}
			</Text>
		</ScrollView>
	);
}

const styles = StyleSheet.create({
	sheet: { padding: 20, paddingTop: 28, gap: 20 },
	title: { flexDirection: "row", alignItems: "center", gap: 14 },
	titleText: { flex: 1 },
	name: { fontSize: 28, fontWeight: "bold", color: Color.ios.label },
	sub: { fontSize: 15, color: Color.ios.secondaryLabel },
	added: { fontSize: 13, color: Color.ios.secondaryLabel },
	gone: { marginTop: 48, textAlign: "center", color: Color.ios.secondaryLabel },
});
