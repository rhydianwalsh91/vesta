import type { ComponentProps, ReactNode } from "react";
import styles from "./Checkbox.module.css";

// A native checkbox with its label text. type comes last so it can't be overridden.
export function Checkbox({
	children,
	...props
}: ComponentProps<"input"> & { children: ReactNode }) {
	return (
		<label className={styles.label}>
			<input className={styles.box} {...props} type="checkbox" />
			{children}
		</label>
	);
}
