import type { ReactNode } from "react";
import styles from "./Field.module.css";

// Wrapping the control in the <label> links the two, so tapping the label
// focuses the field and screen readers read the label out.
export function Field({
	label,
	children,
}: {
	label: string;
	children: ReactNode;
}) {
	return (
		// biome-ignore lint/a11y/noLabelWithoutControl: the control arrives as children
		<label className={styles.field}>
			{label}
			{children}
		</label>
	);
}
