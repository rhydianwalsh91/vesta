import { useQuery } from "@tanstack/react-query";
import { DEFAULT_AISLES } from "@vesta/shared";
import { aislesQuery } from "./queries";

export function useAisles() {
	const { data: aisles = DEFAULT_AISLES } = useQuery(aislesQuery);
	const nameOf = (id: string) =>
		aisles.find((a) => a.id === id)?.name ?? "Other";
	const iconOf = (id: string) => aisles.find((a) => a.id === id)?.icon ?? id;
	return { aisles, nameOf, iconOf };
}
