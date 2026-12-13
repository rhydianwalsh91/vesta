import type { LucideIcon } from "lucide-react";
import type { ReactNode } from "react";
import { NavLink } from "react-router";
import styles from "./TabBar.module.css";

// The floating bar along the bottom of every page, like iOS 26's: the tabs in
// a frosted pill, and action (the round Add button) beside it.
// <TabBar action={<TabButton … />}><TabLink to="/x" icon={XIcon}>X</TabLink></TabBar>
export function TabBar({
	action,
	children,
}: {
	action?: ReactNode;
	children: ReactNode;
}) {
	return (
		<div className={styles.dock}>
			<nav className={styles.bar} aria-label="Main">
				{children}
			</nav>
			{action}
		</div>
	);
}

// NavLink marks the current page's tab with aria-current="page", which the
// CSS highlights; its icon also fills in. end: only the exact path counts, so
// "/" isn't lit everywhere.
export function TabLink({
	to,
	end,
	icon: Icon,
	children,
}: {
	to: string;
	end?: boolean;
	icon: LucideIcon;
	children: ReactNode;
}) {
	return (
		<NavLink to={to} end={end} className={styles.tab}>
			{({ isActive }) => (
				<>
					<Icon
						size={24}
						strokeWidth={isActive ? 2.25 : 1.75}
						fill={isActive ? "currentColor" : "none"}
						fillOpacity={0.2}
					/>
					{children}
				</>
			)}
		</NavLink>
	);
}

// The round accent button beside the tabs: it does something (Add) instead of
// going somewhere. label names it for screen readers; there's no visible text.
export function TabButton({
	icon: Icon,
	label,
	onClick,
}: {
	icon: LucideIcon;
	label: string;
	onClick: () => void;
}) {
	return (
		<button
			type="button"
			className={styles.action}
			aria-label={label}
			onClick={onClick}
		>
			<Icon size={28} strokeWidth={2.25} />
		</button>
	);
}
