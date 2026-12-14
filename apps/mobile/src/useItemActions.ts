import { useMutation, useQueryClient } from "@tanstack/react-query";
import type { PantryEntry } from "@vesta/shared";
import { Alert } from "react-native";
import { client } from "./api";
import { pantryQuery, shoppingQuery } from "./queries";

// What a pantry item's swipes, menu and sheet can do: add it to the list (with
// Undo), and delete it (after asking).
export function useItemActions(item: PantryEntry) {
	const queryClient = useQueryClient();
	const refresh = (...queries: { queryKey: string[] }[]) =>
		Promise.all(queries.map((q) => queryClient.invalidateQueries(q)));
	const itemParam = { param: { itemId: item.id } };

	const shop = useMutation({
		mutationFn: async () => {
			const res = await client.api.pantry[":itemId"].shop.$post(itemParam);
			if (!res.ok) throw new Error(`Adding to the list failed: ${res.status}`);
			return res.json();
		},
		onSuccess: () => refresh(shoppingQuery),
	});

	// Takes the add back off: removes a new entry, or puts the quantity back.
	// ponytail: sets qty absolutely, so someone else's add in between is lost.
	const undo = useMutation({
		mutationFn: async () => {
			const added = shop.data;
			if (!added) return;
			const param = { entryId: added.entry.id };
			const res =
				added.result === "added"
					? await client.api.shopping.entries[":entryId"].$delete({ param })
					: await client.api.shopping.entries[":entryId"].$patch({
							param,
							json: { qty: added.entry.qty - 1 },
						});
			if (!res.ok) throw new Error(`Undo failed: ${res.status}`);
		},
		onSuccess: () => {
			shop.reset();
			return refresh(shoppingQuery);
		},
	});

	const del = useMutation({
		mutationFn: async () => {
			const res = await client.api.pantry[":itemId"].$delete(itemParam);
			if (!res.ok) throw new Error(`Deleting failed: ${res.status}`);
		},
		onSuccess: () => refresh(pantryQuery, shoppingQuery),
	});
	// after: what to do once you've said yes, like closing the item's sheet.
	const remove = (after?: () => void) =>
		Alert.alert(
			`Delete ${item.name}?`,
			"Its tags will ask what they are next time you scan them.",
			[
				{ text: "Cancel", style: "cancel" },
				{
					text: "Delete",
					style: "destructive",
					onPress: () => {
						del.mutate();
						after?.();
					},
				},
			],
		);

	return { shop, undo, del, remove };
}
