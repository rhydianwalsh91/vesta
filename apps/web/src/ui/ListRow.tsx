import type { ReactNode } from "react";
import styles from "./ListRow.module.css";

// trailing sits on the right (a quantity, a location, buttons).
// details opens underneath the row (an edit panel, an error).
export function ListRow({
	children,
	trailing,
	details,
}: {
	children: ReactNode;
	trailing?: ReactNode;
	details?: ReactNode;
}) {
	return (
		<li className={styles.item}>
			<div className={styles.row}>
				{children}
				{trailing && <span className={styles.trailing}>{trailing}</span>}
			</div>
			{details && <div className={styles.details}>{details}</div>}
		</li>
	);
}
