import { useState } from "react";
import { Outlet, useLocation } from "react-router";
import { AddForm, type AddTarget } from "./AddForm";
import {
	HomeIcon,
	PantryIcon,
	PlusIcon,
	Sheet,
	ShoppingIcon,
	TabBar,
	TabButton,
	TabLink,
} from "./ui";

// Every page sits above the floating tab bar, like a phone app. Add opens a
// sheet that starts on the pantry when you're on the pantry page, otherwise
// the list.
export function Layout() {
	const { pathname } = useLocation();
	// What the sheet adds to; null while it's shut.
	const [adding, setAdding] = useState<AddTarget | null>(null);

	return (
		<>
			<Outlet />
			<TabBar
				action={
					<TabButton
						icon={PlusIcon}
						label="Add"
						onClick={() =>
							setAdding(pathname === "/pantry" ? "pantry" : "shopping")
						}
					/>
				}
			>
				<TabLink to="/" end icon={HomeIcon}>
					Home
				</TabLink>
				<TabLink to="/pantry" icon={PantryIcon}>
					Pantry
				</TabLink>
				<TabLink to="/shopping" icon={ShoppingIcon}>
					Shopping
				</TabLink>
			</TabBar>
			<Sheet open={adding !== null} onClose={() => setAdding(null)} title="Add">
				{adding && (
					<AddForm
						target={adding}
						onTarget={setAdding}
						onClose={() => setAdding(null)}
					/>
				)}
			</Sheet>
		</>
	);
}
