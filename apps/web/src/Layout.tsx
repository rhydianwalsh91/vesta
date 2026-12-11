import { Outlet } from "react-router";
import { HomeIcon, PantryIcon, ShoppingIcon, TabBar, TabLink } from "./ui";

// Every page sits above the tab bar, like a phone app.
export function Layout() {
	return (
		<>
			<Outlet />
			<TabBar>
				<TabLink to="/" end icon={<HomeIcon />}>
					Home
				</TabLink>
				<TabLink to="/pantry" icon={<PantryIcon />}>
					Pantry
				</TabLink>
				<TabLink to="/shopping" icon={<ShoppingIcon />}>
					Shopping
				</TabLink>
			</TabBar>
		</>
	);
}
