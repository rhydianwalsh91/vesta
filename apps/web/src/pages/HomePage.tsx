import { useQuery } from "@tanstack/react-query";
import type { CSSProperties, ReactNode } from "react";
import { Link } from "react-router";
import {
	AisleIcon,
	Card,
	List,
	LowIcon,
	OutIcon,
	PantryIcon,
	Section,
	SettingsIcon,
	ShoppingIcon,
	SkeletonList,
	StatusPill,
} from "../ui";
import { useAisles } from "../useAisles";
import styles from "./HomePage.module.css";
import { EntryRow, fetchList } from "./ListPage";
import { fetchPantry } from "./PantryPage";

// How many of the list's items Home shows; See all has the rest.
const PREVIEW = 5;

function greeting(hour: number) {
	if (hour < 12) return "Good morning";
	if (hour < 18) return "Good afternoon";
	return "Good evening";
}

// A glance at what needs doing: counts that lead to the right place, what's
// running low, and the top of the shopping list, tickable here. The queries
// share the list and pantry pages' cache, so moving between them doesn't
// load twice. Becomes Today in milestone 2.
export function HomePage() {
	const { data: entries, isPending: listLoading } = useQuery({
		queryKey: ["shopping"],
		queryFn: fetchList,
	});
	const { data: items } = useQuery({
		queryKey: ["pantry"],
		queryFn: fetchPantry,
	});
	const toBuy = entries?.filter((entry) => !entry.checked);
	const low = items?.filter((item) => item.status === "low");
	const out = items?.filter((item) => item.status === "out");
	// Out first: those are the more urgent.
	const running = [...(out ?? []), ...(low ?? [])];
	const { iconOf } = useAisles();
	const now = new Date();

	return (
		<>
			<title>Vesta</title>
			<header className={styles.header}>
				<div>
					<p className={styles.date}>
						{now.toLocaleDateString(undefined, {
							weekday: "long",
							day: "numeric",
							month: "long",
						})}
					</p>
					<h1>{greeting(now.getHours())}</h1>
				</div>
				<Link to="/settings" className={styles.settings} aria-label="Settings">
					<SettingsIcon />
				</Link>
			</header>

			<div className={styles.tiles}>
				<Tile
					to="/shopping"
					icon={<ShoppingIcon />}
					tint="var(--accent)"
					count={toBuy?.length}
					label="To buy"
				/>
				<Tile
					to="/pantry?in=low"
					icon={<LowIcon />}
					tint="var(--low)"
					count={low?.length}
					label="Running low"
				/>
				<Tile
					to="/pantry?in=out"
					icon={<OutIcon />}
					tint="var(--out)"
					count={out?.length}
					label="Run out"
				/>
				<Tile
					to="/pantry"
					icon={<PantryIcon />}
					tint="var(--secondary)"
					count={items?.length}
					label="In the pantry"
				/>
			</div>

			{running.length > 0 && (
				<Section title="Running low">
					<div className={styles.strip}>
						{running.map((item) => (
							<Link
								key={item.id}
								to={`/pantry?item=${item.id}`}
								className={styles.lowCard}
							>
								<AisleIcon icon={iconOf(item.category)} size={40} />
								<span className={styles.lowName}>{item.name}</span>
								{item.status !== "in" && <StatusPill status={item.status} />}
							</Link>
						))}
					</div>
				</Section>
			)}

			<Section
				title="Shopping list"
				action={
					<Link to="/shopping" className={styles.seeAll}>
						See all
					</Link>
				}
			>
				{listLoading ? (
					<SkeletonList rows={3} />
				) : toBuy && toBuy.length > 0 ? (
					<>
						<div className={styles.preview}>
							<List>
								{toBuy.slice(0, PREVIEW).map((entry) => (
									<EntryRow key={entry.id} entry={entry} />
								))}
							</List>
						</div>
						{toBuy.length > PREVIEW && (
							<p className={styles.more}>and {toBuy.length - PREVIEW} more</p>
						)}
					</>
				) : (
					<Card>
						<span className={styles.nothing}>Nothing to buy.</span>
					</Card>
				)}
			</Section>
		</>
	);
}

// A count that leads somewhere, like Reminders' lists: a tinted icon, the
// number, and what it counts. A dash while it loads.
function Tile({
	to,
	icon,
	tint,
	count,
	label,
}: {
	to: string;
	icon: ReactNode;
	tint: string;
	count: number | undefined;
	label: string;
}) {
	return (
		<Card to={to}>
			<span className={styles.tileTop}>
				<span
					className={styles.badge}
					style={{ "--tint": tint } as CSSProperties}
				>
					{icon}
				</span>
				<data className={styles.count} value={count}>
					{count ?? "–"}
				</data>
			</span>
			<span className={styles.label}>{label}</span>
		</Card>
	);
}
