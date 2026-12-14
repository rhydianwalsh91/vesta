import { useMutation, useQueryClient } from "@tanstack/react-query";
import type { ScanResult } from "@vesta/shared";
import { client } from "./api";
import { shoppingQuery } from "./queries";

export type Added = Extract<ScanResult, { result: "added" | "incremented" }>;

// Takes an add back off the list: removes a new entry, or puts the quantity
// back. For scans, and for Add to list in the pantry.
// ponytail: sets qty absolutely, so someone else's add in between is lost.
export function useUndoAdd() {
	const queryClient = useQueryClient();
	return useMutation({
		mutationFn: async (added: Added) => {
			const param = { entryId: added.entry.id };
			const entry = client.api.shopping.entries[":entryId"];
			const res =
				added.result === "added"
					? await entry.$delete({ param })
					: await entry.$patch({ param, json: { qty: added.entry.qty - 1 } });
			if (!res.ok) throw new Error(`Undo failed: ${res.status}`);
		},
		onSuccess: () => queryClient.invalidateQueries(shoppingQuery),
	});
}
