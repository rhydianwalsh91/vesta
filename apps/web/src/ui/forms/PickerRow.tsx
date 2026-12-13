import { ChevronsUpDown } from "lucide-react";
import type { ComponentProps, ReactNode } from "react";
import { ListRow } from "../lists/ListRow";
import styles from "./PickerRow.module.css";

// A row in a List: the label on the left, the current choice and a chevron on
// the right. An invisible native <select> covers the row, so a tap opens
// iOS's own picker. display is the chosen option's text (the caller knows it).
export function PickerRow({
	label,
	display,
	...props
}: ComponentProps<"select"> & { label: string; display: ReactNode }) {
	return (
		<ListRow
			trailing={
				<>
					{display}
					<ChevronsUpDown size={16} aria-hidden />
				</>
			}
		>
			<label className={styles.label}>
				{label}
				<select className={styles.select} {...props} />
			</label>
		</ListRow>
	);
}
