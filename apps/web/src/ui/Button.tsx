import type { ComponentProps } from "react";
import styles from "./Button.module.css";

type ButtonProps = ComponentProps<"button"> & {
	variant?: "default" | "primary";
};

// type defaults to "button": a plain <button> inside a form submits it, which
// is rarely what you want. Pass type="submit" when you do.
export function Button({
	variant = "default",
	type = "button",
	...props
}: ButtonProps) {
	return (
		<button
			type={type}
			className={styles.button}
			data-variant={variant}
			{...props}
		/>
	);
}
