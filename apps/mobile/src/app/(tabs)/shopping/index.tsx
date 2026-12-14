import { useQuery } from "@tanstack/react-query";
import type { ListEntry, PantryEntry } from "@vesta/shared";
import * as Haptics from "expo-haptics";
import { Color, Link, router } from "expo-router";
import { SymbolView } from "expo-symbols";
import { useRef } from "react";
import {
	ActivityIndicator,
	RefreshControl,
	SectionList,
	Text,
	View,
} from "react-native";
import Swipeable, {
	type SwipeableMethods,
	SwipeDirection,
} from "react-native-gesture-handler/ReanimatedSwipeable";
import { AisleIcon } from "../../../AisleIcon";
import { Action, rowStyles, Separator, TapRow } from "../../../ListParts";
import { pantryQuery, shoppingQuery } from "../../../queries";
import { accent, card } from "../../../theme";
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
	const { change, patch, remove, restock } = useEntryActions(entry);
	const swipe = useRef<SwipeableMethods>(null);
	// The quantity only shows when it's over 1, or has a unit.
	const amount = entry.unit
		? `${entry.qty} ${entry.unit}`
		: entry.qty > 1 && `×${entry.qty}`;

	return (
		<Swipeable
			ref={swipe}
			containerStyle={[
				rowStyles.swipe,
				first && rowStyles.first,
				last && rowStyles.last,
			]}
			childrenContainerStyle={{ backgroundColor: card }}
			leftThreshold={72}
			rightThreshold={72}
			// Restocked is for things kept in the pantry. One-offs get Add to
			// pantry here once the Add sheet exists (Phase 4).
			renderLeftActions={
				kept
					? () => (
							<Action
								icon="arrow.uturn.backward.circle"
								label="Restocked"
								color={accent}
							/>
						)
					: undefined
			}
			renderRightActions={() => (
				<Action icon="trash.fill" label="Remove" color={Color.ios.systemRed} />
			)}
			// Swiping far enough does it: the row leaves the list.
			onSwipeableOpen={(direction) => {
				swipe.current?.close();
				if (direction === SwipeDirection.RIGHT) {
					Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
					restock();
				} else {
					Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
					remove();
				}
			}}
		>
			{/* Long press: iOS's menu. Its Link hands its tap to a plain View, which
			    never fires one, so a tap still ticks. */}
			<Link
				href={{ pathname: "/entry/[id]", params: { id: entry.id } }}
				asChild
			>
				<Link.Trigger>
					<View>
						<TapRow
							role="checkbox"
							state={{ checked: entry.checked }}
							onTap={() => {
								Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
								patch({ checked: !entry.checked });
							}}
						>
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
						</TapRow>
					</View>
				</Link.Trigger>
				<Link.Menu>
					<Link.MenuAction
						icon="slider.horizontal.3"
						onPress={() =>
							router.push({ pathname: "/entry/[id]", params: { id: entry.id } })
						}
					>
						Edit
					</Link.MenuAction>
					{kept ? (
						<Link.MenuAction
							icon="arrow.uturn.backward.circle"
							onPress={restock}
						>
							Restocked
						</Link.MenuAction>
					) : null}
					<Link.MenuAction icon="trash" destructive onPress={remove}>
						Remove
					</Link.MenuAction>
				</Link.Menu>
			</Link>
			{change.isError && (
				<Text style={[rowStyles.status, rowStyles.error]}>
					Couldn't save that. Try again.
				</Text>
			)}
		</Swipeable>
	);
}
