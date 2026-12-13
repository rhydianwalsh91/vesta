import { useQuery } from "@tanstack/react-query";
import type { PantryEntry } from "@vesta/shared";
import { Color, Stack } from "expo-router";
import { SymbolView } from "expo-symbols";
import { useState } from "react";
import {
	ActivityIndicator,
	SectionList,
	StyleSheet,
	Text,
	View,
} from "react-native";
import { AisleIcon } from "../../../AisleIcon";
import { pantryQuery } from "../../../queries";
import { card } from "../../../theme";
import { useAisles } from "../../../useAisles";

// One section per location, A to Z with No location last; items A to Z.
function byLocation(items: PantryEntry[]) {
	const sections = new Map<
		string,
		{ key: string; title: string; data: PantryEntry[] }
	>();
	const sorted = [...items].sort((a, b) => a.name.localeCompare(b.name));
	for (const item of sorted) {
		const key = item.locationId ?? "none";
		const title = item.locationName ?? "No location";
		const section = sections.get(key) ?? { key, title, data: [] };
		section.data.push(item);
		sections.set(key, section);
	}
	return [...sections.values()].sort(
		(a, b) =>
			Number(a.key === "none") - Number(b.key === "none") ||
			a.title.localeCompare(b.title),
	);
}

export default function PantryScreen() {
	const { data: items, isPending, isError } = useQuery(pantryQuery);
	const { iconOf } = useAisles();
	const [query, setQuery] = useState("");
	const words = query.trim().toLocaleLowerCase();
	const shown = (items ?? []).filter((item) =>
		item.name.toLocaleLowerCase().includes(words),
	);

	return (
		<>
			<Stack.SearchBar
				placeholder="Search"
				// Filter the list as you type, rather than dimming it.
				obscureBackground={false}
				onChangeText={(e) => setQuery(e.nativeEvent.text)}
				onCancelButtonPress={() => setQuery("")}
			/>
			<SectionList
				contentInsetAdjustmentBehavior="automatic"
				contentContainerStyle={styles.list}
				sections={byLocation(shown)}
				keyExtractor={(item) => item.id}
				stickySectionHeadersEnabled={false}
				renderSectionHeader={({ section }) => (
					<Text style={styles.header}>{section.title}</Text>
				)}
				renderItem={({ item, index, section }) => (
					<Row
						item={item}
						icon={iconOf(item.category)}
						first={index === 0}
						last={index === section.data.length - 1}
					/>
				)}
				ItemSeparatorComponent={Separator}
				ListEmptyComponent={
					isPending ? (
						<ActivityIndicator style={styles.empty} />
					) : (
						<Text style={styles.empty}>
							{isError
								? "Couldn't load the pantry."
								: items.length === 0
									? "Nothing in the pantry yet."
									: "Nothing matches."}
						</Text>
					)
				}
			/>
		</>
	);
}

function Row({
	item,
	icon,
	first,
	last,
}: {
	item: PantryEntry;
	icon: string;
	first: boolean;
	last: boolean;
}) {
	return (
		<View style={[styles.row, first && styles.first, last && styles.last]}>
			<AisleIcon icon={icon} />
			<Text style={styles.name} numberOfLines={1}>
				{item.name}
			</Text>
			{item.status === "low" && <Text style={styles.low}>Low</Text>}
			{item.status === "out" && <Text style={styles.out}>Out</Text>}
			<SymbolView
				name="chevron.right"
				tintColor={Color.ios.tertiaryLabel}
				size={14}
				weight="semibold"
			/>
		</View>
	);
}

// A hairline between rows, starting after the icon like iOS's own lists.
function Separator() {
	return (
		<View style={styles.separator}>
			<View style={styles.line} />
		</View>
	);
}

const styles = StyleSheet.create({
	list: { paddingBottom: 32 },
	header: {
		marginHorizontal: 32,
		marginTop: 24,
		marginBottom: 8,
		fontSize: 13,
		textTransform: "uppercase",
		color: Color.ios.secondaryLabel,
	},
	row: {
		flexDirection: "row",
		alignItems: "center",
		gap: 12,
		minHeight: 52,
		marginHorizontal: 16,
		paddingHorizontal: 16,
		paddingVertical: 10,
		backgroundColor: card,
	},
	first: {
		borderTopLeftRadius: 16,
		borderTopRightRadius: 16,
		borderCurve: "continuous",
	},
	last: {
		borderBottomLeftRadius: 16,
		borderBottomRightRadius: 16,
		borderCurve: "continuous",
	},
	name: { flex: 1, fontSize: 17, color: Color.ios.label },
	low: { fontSize: 15, fontWeight: "600", color: Color.ios.systemOrange },
	out: { fontSize: 15, fontWeight: "600", color: Color.ios.systemRed },
	separator: { marginHorizontal: 16, paddingLeft: 60, backgroundColor: card },
	line: {
		height: StyleSheet.hairlineWidth,
		backgroundColor: Color.ios.separator,
	},
	empty: {
		marginTop: 48,
		textAlign: "center",
		color: Color.ios.secondaryLabel,
	},
});
