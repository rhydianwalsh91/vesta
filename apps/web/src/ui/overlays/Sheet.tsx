import { X } from "lucide-react";
import {
	animate,
	motion,
	useDragControls,
	useMotionValue,
	useMotionValueEvent,
	useReducedMotion,
	useTransform,
} from "motion/react";
import { type ReactNode, useEffect, useRef, useState } from "react";
import { Button } from "../buttons/Button";
import styles from "./Sheet.module.css";

// iOS-style spring: quick and smooth, no overshoot.
const SPRING = { type: "spring", duration: 0.35, bounce: 0 } as const;
// The medium detent: a sheet taller than this share of the screen opens this
// tall, and drags up to its full height (the large detent, up to 92%).
const MEDIUM = 0.55;

// The fields that bring up the keyboard.
const TEXT_FIELD =
	"input:is([type=text], [type=search], :not([type])), textarea";

// A panel that slides up from the bottom over the page. It's a native modal
// <dialog>, so focus stays inside, the page behind can't be tapped, and Escape
// closes it. Drag the grabber or title down to dismiss, or up to expand.
export function Sheet({
	open,
	onClose,
	title,
	children,
}: {
	open: boolean;
	onClose: () => void;
	title: string;
	children: ReactNode;
}) {
	const dialog = useRef<HTMLDialogElement>(null);
	const panel = useRef<HTMLDivElement>(null);
	const heading = useRef<HTMLHeadingElement>(null);
	const reduce = useReducedMotion();
	const spring = reduce ? { duration: 0 } : SPRING;
	const drag = useDragControls();
	// How far down the panel is pushed: 0 is fully open (large).
	const y = useMotionValue(0);
	// The stops for y, measured when it opens and when a drag starts (not on
	// every frame): hidden is the panel's height, medium where the medium
	// detent sits (0 when the sheet is short enough to open in full).
	const stops = useRef({ hidden: 0, medium: 0 });
	const measure = () => {
		const hidden = panel.current?.offsetHeight ?? 0;
		const room = dialog.current?.clientHeight ?? window.innerHeight;
		const medium = hidden - Math.round(room * MEDIUM);
		// Only worth a stop if it hides a fair bit: a few pixels is a stutter.
		stops.current = { hidden, medium: medium > room * 0.15 ? medium : 0 };
		return stops.current;
	};
	// The dim behind fades as the sheet is dragged away.
	const dim = useTransform(y, (v) => {
		const { hidden, medium } = stops.current;
		return Math.min(1, Math.max(0, (hidden - v) / (hidden - medium || 1)));
	});
	// Typing at the medium detent opens it in full, out of the keyboard's way.
	const expand = () => y.get() > 0 && animate(y, 0, spring);
	// Fully open. Until then the content doesn't scroll: a finger on it drags
	// the sheet instead, like iOS. Scrolling while the sheet also slid up made
	// the content jump, and iOS's bounce at the top counted as a scroll.
	const [full, setFull] = useState(false);
	useMotionValueEvent(y, "change", (v) => setFull(v <= 0));

	// While it slides shut, keep showing what it showed: pages often empty a
	// sheet the moment it's closed ({item && <Details />}). Once it's fully
	// shut, show nothing, so the next open starts fresh (no text left in a
	// field, no old "Added" message).
	const shown = useRef({ title, children });
	if (open) shown.current = { title, children };
	const [shut, setShut] = useState(!open);
	if (open && shut) setShut(false);
	const isOpen = useRef(open);
	isOpen.current = open;

	// biome-ignore lint/correctness/useExhaustiveDependencies: measure only reads refs
	useEffect(() => {
		const d = dialog.current;
		if (!d) return;
		const transition = reduce ? { duration: 0 } : SPRING;
		if (open && !d.open) {
			d.showModal();
			// Ready to type, or else on the title, so a screen reader says what
			// opened (the dialog would otherwise focus the close button).
			(d.querySelector<HTMLElement>(TEXT_FIELD) ?? heading.current)?.focus({
				preventScroll: true,
			});
			const { hidden, medium } = measure();
			y.jump(hidden);
			animate(y, medium, transition);
		}
		if (!open && d.open)
			animate(y, measure().hidden, transition).then(() => {
				// Opened again while sliding shut: leave it open.
				if (isOpen.current) return;
				d.close();
				setShut(true);
			});
	}, [open, y, reduce]);

	// iPhone Safari puts the keyboard over the page instead of shrinking it,
	// and scrolls to show the field being typed in. So while it's open, the
	// dialog follows the part of the screen you can see, keeping the sheet on
	// top of the keyboard instead of under it.
	useEffect(() => {
		const d = dialog.current;
		const view = window.visualViewport;
		if (!open || !d || !view) return;
		const fit = () => {
			d.style.top = `${view.offsetTop}px`;
			d.style.height = `${view.height}px`;
		};
		fit();
		view.addEventListener("resize", fit);
		view.addEventListener("scroll", fit);
		return () => {
			view.removeEventListener("resize", fit);
			view.removeEventListener("scroll", fit);
		};
	}, [open]);

	return (
		<dialog
			ref={dialog}
			className={styles.sheet}
			// Escape: slide shut instead of vanishing.
			onCancel={(e) => {
				e.preventDefault();
				onClose();
			}}
			onClose={onClose}
		>
			<motion.div
				className={styles.dim}
				style={{ opacity: dim }}
				onClick={onClose}
			/>
			<motion.div
				ref={panel}
				className={styles.panel}
				style={{ y }}
				drag="y"
				dragControls={drag}
				dragListener={false}
				dragConstraints={{ top: 0 }}
				dragElastic={{ top: 0.05, bottom: 1 }}
				dragMomentum={false}
				onDragStart={measure}
				onDragEnd={(_, { velocity }) => {
					// Where a flick would carry it, then the nearest stop.
					const to = y.get() + velocity.y * 0.2;
					const { hidden, medium } = stops.current;
					const stop = [0, medium, hidden].reduce((a, b) =>
						Math.abs(b - to) < Math.abs(a - to) ? b : a,
					);
					if (stop === hidden) onClose();
					else animate(y, stop, spring);
				}}
			>
				{/* The handle: the grabber and title. The content below scrolls. */}
				<div className={styles.handle} onPointerDown={(e) => drag.start(e)}>
					<div className={styles.grabber} />
					<div className={styles.header}>
						<h2 ref={heading} className={styles.title} tabIndex={-1}>
							{shown.current.title}
						</h2>
						<Button
							variant="neutral"
							icon
							aria-label="Close"
							onClick={onClose}
							// A tap, not the start of a drag.
							onPointerDown={(e) => e.stopPropagation()}
						>
							<X />
						</Button>
					</div>
				</div>
				{/* biome-ignore lint/a11y/noStaticElementInteractions: drags, wheels and focus only move the sheet */}
				<div
					className={styles.content}
					data-full={full}
					// At the medium detent: a finger drags the sheet, a mouse wheel opens it in full.
					onPointerDown={(e) => !full && drag.start(e)}
					onWheel={expand}
					onFocus={(e) => e.target.matches(TEXT_FIELD) && expand()}
				>
					{!shut && shown.current.children}
				</div>
			</motion.div>
		</dialog>
	);
}
