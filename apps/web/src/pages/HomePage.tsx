import { useQuery } from "@tanstack/react-query";
import { CardLink, CardNav, Page } from "../ui";
import { fetchList } from "./ListPage";
import { fetchPantry } from "./PantryPage";

// A glance at what needs doing. The queries share the list and pantry pages'
// cache, so moving between them doesn't load twice. Becomes Today in milestone 2.
export function HomePage() {
	const { data: entries } = useQuery({
		queryKey: ["shopping"],
		queryFn: fetchList,
	});
	const { data: items } = useQuery({
		queryKey: ["pantry"],
		queryFn: fetchPantry,
	});
	const toBuy = entries?.filter((entry) => !entry.checked).length;
	const toTag = items?.filter((item) => item.earmarkedTagId).length;

	return (
		<Page title="Vesta">
			<CardNav>
				<CardLink to="/shopping" detail={entries && `${toBuy} to buy`}>
					Shopping list
				</CardLink>
				<CardLink
					to="/pantry"
					detail={
						items &&
						(toTag
							? `${toTag} to tag`
							: `${items.length} ${items.length === 1 ? "item" : "items"}`)
					}
				>
					Pantry
				</CardLink>
				<CardLink to="/settings">Settings</CardLink>
			</CardNav>
		</Page>
	);
}
