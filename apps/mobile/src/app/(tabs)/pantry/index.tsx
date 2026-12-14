import {
	Host,
	Menu,
	Section as MenuSection,
	Text as MenuText,
	Picker,
} from "@expo/ui/swift-ui";
import {
	buttonBorderShape,
	buttonStyle,
	labelsHidden,
	pickerStyle,
	tag,
	tint,
} from "@expo/ui/swift-ui/modifiers";
import { useQuery } from "@tanstack/react-query";
import type { PantryEntry } from "@vesta/shared";
import * as Haptics from "expo-haptics";
import { Color, Link, router, Stack, useLocalSearchParams } from "expo-router";
import { Storage } from "expo-sqlite/kv-store";
import { type SFSymbol, SymbolView } from "expo-symbols";
import { useEffect, useRef, useState } from "react";
import {
	ActivityIndicator,
	type ColorValue,
	Pressable,
	ScrollView,
	SectionList,
	StyleSheet,
	Text,
	View,
} from "react-native";
import { Pressable as RowPressable } from "react-native-gesture-handler";
import Swipeable, {
	type SwipeableMethods,
	SwipeDirection,
} from "react-native-gesture-handler/ReanimatedSwipeable";
import type { SearchBarCommands } from "react-native-screens";
import { AisleIcon } from "../../../AisleIcon";
import { pantryQuery } from "../../../queries";
import { accent, card, onAccent } from "../../../theme";
import { useAisles } from "../../../useAisles";
import { useItemActions } from "../../../useItemActions";

const SORTS = {
	az: { label: "A–Z", compare: (a, b) => a.name.localeCompare(b.name) },
	za: { label: "Z–A", compare: (a, b) => b.name.localeCompare(a.name) },
	newest: {
		label: "Newest",
		compare: (a, b) => b.addedAt.localeCompare(a.addedAt),
	},
	oldest: {
		label: "Oldest",
		compare: (a, b) => a.addedAt.localeCompare(b.addedAt),
	},
} satisfies Record<
	string,
	{ label: string; compare: (a: PantryEntry, b: PantryEntry) => number }
>;
type Sort = keyof typeof SORTS;

const GROUPINGS = { location: "Location", aisle: "Aisle" };
type Grouping = keyof typeof GROUPINGS;

// A choice saved on this phone, or the default if it's missing or no longer
// an option.
function saved<T extends string>(
	key: string,
	options: Record<T, unknown>,
	fallback: T,
): T {
	const value = Storage.getItemSync(key);
	return value && Object.keys(options).includes(value)
		? (value as T)
		: fallback;
}

type Section = { key: string; title: string; rank: number };

// Items into sections, keeping their order inside each. Sections go by rank,
// then A to Z.
function sectionsOf(
	items: PantryEntry[],
	sectionOf: (item: PantryEntry) => Section,
) {
	const sections = new Map<string, Section & { data: PantryEntry[] }>();
	for (const item of items) {
		const at = sectionOf(item);
		const section = sections.get(at.key) ?? { ...at, data: [] };
		section.data.push(item);
		sections.set(at.key, section);
	}
	return [...sections.values()].sort(
		(a, b) => a.rank - b.rank || a.title.localeCompare(b.title),
	);
}

// Locations A to Z, with No location last.
const byLocation = (item: PantryEntry): Section => ({
	key: item.locationId ?? "none",
	title: item.locationName ?? "No location",
	rank: Number(!item.locationId),
});

export default function PantryScreen() {
	const { data: items, isPending, isError } = useQuery(pantryQuery);
	const { aisles, iconOf, nameOf } = useAisles();
	const [grouping, setGrouping] = useState(() =>
		saved<Grouping>("pantryGroup", GROUPINGS, "location"),
	);
	const [sort, setSort] = useState(() =>
		saved<Sort>("pantrySort", SORTS, "az"),
	);
	const chooseGrouping = (next: Grouping) => {
		Storage.setItemSync("pantryGroup", next);
		setGrouping(next);
	};
	const chooseSort = (next: Sort) => {
		Storage.setItemSync("pantrySort", next);
		setSort(next);
	};
	// Aisles in the order you walk the shop, like the list.
	const byAisle = (item: PantryEntry): Section => ({
		key: item.category,
		title: nameOf(item.category),
		rank: aisles.findIndex((aisle) => aisle.id === item.category),
	});
	const [query, setQuery] = useState("");
	const search = useRef<SearchBarCommands>(null);
	const words = query.trim().toLocaleLowerCase();
	const places = sectionsOf(items ?? [], byLocation);
	const inParam = useLocalSearchParams<{ in?: string }>().in ?? "";
	const filter =
		inParam === "low" ||
		inParam === "out" ||
		places.some((place) => place.key === inParam)
			? inParam
			: "all";
	const shown = (items ?? []).filter(
		(item) =>
			item.name.toLocaleLowerCase().includes(words) &&
			(filter === "all" ||
				item.status === filter ||
				(item.locationId ?? "none") === filter),
	);
	const chip = (key: string, label: string) => (
		<Chip
			key={key}
			label={label}
			selected={filter === key}
			onPress={() => router.setParams({ in: key === "all" ? undefined : key })}
		/>
	);

	return (
		<>
			<Stack.SearchBar
				ref={search}
				placeholder="Search"
				// Filter the list as you type, rather than dimming it.
				obscureBackground={false}
				onChangeText={(e) => setQuery(e.nativeEvent.text)}
				onCancelButtonPress={() => setQuery("")}
			/>
			<SectionList
				contentInsetAdjustmentBehavior="automatic"
				// Touching the list puts search away: just the keyboard once you've
				// typed (the results stay), the whole search if you haven't.
				onTouchStart={() =>
					query ? search.current?.blur() : search.current?.cancelSearch()
				}
				contentContainerStyle={styles.list}
				sections={sectionsOf(
					shown.sort(SORTS[sort].compare),
					grouping === "aisle" ? byAisle : byLocation,
				)}
				keyExtractor={(item) => item.id}
				stickySectionHeadersEnabled={false}
				ListHeaderComponent={
					<ScrollView
						horizontal
						showsHorizontalScrollIndicator={false}
						contentContainerStyle={styles.chips}
					>
						{/* SwiftUI's own menu: Host sizes it to its button. */}
						<Host matchContents>
							<Menu
								label={SORTS[sort].label}
								systemImage="line.3.horizontal.decrease"
								modifiers={[
									buttonStyle("bordered"),
									buttonBorderShape("capsule"),
									tint(accent),
								]}
							>
								<MenuSection title="Group by">
									<Picker
										selection={grouping}
										onSelectionChange={chooseGrouping}
										modifiers={[pickerStyle("inline"), labelsHidden()]}
									>
										{(Object.keys(GROUPINGS) as Grouping[]).map((value) => (
											<MenuText key={value} modifiers={[tag(value)]}>
												{GROUPINGS[value]}
											</MenuText>
										))}
									</Picker>
								</MenuSection>
								<MenuSection title="Sort">
									<Picker
										selection={sort}
										onSelectionChange={chooseSort}
										modifiers={[pickerStyle("inline"), labelsHidden()]}
									>
										{(Object.keys(SORTS) as Sort[]).map((value) => (
											<MenuText key={value} modifiers={[tag(value)]}>
												{SORTS[value].label}
											</MenuText>
										))}
									</Picker>
								</MenuSection>
							</Menu>
						</Host>
						{chip("all", "All")}
						{chip("low", "Low")}
						{chip("out", "Out")}
						{places.map((place) => chip(place.key, place.title))}
					</ScrollView>
				}
				renderSectionHeader={({ section }) => (
					<Text style={styles.header}>{section.title}</Text>
				)}
				renderItem={({ item, index, section }) => (
					<Row
						item={item}
						icon={iconOf(item.category)}
						where={grouping === "aisle" ? item.locationName : undefined}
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
	where,
	first,
	last,
}: {
	item: PantryEntry;
	icon: string;
	where?: string;
	first: boolean;
	last: boolean;
}) {
	const { shop, undo, del, remove } = useItemActions(item);
	const swipe = useRef<SwipeableMethods>(null);
	// "Added" shows under the row for a few seconds, with Undo.
	useEffect(() => {
		if (!shop.isSuccess) return;
		const timer = setTimeout(shop.reset, 4000);
		return () => clearTimeout(timer);
	}, [shop.isSuccess, shop.reset]);

	return (
		<Swipeable
			ref={swipe}
			containerStyle={[
				styles.swipe,
				first && styles.first,
				last && styles.last,
			]}
			// The row covers the actions until it's swiped.
			childrenContainerStyle={{ backgroundColor: card }}
			// How far to drag before letting go does it (the actions are 96 wide).
			leftThreshold={72}
			rightThreshold={72}
			renderLeftActions={() => (
				<Action icon="cart.badge.plus" label="Add to list" color={accent} />
			)}
			renderRightActions={() => (
				<Action icon="trash.fill" label="Delete" color={Color.ios.systemRed} />
			)}
			// Swiping far enough does the action, then the row slides back.
			onSwipeableOpen={(direction) => {
				swipe.current?.close();
				if (direction === SwipeDirection.RIGHT) {
					Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
					shop.mutate();
				} else {
					Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
					remove();
				}
			}}
		>
			{/* Gesture Handler's Pressable, so a swipe cancels the tap. Its style must
			    be plain (Link merges it), so the pressed grey is a child instead. */}
			<Link href={{ pathname: "/item/[id]", params: { id: item.id } }} asChild>
				<Link.Trigger>
					<RowPressable style={styles.row}>
						{({ pressed }) => (
							<>
								{pressed && <View style={styles.rowPressed} />}
								<AisleIcon icon={icon} />
								<View style={styles.text}>
									<Text style={styles.name} numberOfLines={1}>
										{item.name}
									</Text>
									{where && (
										<Text style={styles.where} numberOfLines={1}>
											{where}
										</Text>
									)}
								</View>
								{item.status === "low" && <Text style={styles.low}>Low</Text>}
								{item.status === "out" && <Text style={styles.out}>Out</Text>}
								<SymbolView
									name="chevron.right"
									tintColor={Color.ios.tertiaryLabel}
									size={14}
									weight="semibold"
								/>
							</>
						)}
					</RowPressable>
				</Link.Trigger>
				{/* iOS's long-press menu, with the same actions as the swipes. */}
				<Link.Menu>
					<Link.MenuAction icon="cart.badge.plus" onPress={() => shop.mutate()}>
						Add to list
					</Link.MenuAction>
					<Link.MenuAction icon="trash" destructive onPress={() => remove()}>
						Delete
					</Link.MenuAction>
				</Link.Menu>
			</Link>
			{shop.data && (
				<View style={styles.status}>
					<Text style={styles.statusText}>
						{shop.data.result === "added"
							? "Added to the shopping list"
							: `${shop.data.entry.qty} on the shopping list`}
					</Text>
					<Pressable disabled={undo.isPending} onPress={() => undo.mutate()}>
						<Text style={styles.undo}>Undo</Text>
					</Pressable>
				</View>
			)}
			{(shop.isError || undo.isError || del.isError) && (
				<Text style={[styles.status, styles.error]}>
					Couldn't do that. Try again.
				</Text>
			)}
		</Swipeable>
	);
}

// What a swipe reveals behind the row.
function Action({
	icon,
	label,
	color,
}: {
	icon: SFSymbol;
	label: string;
	color: ColorValue;
}) {
	return (
		<View style={[styles.action, { backgroundColor: color }]}>
			<SymbolView name={icon} tintColor="white" size={22} />
			<Text style={styles.actionText}>{label}</Text>
		</View>
	);
}

function Chip({
	label,
	selected,
	onPress,
}: {
	label: string;
	selected: boolean;
	onPress: () => void;
}) {
	return (
		<Pressable
			accessibilityRole="button"
			accessibilityState={{ selected }}
			onPress={onPress}
			style={({ pressed }) => [
				styles.chip,
				selected && styles.chipOn,
				pressed && styles.pressed,
			]}
		>
			<Text style={[styles.chipText, selected && styles.chipTextOn]}>
				{label}
			</Text>
		</Pressable>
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
	chips: { gap: 8, alignItems: "center", paddingHorizontal: 16, paddingTop: 8 },
	chip: {
		paddingHorizontal: 14,
		paddingVertical: 7,
		borderRadius: 999,
		backgroundColor: card,
	},
	chipOn: { backgroundColor: accent },
	chipText: { fontSize: 15, fontWeight: "500", color: Color.ios.label },
	chipTextOn: { color: onAccent },
	pressed: { opacity: 0.6 },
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
		paddingHorizontal: 16,
		paddingVertical: 10,
	},
	rowPressed: {
		position: "absolute",
		inset: 0,
		backgroundColor: Color.ios.systemFill,
	},
	// The card a row sits on; it clips the swipe actions to the card's corners.
	swipe: { marginHorizontal: 16, overflow: "hidden", backgroundColor: card },
	action: {
		width: 96,
		alignItems: "center",
		justifyContent: "center",
		gap: 4,
	},
	actionText: { fontSize: 13, fontWeight: "600", color: "white" },
	status: {
		flexDirection: "row",
		justifyContent: "space-between",
		paddingHorizontal: 16,
		paddingBottom: 10,
		paddingLeft: 60,
	},
	statusText: { fontSize: 13, color: Color.ios.secondaryLabel },
	undo: { fontSize: 13, fontWeight: "600", color: accent },
	error: { fontSize: 13, color: Color.ios.systemRed },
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
	text: { flex: 1 },
	name: { fontSize: 17, color: Color.ios.label },
	where: { fontSize: 13, color: Color.ios.secondaryLabel },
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
