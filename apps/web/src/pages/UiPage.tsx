import { AISLES } from "@vesta/shared";
import { useState } from "react";
import {
	AisleIcon,
	Alert,
	Button,
	Card,
	CardLink,
	CardNav,
	Checkbox,
	ChevronIcon,
	Chip,
	ChipRow,
	CloseIcon,
	Field,
	Form,
	HomeIcon,
	InfoIcon,
	Input,
	List,
	ListRow,
	MoreIcon,
	OptionsIcon,
	Page,
	PantryIcon,
	PickerRow,
	PlusIcon,
	ScanIcon,
	SearchInput,
	Section,
	SegmentedControl,
	Select,
	SettingsIcon,
	Sheet,
	ShoppingIcon,
	SkeletonList,
	StatusPill,
	Stepper,
} from "../ui";
import styles from "./UiPage.module.css";

const LEFT = [
	["in", "Plenty"],
	["low", "Low"],
	["out", "Out"],
] as const;

// Every ui component on one page, grouped like the ui/ folders. Look here after
// changing a component, in light and dark mode. New components get a demo here.
export function UiPage() {
	const [qty, setQty] = useState(2);
	const [ticked, setTicked] = useState(true);
	const [sheetOpen, setSheetOpen] = useState(false);
	const [left, setLeft] = useState<"in" | "low" | "out">("low");
	const [chip, setChip] = useState("all");
	const [aisle, setAisle] = useState("Milk, cheese & eggs");
	const [held, setHeld] = useState(0);

	return (
		<Page
			title="Components"
			action={
				<Button variant="plain" icon aria-label="About this page">
					<InfoIcon />
				</Button>
			}
		>
			<p>
				Every component in <code>src/ui</code>, grouped by folder. Page is this
				whole page; each block is a Section.
			</p>

			<Section title="Buttons">
				<div className={styles.demos}>
					<div className={styles.row}>
						<Button variant="primary">Primary</Button>
						<Button>Secondary</Button>
						<Button variant="neutral">Neutral</Button>
					</div>
					<div className={styles.row}>
						<Button variant="plain">Plain</Button>
						<Button variant="destructive">Destructive</Button>
						<Button disabled>Disabled</Button>
					</div>
					<div className={styles.row}>
						<Button icon aria-label="Increase">
							<PlusIcon />
						</Button>
						<Button variant="neutral" icon aria-label="Close">
							<CloseIcon />
						</Button>
						<Button variant="plain" icon aria-label="More">
							<MoreIcon />
						</Button>
					</div>
				</div>
			</Section>

			<Section title="Feedback">
				<div className={styles.demos}>
					<Alert>Couldn't save that. Try again.</Alert>
					<div className={styles.row}>
						<StatusPill status="low" />
						<StatusPill status="out" />
					</div>
					<SkeletonList rows={2} />
				</div>
			</Section>

			<Section title="Forms">
				<div className={styles.demos}>
					<SearchInput placeholder="Search" aria-label="Search" />
					<ChipRow label="Filter">
						{["all", "low", "out", "cupboard", "bathroom"].map((c) => (
							<Chip key={c} selected={chip === c} onClick={() => setChip(c)}>
								{c[0]?.toUpperCase() + c.slice(1)}
							</Chip>
						))}
					</ChipRow>
					<SegmentedControl
						label="How much is left"
						value={left}
						options={LEFT}
						onChange={setLeft}
					/>
					<List>
						<PickerRow
							label="Aisle"
							display={aisle}
							value={aisle}
							onChange={(e) => setAisle(e.target.value)}
						>
							<option>Fruit & veg</option>
							<option>Milk, cheese & eggs</option>
							<option>Other</option>
						</PickerRow>
					</List>
					<Form onSubmit={(e) => e.preventDefault()}>
						<Field label="Name">
							<Input placeholder="e.g. Olive oil" />
						</Field>
						<Field label="Select (being replaced by PickerRow)">
							<Select defaultValue="dairy">
								<option value="produce">Fruit & veg</option>
								<option value="dairy">Milk, cheese & eggs</option>
								<option value="other">Other</option>
							</Select>
						</Field>
						<Button type="submit" variant="primary">
							Save
						</Button>
					</Form>
					<Form inline onSubmit={(e) => e.preventDefault()}>
						<Input aria-label="Item to add" placeholder="Inline form" />
						<Button type="submit" variant="primary">
							Add
						</Button>
					</Form>
					<Stepper label="Quantity" value={qty} onChange={setQty} />
				</div>
			</Section>

			<Section title="Lists" action={<Button variant="plain">See all</Button>}>
				<List>
					<ListRow>Plain row</ListRow>
					<ListRow
						trailing={
							<>
								Cupboard
								<ChevronIcon size={18} />
							</>
						}
					>
						With trailing text
					</ListRow>
					<ListRow
						leadingActions={<Button variant="primary">Restocked</Button>}
						actions={
							<>
								<Button variant="neutral">More</Button>
								<Button variant="destructive">Remove</Button>
							</>
						}
					>
						Swipe either way
					</ListRow>
					<ListRow onLongPress={() => setHeld(held + 1)}>
						Hold me (held {held} times)
					</ListRow>
					<ListRow>
						<Checkbox
							checked={ticked}
							onChange={(e) => setTicked(e.target.checked)}
						>
							Round checkbox
						</Checkbox>
					</ListRow>
				</List>
			</Section>

			<Section title="Layout">
				<div className={styles.tiles}>
					<Card to="/shopping">
						<strong className="tabular">3</strong>to buy
					</Card>
					<Card>A card</Card>
				</div>
			</Section>

			<Section title="Icons">
				<div className={styles.row}>
					<HomeIcon />
					<InfoIcon />
					<PantryIcon />
					<PlusIcon />
					<ShoppingIcon />
					<ScanIcon />
					<SettingsIcon />
					<OptionsIcon />
					<MoreIcon />
					<ChevronIcon />
					<CloseIcon />
				</div>
				<p>AisleIcon, one per aisle:</p>
				<div className={styles.row}>
					{AISLES.map((aisle) => (
						<AisleIcon key={aisle} aisle={aisle} />
					))}
				</div>
			</Section>

			<Section title="Overlays">
				<Button onClick={() => setSheetOpen(true)}>Open a sheet</Button>
				<Sheet
					open={sheetOpen}
					onClose={() => setSheetOpen(false)}
					title="Sheet"
				>
					<p>
						Close with the close button, Escape, or a tap on the dimmed page.
					</p>
				</Sheet>
			</Section>

			<Section title="Navigation">
				<p>
					TabBar, TabLink and TabButton (Add): the floating bar along the bottom
					of every page.
				</p>
				<CardNav>
					<CardLink to="/">Home</CardLink>
					<CardLink to="/shopping" detail="3 to buy">
						Shopping list
					</CardLink>
				</CardNav>
			</Section>
		</Page>
	);
}
