import type { ReactNode } from "react";

// React 19 moves a <title> rendered anywhere up into <head>, so each page names its tab.
export function Page({
	title,
	children,
}: {
	title: string;
	children: ReactNode;
}) {
	return (
		<>
			<title>{title}</title>
			<h1>{title}</h1>
			{children}
		</>
	);
}
