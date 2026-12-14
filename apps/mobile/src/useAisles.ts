import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { type AislesInput, DEFAULT_AISLES } from "@vesta/shared";
import { client } from "./api";
import { aislesQuery, pantryQuery, shoppingQuery } from "./queries";

export function useAisles() {
	const { data: aisles = DEFAULT_AISLES } = useQuery(aislesQuery);
	const nameOf = (id: string) =>
		aisles.find((a) => a.id === id)?.name ?? "Other";
	const iconOf = (id: string) => aisles.find((a) => a.id === id)?.icon ?? id;
	return { aisles, nameOf, iconOf };
}

// Every change saves the whole list. One at a time (scope), so a quick second
// drag can't land before the first. The list and pantry show aisle names and
// order, so they reload too; a failed save reloads what's saved.
export function useSaveAisles() {
	const queryClient = useQueryClient();
	return useMutation({
		scope: { id: "aisles" },
		mutationFn: async (aisles: AislesInput) => {
			const res = await client.api.aisles.$put({ json: aisles });
			if (!res.ok) throw new Error(`Saving aisles failed: ${res.status}`);
		},
		onSettled: () =>
			Promise.all([
				queryClient.invalidateQueries(aislesQuery),
				queryClient.invalidateQueries(shoppingQuery),
				queryClient.invalidateQueries(pantryQuery),
			]),
	});
}
