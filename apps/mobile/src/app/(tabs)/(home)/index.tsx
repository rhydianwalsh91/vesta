import { useQuery } from "@tanstack/react-query";
import { Color, type Href, router, Stack } from "expo-router";
import { type SFSymbol, SymbolView } from "expo-symbols";
import {
	type ColorValue,
	Pressable,
	ScrollView,
	StyleSheet,
	Text,
	View,
} from "react-native";
import { EntryRow } from "../../../EntryRow";
import { pantryQuery, shoppingQuery } from "../../../queries";
import { accent } from "../../../theme";
import { AisleIcon, ListCard, Surface } from "../../../ui";
import { useAisles } from "../../../useAisles";

// How much of the list Home shows.
const PREVIEW = 5;

function greeting(hour: number) {
	if (hour < 12) return "Good morning";
	if (hour < 18) return "Good afternoon";
	return "Good evening";
}

// A glance at what needs doing: counts that lead to the right place, what's
// running low, and the top of the shopping list, tickable here. It shares the
// list's and pantry's cache, so moving between them loads nothing twice.
export default function HomeScreen() {
	const shopping = useQuery(shoppingQuery);
	const pantry = useQuery(pantryQuery);
	const { iconOf } = useAisles();
	const toBuy = shopping.data?.filter((entry) => !entry.checked);
	const low = pantry.data?.filter((item) => item.status === "low");
	const out = pantry.data?.filter((item) => item.status === "out");
	// Out first: those are the more urgent.
	const running = [...(out ?? []), ...(low ?? [])];
	const now = new Date();

	return (
		<>
			<Stack.Screen options={{ title: greeting(now.getHours()) }} />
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
				<Text style={styles.date}>
					{now.toLocaleDateString(undefined, {
						weekday: "long",
						day: "numeric",
						month: "long",
					})}
				</Text>
				{(shopping.isError || pantry.isError) && (
					<Text style={styles.error}>
						Couldn't reach the API. Is `pnpm dev` running on your Mac?
					</Text>
				)}
				<View style={styles.tiles}>
					<Tile
						icon="cart.fill"
						tint={accent}
						count={toBuy?.length}
						label="To buy"
						to="/shopping"
					/>
					<Tile
						icon="battery.25percent"
						tint={Color.ios.systemOrange}
						count={low?.length}
						label="Running low"
						to={{ pathname: "/pantry", params: { in: "low" } }}
					/>
					<Tile
						icon="xmark.bin.fill"
						tint={Color.ios.systemRed}
						count={out?.length}
						label="Run out"
						to={{ pathname: "/pantry", params: { in: "out" } }}
					/>
					<Tile
						icon="archivebox.fill"
						tint={Color.ios.systemGray}
						count={pantry.data?.length}
						label="In the pantry"
						to="/pantry"
					/>
				</View>

				{running.length > 0 && (
					<>
						<Text style={styles.header}>Running low</Text>
						<ScrollView
							horizontal
							showsHorizontalScrollIndicator={false}
							style={styles.bleed}
							contentContainerStyle={styles.strip}
						>
							{running.map((item) => (
								<Pressable
									key={item.id}
									onPress={() =>
										router.push({
											pathname: "/item/[id]",
											params: { id: item.id },
										})
									}
									style={({ pressed }) => pressed && styles.pressed}
								>
									<Surface style={styles.lowCard}>
										<AisleIcon icon={iconOf(item.category)} size={40} />
										<Text style={styles.lowName} numberOfLines={2}>
											{item.name}
										</Text>
										<Text
											style={item.status === "out" ? styles.out : styles.low}
										>
											{item.status === "out" ? "Out" : "Low"}
										</Text>
									</Surface>
								</Pressable>
							))}
						</ScrollView>
					</>
				)}

				<View style={styles.headerRow}>
					<Text style={styles.header}>Shopping list</Text>
					<Pressable hitSlop={8} onPress={() => router.navigate("/shopping")}>
						<Text style={styles.seeAll}>See all</Text>
					</Pressable>
				</View>
				{toBuy && toBuy.length > 0 ? (
					<>
						<View style={styles.bleed}>
							<ListCard inset={96}>
								{toBuy.slice(0, PREVIEW).map((entry) => (
									<EntryRow
										key={entry.id}
										entry={entry}
										icon={iconOf(entry.category)}
										kept={pantry.data?.find(
											(i) => i.ingredientId === entry.ingredientId,
										)}
									/>
								))}
							</ListCard>
						</View>
						{toBuy.length > PREVIEW && (
							<Text style={styles.more}>and {toBuy.length - PREVIEW} more</Text>
						)}
					</>
				) : (
					toBuy && <Text style={styles.more}>Nothing to buy.</Text>
				)}
			</ScrollView>
		</>
	);
}

// A count, like the Reminders app's lists: a tinted icon, the number, and
// what it counts, leading to the list it counts. A dash until there's a number.
function Tile({
	icon,
	tint,
	count,
	label,
	to,
}: {
	icon: SFSymbol;
	tint: ColorValue;
	count?: number;
	label: string;
	to: Href;
}) {
	return (
		<Pressable
			accessibilityRole="button"
			onPress={() => router.navigate(to)}
			style={({ pressed }) => [styles.tileBox, pressed && styles.pressed]}
		>
			<Surface style={styles.tile}>
				<View style={styles.tileTop}>
					<View style={[styles.badge, { backgroundColor: tint }]}>
						<SymbolView name={icon} tintColor="white" size={18} />
					</View>
					<Text style={styles.count}>{count ?? "–"}</Text>
				</View>
				<Text style={styles.label}>{label}</Text>
			</Surface>
		</Pressable>
	);
}

const styles = StyleSheet.create({
	page: { padding: 16, paddingBottom: 32 },
	date: {
		marginLeft: 4,
		marginBottom: 12,
		fontSize: 15,
		fontWeight: "600",
		textTransform: "uppercase",
		color: Color.ios.secondaryLabel,
	},
	error: { color: Color.ios.systemRed, marginBottom: 12 },
	// A row that wraps: two tiles per line.
	tiles: { flexDirection: "row", flexWrap: "wrap", gap: 12 },
	// Just under half the width each, then grow to fill the rest.
	tileBox: { flexBasis: "45%", flexGrow: 1 },
	tile: {
		gap: 8,
		padding: 12,
		borderRadius: 16,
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
	pressed: { opacity: 0.6 },
	header: {
		marginLeft: 16,
		marginTop: 24,
		marginBottom: 8,
		fontSize: 13,
		textTransform: "uppercase",
		color: Color.ios.secondaryLabel,
	},
	headerRow: {
		flexDirection: "row",
		justifyContent: "space-between",
		alignItems: "flex-end",
	},
	seeAll: { marginBottom: 8, fontSize: 15, fontWeight: "600", color: accent },
	// Out to the screen's edges, like the lists (they bring their own margins).
	bleed: { marginHorizontal: -16 },
	strip: { gap: 12, paddingHorizontal: 16 },
	lowCard: {
		width: 120,
		gap: 6,
		padding: 12,
		borderRadius: 16,
		borderCurve: "continuous",
	},
	lowName: { fontSize: 15, fontWeight: "600", color: Color.ios.label },
	low: { fontSize: 13, fontWeight: "600", color: Color.ios.systemOrange },
	out: { fontSize: 13, fontWeight: "600", color: Color.ios.systemRed },
	more: {
		marginLeft: 16,
		marginTop: 8,
		fontSize: 15,
		color: Color.ios.secondaryLabel,
	},
});
