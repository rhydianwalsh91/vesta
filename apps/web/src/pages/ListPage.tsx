import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type { ShoppingEntry } from "@vesta/shared";
import { Link } from "react-router";
import { client } from "../api";
import { Alert, Checkbox, List, ListRow, Page } from "../ui";

// The Hono client doesn't throw on 4xx/5xx, so do it here or Query would
// treat an error body as the list.
async function fetchList() {
	const res = await client.api.shopping.$get();
	if (!res.ok) throw new Error(`GET /api/shopping failed: ${res.status}`);
	return res.json();
}

export function ListPage() {
	const {
		data: entries,
		isPending,
		isError,
	} = useQuery({ queryKey: ["shopping"], queryFn: fetchList });

	return (
		<Page title="Shopping list">
			{isPending && <p>Loading…</p>}
			{isError && <Alert>Couldn't load the list.</Alert>}
			{entries?.length === 0 && <p>Nothing to buy.</p>}
			{entries && entries.length > 0 && (
				<List>
					{entries.map((entry) => (
						<ListEntry key={entry.id} entry={entry} />
					))}
				</List>
			)}
			<Link to="/tags/new">New tag</Link>
			<Link to="/">Home</Link>
		</Page>
	);
}

function ListEntry({ entry }: { entry: ShoppingEntry }) {
	const queryClient = useQueryClient();
	const toggle = useMutation({
		mutationFn: async (checked: boolean) => {
			const res = await client.api.shopping.entries[":entryId"].$patch({
				param: { entryId: entry.id },
				json: { checked },
			});
			if (!res.ok) throw new Error(`PATCH entry failed: ${res.status}`);
		},
		// Returning the refetch keeps isPending true until the new list arrives.
		onSuccess: () => queryClient.invalidateQueries({ queryKey: ["shopping"] }),
	});

	return (
		<ListRow
			trailing={
				<>
					× {entry.qty}
					{entry.unit && ` ${entry.unit}`}
				</>
			}
		>
			<Checkbox
				checked={entry.checked}
				disabled={toggle.isPending}
				onChange={(e) => toggle.mutate(e.target.checked)}
			>
				{entry.checked ? <s>{entry.name}</s> : entry.name}
			</Checkbox>
		</ListRow>
	);
}
