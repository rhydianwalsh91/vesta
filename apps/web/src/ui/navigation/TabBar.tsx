import type { ReactNode } from "react";
import { NavLink } from "react-router";
import styles from "./TabBar.module.css";

// The bar along the bottom of every page, like a phone app's:
// <TabBar><TabLink to="/x" icon={<XIcon />}>X</TabLink></TabBar>
export function TabBar({ children }: { children: ReactNode }) {
	return <nav className={styles.bar}>{children}</nav>;
}

// NavLink marks the current page's tab with aria-current="page", which the
// CSS highlights. end: only the exact path counts, so "/" isn't lit everywhere.
export function TabLink({
	to,
	end,
	icon,
	children,
}: {
	to: string;
	end?: boolean;
	icon: ReactNode;
	children: ReactNode;
}) {
	return (
		<NavLink to={to} end={end} className={styles.tab}>
			{icon}
			{children}
		</NavLink>
	);
}

// A tab that does something instead of going somewhere (Add). Its icon sits
// on a mint fill so it stands out from the page tabs.
export function TabButton({
	icon,
	onClick,
	children,
}: {
	icon: ReactNode;
	onClick: () => void;
	children: ReactNode;
}) {
	return (
		<button
			type="button"
			className={`${styles.tab} ${styles.action}`}
			onClick={onClick}
		>
			{icon}
			{children}
		</button>
	);
}
