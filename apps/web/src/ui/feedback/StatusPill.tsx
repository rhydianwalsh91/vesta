import styles from "./StatusPill.module.css";

const LABELS = { low: "Low", out: "Out" };

// How much is left, in words: amber Low, red Out. Plenty shows nothing.
export function StatusPill({ status }: { status: "low" | "out" }) {
	return (
		<span className={styles.pill} data-status={status}>
			{LABELS[status]}
		</span>
	);
}
