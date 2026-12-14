import { useMutation, useQueryClient } from "@tanstack/react-query";
import type { ListEntry } from "@vesta/shared";
import { router } from "expo-router";
import { LayoutAnimation } from "react-native";
import { client } from "./api";
import { pantryQuery, shoppingQuery } from "./queries";

// For a one-off: opens Add on its Pantry tab with the name typed in, to pick
// where it's kept. The new pantry item shares the entry's ingredient, so the
// entry becomes a pantry thing as soon as it's added.
export const addToPantry = (name: string) =>
	router.push({ pathname: "/add", params: { target: "pantry", name } });

// Every change to one list entry: tick, quantity, aisle, restock, remove. One
// mutation, handed the request to send, so they share one error message.
export function useEntryActions(entry: ListEntry) {
	const queryClient = useQueryClient();
	const change = useMutation({
		mutationFn: async (
			send: () => Promise<{ ok: boolean; status: number }>,
		) => {
			const res = await send();
			if (!res.ok)
				throw new Error(`Saving ${entry.name} failed: ${res.status}`);
		},
		// Reload either way: it confirms what's shown, or puts back what failed.
		// The pantry too: Restocked changes how much is left there.
		onSettled: () =>
			Promise.all([
				queryClient.invalidateQueries(shoppingQuery),
				queryClient.invalidateQueries(pantryQuery),
			]),
	});
	const param = { param: { entryId: entry.id } };
	const entries = client.api.shopping.entries[":entryId"];
	// Changes the list at once, with rows gliding to their new places, then
	// sends. A reload already on its way would overwrite it, so it's cancelled.
	const show = (update: (entries: ListEntry[]) => ListEntry[]) => {
		queryClient.cancelQueries(shoppingQuery);
		LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
		queryClient.setQueryData(shoppingQuery.queryKey, (list) =>
			list ? update(list) : list,
		);
	};
	const without = (list: ListEntry[]) => list.filter((e) => e.id !== entry.id);

	return {
		change,
		patch: (json: { checked?: boolean; qty?: number }) => {
			show((list) =>
				list.map((e) => (e.id === entry.id ? { ...e, ...json } : e)),
			);
			change.mutate(() => entries.$patch({ ...param, json }));
		},
		remove: () => {
			show(without);
			change.mutate(() => entries.$delete(param));
		},
		// Off the list, and anything kept in the pantry has plenty again.
		restock: () => {
			show(without);
			change.mutate(() => entries.restock.$post(param));
		},
		// The ingredient's aisle, so the row moves to that aisle.
		setAisle: (category: string) => {
			show((list) =>
				list.map((e) => (e.id === entry.id ? { ...e, category } : e)),
			);
			change.mutate(() =>
				client.api.ingredients[":ingredientId"].$patch({
					param: { ingredientId: entry.ingredientId },
					json: { category },
				}),
			);
		},
	};
}
