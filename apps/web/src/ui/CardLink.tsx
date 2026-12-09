import type { ComponentProps, ReactNode } from "react";
import { Link } from "react-router";
import styles from "./CardLink.module.css";

// A column of big link cards: <CardNav><CardLink to="/x">X</CardLink></CardNav>
export function CardNav({ children }: { children: ReactNode }) {
	return <nav className={styles.nav}>{children}</nav>;
}

export function CardLink(props: ComponentProps<typeof Link>) {
	return <Link className={styles.card} {...props} />;
}
