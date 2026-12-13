import { useState } from "react";
import { Outlet, useLocation } from "react-router";
import { AddForm, type AddTarget, type OpenAdd } from "./AddForm";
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
// the list. Pages can open it too (useOutletContext<OpenAdd>()), on a given
// tab with a name already typed in.
export function Layout() {
	const { pathname } = useLocation();
	// What the sheet adds to (and any name to start with); null while it's shut.
	const [adding, setAdding] = useState<{
		target: AddTarget;
		name?: string;
	} | null>(null);
	const openAdd: OpenAdd = (target, name) => setAdding({ target, name });

	return (
		<>
			<Outlet context={openAdd} />
			{/* Scan is full screen, with its own close button. */}
			{pathname !== "/scan" && (
				<TabBar
					action={
						<TabButton
							icon={PlusIcon}
							label="Add"
							onClick={() =>
								openAdd(pathname === "/pantry" ? "pantry" : "shopping")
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
			)}
			<Sheet open={adding !== null} onClose={() => setAdding(null)} title="Add">
				{adding && (
					<AddForm
						target={adding.target}
						name={adding.name}
						onTarget={(target) => openAdd(target)}
						onClose={() => setAdding(null)}
					/>
				)}
			</Sheet>
		</>
	);
}
