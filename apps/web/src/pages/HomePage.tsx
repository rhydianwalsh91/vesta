import { CardLink, CardNav, Page } from "../ui";

export function HomePage() {
	return (
		<Page title="Vesta">
			<CardNav>
				<CardLink to="/pantry">Pantry</CardLink>
				<CardLink to="/shopping">Shopping list</CardLink>
			</CardNav>
		</Page>
	);
}
