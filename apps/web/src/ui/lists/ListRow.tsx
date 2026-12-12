import type { ReactNode } from "react";
import styles from "./ListRow.module.css";

// trailing sits on the right (a quantity, a location, buttons).
// details opens underneath the row (an edit panel, an error).
// actions are hidden off the right edge: swipe the row left to show them,
// like iOS Mail. A keyboard reaches them with Tab.
export function ListRow({
	children,
	trailing,
	details,
	actions,
}: {
	children: ReactNode;
	trailing?: ReactNode;
	details?: ReactNode;
	actions?: ReactNode;
}) {
	const row = (
		<div className={styles.row}>
			{children}
			{trailing && <span className={styles.trailing}>{trailing}</span>}
		</div>
	);
	return (
		<li className={styles.item}>
			{actions ? (
				<div className={styles.swipe}>
					{row}
					<div className={styles.actions}>{actions}</div>
				</div>
			) : (
				row
			)}
			{details && <div className={styles.details}>{details}</div>}
		</li>
	);
}
