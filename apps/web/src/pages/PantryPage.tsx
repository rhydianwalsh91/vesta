import { useQuery } from "@tanstack/react-query";
import { Link } from "react-router";
import { client } from "../api";
import { Alert, List, ListRow, Page } from "../ui";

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
						<ListRow key={item.id} trailing={item.location}>
							{item.name}
						</ListRow>
					))}
				</List>
			)}
			<Link to="/tags/new">New tag</Link>
			<Link to="/">Home</Link>
		</Page>
	);
}
