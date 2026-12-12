import { useState } from "react";
import { Field, Page, Section, Select } from "../ui";
import { LocationsSection } from "./LocationsSection";

// Where Vesta is set up. The theme is saved on this device (index.html
// applies it before the page first draws); locations are saved for the household.
export function SettingsPage() {
	const [theme, setTheme] = useState(
		document.documentElement.dataset.theme ?? "light",
	);

	return (
		<Page title="Settings">
			<Section title="Appearance">
				<Field label="Theme">
					<Select
						value={theme}
						onChange={(e) => {
							const next = e.target.value;
							localStorage.setItem("theme", next);
							document.documentElement.dataset.theme = next;
							setTheme(next);
						}}
					>
						<option value="light">Light</option>
						<option value="dark">Dark</option>
					</Select>
				</Field>
			</Section>
			<LocationsSection />
		</Page>
	);
}
