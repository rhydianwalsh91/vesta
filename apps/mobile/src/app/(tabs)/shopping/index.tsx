import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type { ListEntry, PantryEntry } from "@vesta/shared";
import * as Haptics from "expo-haptics";
import { Color, Link, router, Stack } from "expo-router";
import { SymbolView } from "expo-symbols";
import {
	ActivityIndicator,
	Alert,
	LayoutAnimation,
	Pressable,
	RefreshControl,
	SectionList,
	StyleSheet,
	Text,
	View,
} from "react-native";
import { client } from "../../../api";
import { pantryQuery, shoppingQuery } from "../../../queries";
import { accent } from "../../../theme";
import { AisleIcon, rowStyles, Separator, SwipeRow, TapRow } from "../../../ui";
import { useAisles } from "../../../useAisles";
import { addToPantry, useEntryActions } from "../../../useEntryActions";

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
		<>
			<Stack.Toolbar placement="right">
				<Stack.Toolbar.Button
					icon="plus"
					onPress={() =>
						router.push({ pathname: "/add", params: { target: "shopping" } })
					}
				/>
			</Stack.Toolbar>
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
				renderSectionHeader={({ section }) =>
					section.key === "done" ? (
						<DoneHeader count={section.data.length} />
					) : (
						<Text style={rowStyles.header}>{section.title}</Text>
					)
				}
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
		</>
	);
}

// Done's header, with what to do once you're home with everything ticked.
// Restock: you bought them, so what's kept in the pantry has plenty again
// (one-offs just come off). Clear: just off the list. Both ask first.
function DoneHeader({ count }: { count: number }) {
	const queryClient = useQueryClient();
	const { mutate } = useMutation({
		mutationFn: async (
			send: () => Promise<{ ok: boolean; status: number }>,
		) => {
			const res = await send();
			if (!res.ok) throw new Error(`Clearing ticked failed: ${res.status}`);
		},
		onError: () => Alert.alert("Couldn't do that to the ticked items."),
		onSettled: () =>
			Promise.all([
				queryClient.invalidateQueries(shoppingQuery),
				queryClient.invalidateQueries(pantryQuery),
			]),
	});
	const items = count === 1 ? "1 ticked item" : `${count} ticked items`;
	// Takes the ticked rows off at once, gliding, then sends.
	const run = (send: () => Promise<{ ok: boolean; status: number }>) => {
		queryClient.cancelQueries(shoppingQuery);
		LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
		queryClient.setQueryData(shoppingQuery.queryKey, (list) =>
			list?.filter((entry) => !entry.checked),
		);
		mutate(send);
	};
	const confirm = (
		action: string,
		message: string,
		send: () => Promise<{ ok: boolean; status: number }>,
	) =>
		Alert.alert(`${action} ${items}?`, message, [
			{ text: "Cancel", style: "cancel" },
			{ text: action, onPress: () => run(send) },
		]);

	return (
		<View style={styles.doneHeader}>
			<Text style={styles.doneTitle}>Done</Text>
			<Pressable
				hitSlop={8}
				onPress={() =>
					confirm(
						"Restock",
						"They come off the list, and anything kept in the pantry goes back to plenty.",
						() => client.api.shopping.checked.restock.$post(),
					)
				}
			>
				<Text style={styles.doneButton}>Restock</Text>
			</Pressable>
			<Pressable
				hitSlop={8}
				onPress={() =>
					confirm("Clear", "They come off the list.", () =>
						client.api.shopping.checked.$delete(),
					)
				}
			>
				<Text style={styles.doneButton}>Clear</Text>
			</Pressable>
		</View>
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
	// The quantity only shows when it's over 1, or has a unit.
	const amount = entry.unit
		? `${entry.qty} ${entry.unit}`
		: entry.qty > 1 && `×${entry.qty}`;

	return (
		<SwipeRow
			first={first}
			last={last}
			// Restocked for things kept in the pantry; a one-off can start being kept.
			left={
				kept
					? {
							icon: "arrow.uturn.backward.circle",
							label: "Restocked",
							color: accent,
							onPress: () => {
								Haptics.notificationAsync(
									Haptics.NotificationFeedbackType.Success,
								);
								restock();
							},
						}
					: {
							icon: "archivebox",
							label: "Add to pantry",
							color: accent,
							onPress: () => addToPantry(entry.name),
						}
			}
			right={{
				icon: "trash.fill",
				label: "Remove",
				color: Color.ios.systemRed,
				onPress: remove,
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
					) : (
						<Link.MenuAction
							icon="archivebox"
							onPress={() => addToPantry(entry.name)}
						>
							Add to pantry
						</Link.MenuAction>
					)}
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
		</SwipeRow>
	);
}

const styles = StyleSheet.create({
	doneHeader: {
		flexDirection: "row",
		alignItems: "center",
		gap: 20,
		marginHorizontal: 32,
		marginTop: 24,
		marginBottom: 8,
	},
	doneTitle: {
		flex: 1,
		fontSize: 13,
		textTransform: "uppercase",
		color: Color.ios.secondaryLabel,
	},
	doneButton: { fontSize: 15, fontWeight: "600", color: accent },
});
