import { queryOptions } from "@tanstack/react-query";
import { client } from "./api";

// ponytail: copied from apps/web, which is frozen. Share them if it ever gets new features.
// The Hono client doesn't throw on 4xx/5xx, so each one does, or Query would treat the error body as data.

export const pantryQuery = queryOptions({
	queryKey: ["pantry"],
	queryFn: async () => {
		const res = await client.api.pantry.$get();
		if (!res.ok) throw new Error(`GET /api/pantry failed: ${res.status}`);
		return res.json();
	},
});

export const shoppingQuery = queryOptions({
	queryKey: ["shopping"],
	queryFn: async () => {
		const res = await client.api.shopping.$get();
		if (!res.ok) throw new Error(`GET /api/shopping failed: ${res.status}`);
		return res.json();
	},
});

export const aislesQuery = queryOptions({
	queryKey: ["aisles"],
	queryFn: async () => {
		const res = await client.api.aisles.$get();
		if (!res.ok) throw new Error(`GET /api/aisles failed: ${res.status}`);
		return res.json();
	},
});

export const locationsQuery = queryOptions({
	queryKey: ["locations"],
	queryFn: async () => {
		const res = await client.api.locations.$get();
		if (!res.ok) throw new Error(`GET /api/locations failed: ${res.status}`);
		return res.json();
	},
});
