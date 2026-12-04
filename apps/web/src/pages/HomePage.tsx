import { Link } from "react-router";

export function HomePage() {
	return (
		<>
			<h1>Vesta</h1>
			<nav>
				<Link to="/pantry">Pantry</Link>
				<Link to="/shopping">Shopping list</Link>
			</nav>
		</>
	);
}
