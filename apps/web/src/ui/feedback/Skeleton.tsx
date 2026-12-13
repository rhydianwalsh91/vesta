import { List } from "../lists/List";
import styles from "./Skeleton.module.css";

// Grey placeholder rows while a list loads, so the page has its shape at once.
// Screen readers hear "Loading" instead.
export function SkeletonList({ rows = 4 }: { rows?: number }) {
	return (
		<div role="status">
			<span className="visually-hidden">Loading</span>
			<div aria-hidden>
				<List>
					{Array.from({ length: rows }, (_, i) => (
						// biome-ignore lint/suspicious/noArrayIndexKey: fixed placeholders
						<li key={i} className={styles.row}>
							<span className={styles.icon} />
							<span
								className={styles.line}
								style={{ width: `${40 + ((i * 23) % 35)}%` }}
							/>
						</li>
					))}
				</List>
			</div>
		</div>
	);
}
