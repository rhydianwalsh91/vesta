import type { ComponentProps, ReactNode } from "react";
import styles from "./Chip.module.css";

// A pill to tap: a filter (selected shows it's on) or a suggestion to add.
export function Chip({
	selected,
	...props
}: ComponentProps<"button"> & { selected?: boolean }) {
	return (
		<button
			type="button"
			className={styles.chip}
			aria-pressed={selected}
			{...props}
		/>
	);
}

// Chips in one line that scrolls sideways, edge to edge of the screen.
export function ChipRow({
	label,
	children,
}: {
	label: string;
	children: ReactNode;
}) {
	return (
		<fieldset className={styles.row} aria-label={label}>
			{children}
		</fieldset>
	);
}
