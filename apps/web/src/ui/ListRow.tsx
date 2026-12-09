import type { ReactNode } from "react";
import styles from "./ListRow.module.css";

// trailing sits on the right: a quantity, a location, later a button.
export function ListRow({
	children,
	trailing,
}: {
	children: ReactNode;
	trailing?: ReactNode;
}) {
	return (
		<li className={styles.row}>
			{children}
			{trailing && <span className={styles.trailing}>{trailing}</span>}
		</li>
	);
}
