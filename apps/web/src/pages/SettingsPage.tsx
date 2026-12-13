import { useState } from "react";
import { Page, Section, SegmentedControl } from "../ui";
import { AislesSection } from "./AislesSection";
import { LocationsSection } from "./LocationsSection";

const THEMES = [
	["system", "System"],
	["light", "Light"],
	["dark", "Dark"],
] as const;
type Theme = (typeof THEMES)[number][0];

// Where Vesta is set up. The theme is saved on this device (index.html
// applies it before the page first draws; tokens.css styles it): System
// follows the phone. Locations and aisles are saved for the household.
export function SettingsPage() {
	const [theme, setTheme] = useState<Theme>(() => {
		const saved = document.documentElement.dataset.theme;
		return saved === "light" || saved === "dark" ? saved : "system";
	});

	return (
		<Page title="Settings">
			<Section title="Appearance">
				<SegmentedControl
					label="Theme"
					value={theme}
					options={THEMES}
					onChange={(next) => {
						localStorage.setItem("theme", next);
						document.documentElement.dataset.theme = next;
						setTheme(next);
					}}
				/>
			</Section>
			<LocationsSection />
			<AislesSection />
		</Page>
	);
}
