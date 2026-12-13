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

// Chips in one line that scrolls sideways, edge to edge of the screen. fit:
// one line that doesn't scroll, showing only the chips that fit whole (the
// first ones, so put the best first). Its height never changes, even empty.
export function ChipRow({
	label,
	fit = false,
	children,
}: {
	label: string;
	fit?: boolean;
	children: ReactNode;
}) {
	return (
		<fieldset className={styles.row} data-fit={fit} aria-label={label}>
			{children}
		</fieldset>
	);
}
