import { GripVertical } from "lucide-react";
import { Reorder, useDragControls } from "motion/react";
import { type ReactNode, useRef } from "react";
import listStyles from "./List.module.css";
import rowStyles from "./ListRow.module.css";
import styles from "./ReorderList.module.css";

// A List whose rows you put in order: drag one by its grip, like iOS's edit
// mode. With a keyboard, focus a row, Space picks it up, the arrows move it
// and Space puts it down (all motion's Reorder). The rest of a row scrolls
// the page as usual.
// onReorder: every move, as it happens (show it). onDrop: once a drag ends,
// or after each keyboard move (save it).
export function ReorderList({
	ids,
	onReorder,
	onDrop,
	children,
}: {
	ids: string[];
	onReorder: (ids: string[]) => void;
	onDrop: (ids: string[]) => void;
	children: (id: string) => ReactNode;
}) {
	// moved: dragged somewhere new, so dropping it is worth saving.
	const drag = useRef({ active: false, moved: false, ids });
	drag.current.ids = ids;
	return (
		<Reorder.Group
			as="ul"
			axis="y"
			values={ids}
			className={listStyles.list}
			onReorder={(next) => {
				onReorder(next);
				if (drag.current.active) drag.current.moved = true;
				else onDrop(next);
			}}
		>
			{ids.map((id) => (
				<Row
					key={id}
					id={id}
					onDragStart={() => {
						drag.current.active = true;
					}}
					onDragEnd={() => {
						const { moved, ids } = drag.current;
						drag.current.active = drag.current.moved = false;
						if (moved) onDrop(ids);
					}}
				>
					{children(id)}
				</Row>
			))}
		</Reorder.Group>
	);
}

function Row({
	id,
	onDragStart,
	onDragEnd,
	children,
}: {
	id: string;
	onDragStart: () => void;
	onDragEnd: () => void;
	children: ReactNode;
}) {
	const controls = useDragControls();
	return (
		<Reorder.Item
			value={id}
			className={rowStyles.item}
			dragListener={false}
			dragControls={controls}
			// Lifted while it moves, over the rows it passes.
			whileDrag={{ scale: 1.03, boxShadow: "var(--shadow-float)" }}
			onDragStart={onDragStart}
			onDragEnd={onDragEnd}
		>
			<div className={rowStyles.row}>
				{children}
				<span
					className={styles.grip}
					onPointerDown={(e) => controls.start(e)}
					aria-hidden
				>
					<GripVertical size={20} />
				</span>
			</div>
		</Reorder.Item>
	);
}
