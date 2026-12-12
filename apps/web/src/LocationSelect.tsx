import { useQuery } from "@tanstack/react-query";
import type { ComponentProps } from "react";
import { client } from "./api";
import { Select } from "./ui";

export async function fetchLocations() {
	const res = await client.api.locations.$get();
	if (!res.ok) throw new Error(`GET /api/locations failed: ${res.status}`);
	return res.json();
}

// Where an item is kept, picked from the list in Settings. The value is a
// location's id, or "" for nowhere.
export function LocationSelect(
	props: Omit<ComponentProps<"select">, "children">,
) {
	const { data: locations } = useQuery({
		queryKey: ["locations"],
		queryFn: fetchLocations,
	});
	return (
		<Select {...props}>
			<option value="">No location</option>
			{locations?.map((l) => (
				<option key={l.id} value={l.id}>
					{l.name}
				</option>
			))}
		</Select>
	);
}
