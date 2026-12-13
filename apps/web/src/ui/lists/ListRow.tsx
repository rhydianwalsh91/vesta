import { motion } from "motion/react";
import {
	type MouseEvent,
	type PointerEvent,
	type ReactNode,
	useLayoutEffect,
	useRef,
} from "react";
import styles from "./ListRow.module.css";

// trailing sits on the right, in grey (a quantity, a value, a chevron).
// details opens underneath the row (a message, an error).
// actions are hidden off the right edge: swipe the row left to show them, like
// iOS Mail. leadingActions are off the left edge: swipe right. Tapping one
// slides the row shut again. A keyboard reaches them with Tab.
// onLongPress: press and hold (or right-click) for more, like a context menu.
// layoutId: the row glides to wherever it next appears, even in another list
// (a ticked item moving down to Done). Give it something unique, like an id.
export function ListRow({
	children,
	trailing,
	details,
	actions,
	leadingActions,
	onLongPress,
	layoutId,
}: {
	children: ReactNode;
	trailing?: ReactNode;
	details?: ReactNode;
	actions?: ReactNode;
	leadingActions?: ReactNode;
	onLongPress?: () => void;
	layoutId?: string;
}) {
	const swipe = useRef<HTMLDivElement>(null);
	const leading = useRef<HTMLDivElement>(null);
	// Back to the row itself, past the leading actions.
	const shut = () =>
		swipe.current?.scrollTo({
			left: leading.current?.offsetWidth ?? 0,
			behavior: "smooth",
		});
	const hold = useLongPress(onLongPress);
	// Start on the row, scrolled just past the leading actions. Only on mount,
	// or when the leading actions come or go: doing it on every render would
	// snap a row back mid-slide. If they change width (a new label), a row at
	// rest stays at rest; one swiped open is left alone.
	const hasLeading = !!leadingActions;
	useLayoutEffect(() => {
		const row = swipe.current;
		const lead = leading.current;
		if (!row) return;
		let width = (hasLeading && lead?.offsetWidth) || 0;
		row.scrollLeft = width;
		if (!hasLeading || !lead) return;
		const keepAtRest = new ResizeObserver(() => {
			const atRest = Math.abs(row.scrollLeft - width) < 1;
			width = lead.offsetWidth;
			if (atRest) row.scrollLeft = width;
		});
		keepAtRest.observe(lead);
		return () => keepAtRest.disconnect();
	}, [hasLeading]);

	const row = (
		<div className={styles.row} data-hold={!!onLongPress} {...hold}>
			{children}
			{trailing && <span className={styles.trailing}>{trailing}</span>}
		</div>
	);
	return (
		<motion.li
			className={styles.item}
			// position: slide only, never stretch (which would squash the text).
			layout={layoutId ? "position" : undefined}
			layoutId={layoutId}
			transition={{ type: "spring", duration: 0.35, bounce: 0 }}
		>
			{actions || leadingActions ? (
				<div ref={swipe} className={styles.swipe}>
					{leadingActions && (
						<div
							ref={leading}
							className={`${styles.actions} ${styles.leading}`}
							onClickCapture={shut}
						>
							{leadingActions}
						</div>
					)}
					{row}
					{actions && (
						<div className={styles.actions} onClickCapture={shut}>
							{actions}
						</div>
					)}
				</div>
			) : (
				row
			)}
			{details && <div className={styles.details}>{details}</div>}
		</motion.li>
	);
}

// Half a second's press. A scroll or swipe cancels it (iOS sends
// pointercancel), and the tap that ends a long press is swallowed, so holding
// a shopping row doesn't also tick it.
function useLongPress(onLongPress?: () => void) {
	const timer = useRef<number>(undefined);
	const fired = useRef(false);
	if (!onLongPress) return {};
	const cancel = () => clearTimeout(timer.current);
	return {
		onPointerDown: (e: PointerEvent) => {
			if (e.pointerType === "mouse") return; // right-click covers mice
			fired.current = false;
			timer.current = window.setTimeout(() => {
				fired.current = true;
				navigator.vibrate?.(10);
				onLongPress();
			}, 500);
		},
		onPointerUp: cancel,
		onPointerLeave: cancel,
		onPointerCancel: cancel,
		onClickCapture: (e: MouseEvent) => {
			if (!fired.current) return;
			fired.current = false;
			e.preventDefault();
			e.stopPropagation();
		},
		onContextMenu: (e: MouseEvent) => {
			e.preventDefault();
			onLongPress();
		},
	};
}
