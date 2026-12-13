import type { ReactNode } from "react";
import { Link } from "react-router";
import styles from "./Card.module.css";

// A white rounded panel on the page. With to, the whole card is a link.
export function Card({ to, children }: { to?: string; children: ReactNode }) {
	return to ? (
		<Link to={to} className={styles.card}>
			{children}
		</Link>
	) : (
		<div className={styles.card}>{children}</div>
	);
}
