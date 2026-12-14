import { useQuery } from "@tanstack/react-query";
import { Color, router, Stack } from "expo-router";
import { type SFSymbol, SymbolView } from "expo-symbols";
import {
	type ColorValue,
	ScrollView,
	StyleSheet,
	Text,
	View,
} from "react-native";
import { pantryQuery, shoppingQuery } from "../../../queries";
import { accent } from "../../../theme";
import { Surface } from "../../../ui";

export default function HomeScreen() {
	const shopping = useQuery(shoppingQuery);
	const pantry = useQuery(pantryQuery);

	return (
		<>
			<Stack.Toolbar placement="right">
				<Stack.Toolbar.Button
					icon="gearshape"
					accessibilityLabel="Settings"
					onPress={() => router.push("/settings")}
				/>
			</Stack.Toolbar>
			<ScrollView
				contentInsetAdjustmentBehavior="automatic"
				contentContainerStyle={styles.page}
			>
				{(shopping.isError || pantry.isError) && (
					<Text style={styles.error}>
						Couldn't reach the API. Is `pnpm dev` running on your Mac?
					</Text>
				)}
				<View style={styles.tiles}>
					<Tile
						icon="cart.fill"
						tint={accent}
						count={shopping.data?.filter((entry) => !entry.checked).length}
						label="To buy"
					/>
					<Tile
						icon="battery.25percent"
						tint={Color.ios.systemOrange}
						count={pantry.data?.filter((item) => item.status === "low").length}
						label="Running low"
					/>
					<Tile
						icon="xmark.bin.fill"
						tint={Color.ios.systemRed}
						count={pantry.data?.filter((item) => item.status === "out").length}
						label="Run out"
					/>
					<Tile
						icon="archivebox.fill"
						tint={Color.ios.systemGray}
						count={pantry.data?.length}
						label="In the pantry"
					/>
				</View>
			</ScrollView>
		</>
	);
}

// A count, like the Reminders app's lists: a tinted icon, the number, and
// what it counts. A dash until there's a number.
function Tile({
	icon,
	tint,
	count,
	label,
}: {
	icon: SFSymbol;
	tint: ColorValue;
	count?: number;
	label: string;
}) {
	return (
		<Surface style={styles.tile}>
			<View style={styles.tileTop}>
				<View style={[styles.badge, { backgroundColor: tint }]}>
					<SymbolView name={icon} tintColor="white" size={18} />
				</View>
				<Text style={styles.count}>{count ?? "–"}</Text>
			</View>
			<Text style={styles.label}>{label}</Text>
		</Surface>
	);
}

const styles = StyleSheet.create({
	page: { padding: 16 },
	error: { color: Color.ios.systemRed, marginBottom: 12 },
	// A row that wraps: two tiles per line.
	tiles: { flexDirection: "row", flexWrap: "wrap", gap: 12 },
	tile: {
		// Just under half the width each, then grow to fill the rest.
		flexBasis: "45%",
		flexGrow: 1,
		gap: 8,
		padding: 12,
		borderRadius: 16,
		// iOS's smoother rounded corners, the shape app icons use.
		borderCurve: "continuous",
	},
	tileTop: {
		flexDirection: "row",
		justifyContent: "space-between",
		alignItems: "center",
	},
	badge: {
		width: 32,
		height: 32,
		borderRadius: 16,
		alignItems: "center",
		justifyContent: "center",
	},
	count: { fontSize: 28, fontWeight: "bold", color: Color.ios.label },
	label: { fontSize: 15, fontWeight: "600", color: Color.ios.secondaryLabel },
});
