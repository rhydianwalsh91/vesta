import type { ComponentProps } from "react";
import styles from "./Button.module.css";

type ButtonProps = ComponentProps<"button"> & {
	// ghost: no border or fill, for quiet buttons inside rows (⋯, ✕).
	variant?: "default" | "primary" | "danger" | "ghost";
	// A square button for a symbol (− + ✕). Give it an aria-label: a screen
	// reader can't tell what "✕" does.
	icon?: boolean;
};

// type defaults to "button": a plain <button> inside a form submits it, which
// is rarely what you want. Pass type="submit" when you do.
export function Button({
	variant = "default",
	icon = false,
	type = "button",
	...props
}: ButtonProps) {
	return (
		<button
			type={type}
			className={styles.button}
			data-variant={variant}
			data-icon={icon}
			{...props}
		/>
	);
}
