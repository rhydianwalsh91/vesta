import { Minus, Plus } from "lucide-react";
import { Button } from "../buttons/Button";
import styles from "./Stepper.module.css";

// − value +. <output> is announced by screen readers when the value changes.
export function Stepper({
	value,
	min = 1,
	label,
	disabled,
	onChange,
}: {
	value: number;
	min?: number;
	label: string;
	disabled?: boolean;
	onChange: (value: number) => void;
}) {
	return (
		<fieldset className={styles.stepper} aria-label={label}>
			<Button
				variant="neutral"
				icon
				aria-label="Decrease"
				disabled={disabled || value <= min}
				onClick={() => onChange(value - 1)}
			>
				<Minus />
			</Button>
			<output className={styles.value}>{value}</output>
			<Button
				variant="neutral"
				icon
				aria-label="Increase"
				disabled={disabled}
				onClick={() => onChange(value + 1)}
			>
				<Plus />
			</Button>
		</fieldset>
	);
}
