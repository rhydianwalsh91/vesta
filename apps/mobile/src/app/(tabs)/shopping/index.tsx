import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type { ListEntry } from "@vesta/shared";
import { Color, router, Stack } from "expo-router";
import { useState } from "react";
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
import { EntryRow } from "../../../EntryRow";
import { pantryQuery, shoppingQuery } from "../../../queries";
import { accent } from "../../../theme";
import { asCards, ListCard, rowStyles } from "../../../ui";
import { useAisles } from "../../../useAisles";

// What's left to buy, in aisle sections, then everything ticked under Done.
// Tapping a row ticks it, and it glides down to Done (and back up again).
export default function ShoppingScreen() {
	const list = useQuery(shoppingQuery);
	const [pulling, setPulling] = useState(false);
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
				sections={asCards(sections)}
				keyExtractor={(rows) => rows[0]?.id ?? ""}
				stickySectionHeadersEnabled={false}
				// Pull down to see what someone else has added. Only a pull shows the
				// spinner: each tick reloads the list too, and showing it then made
				// iOS push the whole list down as if you'd pulled.
				refreshControl={
					<RefreshControl
						refreshing={pulling}
						onRefresh={async () => {
							setPulling(true);
							await list.refetch();
							setPulling(false);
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
				renderItem={({ item: rows }) => (
					// Hairlines start after the tick and the icon.
					<ListCard inset={96}>
						{rows.map((entry) => (
							<EntryRow
								key={entry.id}
								entry={entry}
								icon={iconOf(entry.category)}
								// What it restocks: the pantry item with the same ingredient.
								// None means a one-off (chicken this week).
								kept={items?.find((i) => i.ingredientId === entry.ingredientId)}
							/>
						))}
					</ListCard>
				)}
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
