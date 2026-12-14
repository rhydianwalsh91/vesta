import { useQuery } from "@tanstack/react-query";
import type { ListEntry, PantryEntry } from "@vesta/shared";
import * as Haptics from "expo-haptics";
import { Color } from "expo-router";
import { SymbolView } from "expo-symbols";
import {
	ActivityIndicator,
	RefreshControl,
	SectionList,
	Text,
	View,
} from "react-native";
import { Pressable as RowPressable } from "react-native-gesture-handler";
import { AisleIcon } from "../../../AisleIcon";
import { rowStyles, Separator } from "../../../ListParts";
import { pantryQuery, shoppingQuery } from "../../../queries";
import { accent } from "../../../theme";
import { useAisles } from "../../../useAisles";
import { useEntryActions } from "../../../useEntryActions";

// What's left to buy, in aisle sections, then everything ticked under Done.
// Tapping a row ticks it, and it glides down to Done (and back up again).
export default function ShoppingScreen() {
	const list = useQuery(shoppingQuery);
	const { data: items } = useQuery(pantryQuery);
	const { iconOf, nameOf } = useAisles();
	const entries = list.data ?? [];
	const toBuy = entries.filter((entry) => !entry.checked);
	const done = entries.filter((entry) => entry.checked);

	// The API sends the list in aisle order, and a Map keeps that order.
	const aisles = new Map<string, ListEntry[]>();
	for (const entry of toBuy) {
		aisles.set(entry.category, [...(aisles.get(entry.category) ?? []), entry]);
	}
	const sections = [...aisles].map(([aisle, data]) => ({
		key: aisle,
		title: nameOf(aisle),
		data,
	}));
	if (done.length > 0)
		sections.push({ key: "done", title: "Done", data: done });

	return (
		<SectionList
			contentInsetAdjustmentBehavior="automatic"
			contentContainerStyle={rowStyles.list}
			sections={sections}
			keyExtractor={(entry) => entry.id}
			stickySectionHeadersEnabled={false}
			// Pull down to see what someone else has added.
			refreshControl={
				<RefreshControl
					refreshing={list.isRefetching}
					onRefresh={() => {
						list.refetch();
					}}
				/>
			}
			ListHeaderComponent={
				entries.length > 0 && toBuy.length === 0 ? (
					<Text style={rowStyles.empty}>
						All done 🎉{"\n"}Restock what you bought, or clear the list.
					</Text>
				) : undefined
			}
			renderSectionHeader={({ section }) => (
				<Text style={rowStyles.header}>{section.title}</Text>
			)}
			renderItem={({ item: entry, index, section }) => (
				<EntryRow
					entry={entry}
					icon={iconOf(entry.category)}
					// What it restocks: the pantry item with the same ingredient.
					// None means a one-off (chicken this week).
					kept={items?.find((i) => i.ingredientId === entry.ingredientId)}
					first={index === 0}
					last={index === section.data.length - 1}
				/>
			)}
			// After the tick and the icon.
			ItemSeparatorComponent={() => <Separator inset={96} />}
			ListEmptyComponent={
				list.isPending ? (
					<ActivityIndicator style={rowStyles.empty} />
				) : (
					<Text style={rowStyles.empty}>
						{list.isError ? "Couldn't load the list." : "Nothing to buy."}
					</Text>
				)
			}
		/>
	);
}

function EntryRow({
	entry,
	icon,
	kept,
	first,
	last,
}: {
	entry: ListEntry;
	icon: string;
	kept?: PantryEntry;
	first: boolean;
	last: boolean;
}) {
	const { change, patch } = useEntryActions(entry);
	// The quantity only shows when it's over 1, or has a unit.
	const amount = entry.unit
		? `${entry.qty} ${entry.unit}`
		: entry.qty > 1 && `×${entry.qty}`;

	return (
		<View
			style={[
				rowStyles.swipe,
				first && rowStyles.first,
				last && rowStyles.last,
			]}
		>
			<RowPressable
				accessibilityRole="checkbox"
				accessibilityState={{ checked: entry.checked }}
				style={rowStyles.row}
				onPress={() => {
					Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
					patch({ checked: !entry.checked });
				}}
			>
				{({ pressed }) => (
					<>
						{pressed && <View style={rowStyles.rowPressed} />}
						<SymbolView
							name={entry.checked ? "checkmark.circle.fill" : "circle"}
							tintColor={entry.checked ? accent : Color.ios.tertiaryLabel}
							size={24}
						/>
						<AisleIcon icon={icon} />
						<View style={rowStyles.text}>
							<Text
								style={[rowStyles.name, entry.checked && rowStyles.ticked]}
								numberOfLines={1}
							>
								{entry.name}
							</Text>
							{kept && (
								<Text style={rowStyles.where} numberOfLines={1}>
									Pantry{kept.locationName && ` · ${kept.locationName}`}
								</Text>
							)}
						</View>
						{amount && <Text style={rowStyles.where}>{amount}</Text>}
					</>
				)}
			</RowPressable>
			{change.isError && (
				<Text style={[rowStyles.status, rowStyles.error]}>
					Couldn't save that. Try again.
				</Text>
			)}
		</View>
	);
}
