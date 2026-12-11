import type { ReactNode } from "react";

// Line icons drawn on a 24px grid. They take the text colour (currentColor)
// and are hidden from screen readers: the label next to them says what they are.
function Icon({ children }: { children: ReactNode }) {
	return (
		<svg
			viewBox="0 0 24 24"
			width="24"
			height="24"
			fill="none"
			stroke="currentColor"
			strokeWidth={2}
			strokeLinecap="round"
			strokeLinejoin="round"
			aria-hidden="true"
		>
			{children}
		</svg>
	);
}

export const HomeIcon = () => (
	<Icon>
		<path d="M3 10 12 3l9 7v10a1 1 0 0 1-1 1h-5v-7H9v7H4a1 1 0 0 1-1-1Z" />
	</Icon>
);

// A jar: lid, body with shoulders, label band.
export const PantryIcon = () => (
	<Icon>
		<rect x="7" y="2" width="10" height="3" rx="1" />
		<path d="M7 5 5 8v11a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8l-2-3" />
		<path d="M5 11h14M5 17h14" />
	</Icon>
);

export const PlusIcon = () => (
	<Icon>
		<path d="M12 5v14M5 12h14" />
	</Icon>
);

// A trolley.
export const ShoppingIcon = () => (
	<Icon>
		<path d="M3 4h2l2.4 10.2a1 1 0 0 0 1 .8h8.9a1 1 0 0 0 1-.8L20 8H6" />
		<circle cx="9" cy="19" r="1.5" />
		<circle cx="17" cy="19" r="1.5" />
	</Icon>
);
