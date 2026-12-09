import type { ReactNode } from "react";
import styles from "./Section.module.css";

// A titled block within a page: an aisle on the list, later a card on Today.
export function Section({
	title,
	children,
}: {
	title: string;
	children: ReactNode;
}) {
	return (
		<section className={styles.section}>
			<h2 className={styles.title}>{title}</h2>
			{children}
		</section>
	);
}
