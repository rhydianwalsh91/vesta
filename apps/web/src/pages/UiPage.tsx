import { AISLES } from "@vesta/shared";
import { useState } from "react";
import {
	AisleIcon,
	Alert,
	Button,
	CardLink,
	CardNav,
	Checkbox,
	CloseIcon,
	Field,
	Form,
	HomeIcon,
	InfoIcon,
	Input,
	List,
	ListRow,
	MoreIcon,
	Page,
	PantryIcon,
	PlusIcon,
	ScanIcon,
	Section,
	Select,
	Sheet,
	ShoppingIcon,
	Stepper,
} from "../ui";
import styles from "./UiPage.module.css";

// Every ui component on one page, grouped like the ui/ folders. Look here after
// changing a component, in light and dark mode. New components get a demo here.
export function UiPage() {
	const [qty, setQty] = useState(2);
	const [ticked, setTicked] = useState(true);
	const [open, setOpen] = useState(false);
	const [sheetOpen, setSheetOpen] = useState(false);

	return (
		<Page
			title="Components"
			action={
				<Button variant="ghost" icon aria-label="About this page">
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
						<Button>Default</Button>
						<Button variant="primary">Primary</Button>
						<Button variant="danger">Danger</Button>
						<Button variant="ghost">Ghost</Button>
						<Button disabled>Disabled</Button>
					</div>
					<div className={styles.row}>
						<Button icon aria-label="Increase">
							<PlusIcon />
						</Button>
						<Button variant="ghost" icon aria-label="More">
							<MoreIcon />
						</Button>
						<Button variant="ghost" icon aria-label="Delete">
							<CloseIcon />
						</Button>
					</div>
				</div>
			</Section>

			<Section title="Feedback">
				<Alert>Couldn't save that. Try again.</Alert>
			</Section>

			<Section title="Forms">
				<div className={styles.demos}>
					<Form onSubmit={(e) => e.preventDefault()}>
						<Field label="Name">
							<Input placeholder="e.g. Olive oil" />
						</Field>
						<Field label="Aisle">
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

			<Section title="Lists">
				<List>
					<ListRow>Plain row</ListRow>
					<ListRow trailing="Cupboard">With trailing text</ListRow>
					<ListRow
						actions={
							<>
								<Button variant="primary">Restocked</Button>
								<Button variant="danger">Remove</Button>
							</>
						}
					>
						Swipe left for actions
					</ListRow>
					<ListRow
						trailing={
							<>
								× {qty}
								<Button
									variant="ghost"
									icon
									aria-label="Edit"
									aria-expanded={open}
									onClick={() => setOpen(!open)}
								>
									<MoreIcon />
								</Button>
							</>
						}
						details={open && <p>Details open under the row.</p>}
					>
						<Checkbox
							checked={ticked}
							onChange={(e) => setTicked(e.target.checked)}
						>
							Checkbox, trailing and details (tap More)
						</Checkbox>
					</ListRow>
				</List>
			</Section>

			<Section title="Icons">
				<div className={styles.row}>
					<HomeIcon />
					<InfoIcon />
					<PantryIcon />
					<PlusIcon />
					<ShoppingIcon />
					<ScanIcon />
					<MoreIcon />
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
					TabBar, TabLink and TabButton (Add): the bar along the bottom of every
					page.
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
