import type { ReactNode } from "react";
import styles from "./Section.module.css";

// A labelled block within a page: an aisle on the list, a location in the
// pantry. action sits at the end of the label's line ("See all", "Clear").
export function Section({
	title,
	action,
	children,
}: {
	title?: string;
	action?: ReactNode;
	children: ReactNode;
}) {
	return (
		<section className={styles.section}>
			{(title || action) && (
				<div className={styles.header}>
					{title && <h2 className={styles.title}>{title}</h2>}
					{action}
				</div>
			)}
			{children}
		</section>
	);
}
