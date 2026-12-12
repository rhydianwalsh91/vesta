// Vesta's component library. This file is the table of contents.
//
// Rules:
// - Pages import from "../ui", never from a subfolder, so moving files in here
//   never touches a page. Add every new component to this file, and give it
//   a demo on the /ui page (pages/UiPage.tsx).
// - A folder says what kind of thing a component is. Each component's
//   .module.css sits next to it. Colours and spacing tokens live in index.css.
// - A style only one page uses goes next to that page (pages/X.module.css).

// Icons: Lucide (lucide.dev), named for what they mean here. They take the
// text colour and hide from screen readers, so an icon-only button needs an aria-label.
export {
	Archive as PantryIcon,
	Ellipsis as MoreIcon,
	House as HomeIcon,
	Info as InfoIcon,
	Plus as PlusIcon,
	ScanBarcode as ScanIcon,
	ShoppingCart as ShoppingIcon,
	X as CloseIcon,
} from "lucide-react";
// Buttons
export { Button } from "./buttons/Button";
// Feedback: telling you what happened
export { Alert } from "./feedback/Alert";
// Forms: the form, its fields, and the controls that go in them
export { Checkbox } from "./forms/Checkbox";
export { Field } from "./forms/Field";
export { Form } from "./forms/Form";
export { Input } from "./forms/Input";
export { Select } from "./forms/Select";
export { Stepper } from "./forms/Stepper";
export { AisleIcon } from "./icons/AisleIcon";
// Layout: page structure
export { Page } from "./layout/Page";
export { Section } from "./layout/Section";
// Lists
export { List } from "./lists/List";
export { ListRow } from "./lists/ListRow";
// Navigation: getting between pages
export { CardLink, CardNav } from "./navigation/CardLink";
export { TabBar, TabButton, TabLink } from "./navigation/TabBar";
// Overlays: things that open over the page
export { Sheet } from "./overlays/Sheet";
