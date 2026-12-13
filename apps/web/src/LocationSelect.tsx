import { useQuery } from "@tanstack/react-query";
import type { ComponentProps } from "react";
import { client } from "./api";
import { PickerRow } from "./ui";

export async function fetchLocations() {
	const res = await client.api.locations.$get();
	if (!res.ok) throw new Error(`GET /api/locations failed: ${res.status}`);
	return res.json();
}

// "Where it's kept", as a row in a List: picked from the locations in
// Settings. The value is a location's id, or "" for nowhere.
export function LocationSelect(
	props: Omit<ComponentProps<"select">, "children" | "value"> & {
		value: string;
	},
) {
	const { data: locations } = useQuery({
		queryKey: ["locations"],
		queryFn: fetchLocations,
	});
	return (
		<PickerRow
			label="Where it's kept"
			display={
				locations?.find((l) => l.id === props.value)?.name ?? "No location"
			}
			{...props}
		>
			<option value="">No location</option>
			{locations?.map((l) => (
				<option key={l.id} value={l.id}>
					{l.name}
				</option>
			))}
		</PickerRow>
	);
}
