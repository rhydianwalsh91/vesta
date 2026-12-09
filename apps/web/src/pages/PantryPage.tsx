import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type { PantryItem } from "@vesta/shared";
import { Link } from "react-router";
import { client } from "../api";
import { Alert, Button, List, ListRow, Page } from "../ui";

async function fetchPantry() {
	const res = await client.api.pantry.$get();
	if (!res.ok) throw new Error(`GET /api/pantry failed: ${res.status}`);
	return res.json();
}

export function PantryPage() {
	const {
		data: items,
		isPending,
		isError,
	} = useQuery({ queryKey: ["pantry"], queryFn: fetchPantry });

	return (
		<Page title="Pantry">
			{isPending && <p>Loading…</p>}
			{isError && <Alert>Couldn't load the pantry.</Alert>}
			{items?.length === 0 && (
				<p>Nothing tracked yet. Scan a new tag to add something.</p>
			)}
			{items && items.length > 0 && (
				<List>
					{items.map((item) => (
						<PantryRow key={item.id} item={item} />
					))}
				</List>
			)}
			<Link to="/tags/new">New tag</Link>
			<Link to="/">Home</Link>
		</Page>
	);
}

// Deleting frees the item's tags, so the confirm says what happens to them.
function PantryRow({ item }: { item: PantryItem }) {
	const queryClient = useQueryClient();
	const { mutate, isPending, isError } = useMutation({
		mutationFn: async () => {
			const res = await client.api.pantry[":itemId"].$delete({
				param: { itemId: item.id },
			});
			if (!res.ok)
				throw new Error(`Deleting ${item.name} failed: ${res.status}`);
		},
		onSuccess: () => queryClient.invalidateQueries({ queryKey: ["pantry"] }),
	});

	return (
		<ListRow
			trailing={
				<>
					{item.location}
					<Button
						variant="ghost"
						icon
						aria-label={`Delete ${item.name}`}
						disabled={isPending}
						onClick={() => {
							if (
								window.confirm(
									`Delete ${item.name}? Its tags will ask what they are next time you scan them.`,
								)
							)
								mutate();
						}}
					>
						✕
					</Button>
				</>
			}
			details={isError && <Alert>Couldn't delete {item.name}.</Alert>}
		>
			{item.name}
		</ListRow>
	);
}
