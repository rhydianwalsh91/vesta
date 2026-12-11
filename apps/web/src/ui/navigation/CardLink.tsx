import type { ComponentProps, ReactNode } from "react";
import { Link } from "react-router";
import styles from "./CardLink.module.css";

// A column of big link cards: <CardNav><CardLink to="/x">X</CardLink></CardNav>
export function CardNav({ children }: { children: ReactNode }) {
	return <nav className={styles.nav}>{children}</nav>;
}

// detail: a short muted note on the right, like "3 to buy".
export function CardLink({
	detail,
	children,
	...props
}: ComponentProps<typeof Link> & { detail?: ReactNode }) {
	return (
		<Link className={styles.card} {...props}>
			{children}
			{detail && <span className={styles.detail}>{detail}</span>}
		</Link>
	);
}
