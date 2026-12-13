import { type CSSProperties, useId } from "react";
import styles from "./SegmentedControl.module.css";

// iOS's segmented control: one choice of a few, side by side. Underneath it's
// native radio buttons, so arrow keys and screen readers work as they should.
// options: [value, label] pairs, in order.
export function SegmentedControl<T extends string>({
	label,
	value,
	options,
	disabled,
	onChange,
}: {
	label: string;
	value: T;
	options: readonly (readonly [T, string])[];
	disabled?: boolean;
	onChange: (value: T) => void;
}) {
	const name = useId();
	const index = options.findIndex(([v]) => v === value);
	return (
		<div
			role="radiogroup"
			aria-label={label}
			className={styles.control}
			data-empty={index < 0}
			style={{ "--index": index, "--count": options.length } as CSSProperties}
		>
			{options.map(([v, text]) => (
				<label key={v} className={styles.option}>
					<input
						className="visually-hidden"
						type="radio"
						name={name}
						value={v}
						checked={v === value}
						disabled={disabled}
						onChange={() => onChange(v)}
					/>
					{text}
				</label>
			))}
		</div>
	);
}
