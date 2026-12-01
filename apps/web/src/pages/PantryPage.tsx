import { useQuery } from "@tanstack/react-query";
import { Link } from "react-router";
import { client } from "../api";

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
		<>
			<h1>Pantry</h1>
			{isPending && <p>Loading…</p>}
			{isError && (
				<p className="error" role="alert">
					Couldn't load the pantry.
				</p>
			)}
			{items?.length === 0 && (
				<p>Nothing tracked yet. Scan a new tag to add something.</p>
			)}
			{items && items.length > 0 && (
				<ul>
					{items.map((item) => (
						<li key={item.id}>
							{item.name}
							{item.location && <span className="qty">{item.location}</span>}
						</li>
					))}
				</ul>
			)}
			<Link to="/tags/new">New tag</Link>
			<Link to="/">Home</Link>
		</>
	);
}
