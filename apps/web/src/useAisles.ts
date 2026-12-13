import { useQuery } from "@tanstack/react-query";
import { DEFAULT_AISLES } from "@vesta/shared";
import { client } from "./api";

export async function fetchAisles() {
	const res = await client.api.aisles.$get();
	if (!res.ok) throw new Error(`GET /api/aisles failed: ${res.status}`);
	return res.json();
}

// The household's aisles in shop order (Settings → Aisles), and an aisle's
// name and icon from its id. The defaults stand in until they load. An aisle
// without an icon of its own uses its id: a default aisle's id is its icon.
export function useAisles() {
	const { data: aisles = DEFAULT_AISLES } = useQuery({
		queryKey: ["aisles"],
		queryFn: fetchAisles,
	});
	const nameOf = (id: string) =>
		aisles.find((a) => a.id === id)?.name ?? "Other";
	const iconOf = (id: string) => aisles.find((a) => a.id === id)?.icon ?? id;
	return { aisles, nameOf, iconOf };
}
