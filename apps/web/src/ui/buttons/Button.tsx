import type { ComponentProps } from "react";
import styles from "./Button.module.css";

type ButtonProps = ComponentProps<"button"> & {
	// primary: the one main action (accent fill). secondary: accent-tinted.
	// neutral: grey (steppers, close). plain: accent text only (links, toolbar).
	// destructive: red text (Delete), confirmed before it acts.
	variant?: "primary" | "secondary" | "neutral" | "plain" | "destructive";
	// A round button for an icon. Give it an aria-label: icons are hidden
	// from screen readers, so otherwise the button has no name.
	icon?: boolean;
};

// type defaults to "button": a plain <button> inside a form submits it, which
// is rarely what you want. Pass type="submit" when you do.
export function Button({
	variant = "secondary",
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
