import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { type LocationEntry, tagUrl } from "@vesta/shared";
import { useState } from "react";
import { client } from "../api";
import { fetchLocations } from "../LocationSelect";
import {
	Alert,
	Button,
	Field,
	Form,
	Input,
	List,
	ListRow,
	MoreIcon,
	Section,
	Sheet,
} from "../ui";
import { TagUrl } from "./TagUrl";

// Where things are kept. Each location has a tag: stick it on the cupboard,
// and scanning it lists what's inside.
export function LocationsSection() {
	const { data: locations, isError } = useQuery({
		queryKey: ["locations"],
		queryFn: fetchLocations,
	});
	// Found by id on every render, as on the pantry page.
	const [openId, setOpenId] = useState<string | null>(null);
	const open = locations?.find((l) => l.id === openId);

	return (
		<Section title="Locations">
			{isError && <Alert>Couldn't load locations.</Alert>}
			{locations && locations.length > 0 && (
				<List>
					{locations.map((l) => (
						<ListRow
							key={l.id}
							trailing={
								<Button
									variant="plain"
									icon
									aria-label={`Edit ${l.name}`}
									onClick={() => setOpenId(l.id)}
								>
									<MoreIcon />
								</Button>
							}
						>
							{l.name}
						</ListRow>
					))}
				</List>
			)}
			<AddLocation />
			<Sheet
				open={open !== undefined}
				onClose={() => setOpenId(null)}
				title={open?.name ?? ""}
			>
				{open && <LocationDetails key={open.id} location={open} />}
			</Sheet>
		</Section>
	);
}

// A taken name comes back as 409 from the API's unique index.
async function check(res: { ok: boolean; status: number }) {
	if (res.status === 409)
		throw new Error("There's already a location called that.");
	if (!res.ok) throw new Error("Couldn't save that. Try again.");
}

function AddLocation() {
	const queryClient = useQueryClient();
	const [name, setName] = useState("");
	const { mutate, isPending, error } = useMutation({
		mutationFn: async () =>
			check(await client.api.locations.$post({ json: { name } })),
		onSuccess: () => {
			setName("");
			return queryClient.invalidateQueries({ queryKey: ["locations"] });
		},
	});
	return (
		<>
			<Form
				inline
				onSubmit={(e) => {
					e.preventDefault();
					mutate();
				}}
			>
				<Input
					aria-label="New location"
					value={name}
					onChange={(e) => setName(e.target.value)}
					placeholder="e.g. Cupboard 1"
					maxLength={50}
					required
				/>
				<Button type="submit" variant="primary" disabled={isPending}>
					Add
				</Button>
			</Form>
			{error && <Alert>{error.message}</Alert>}
		</>
	);
}

function LocationDetails({ location }: { location: LocationEntry }) {
	const queryClient = useQueryClient();
	// Renaming or deleting changes what the pantry shows too.
	const change = useMutation({
		mutationFn: async (send: () => Promise<{ ok: boolean; status: number }>) =>
			check(await send()),
		onSuccess: () =>
			Promise.all([
				queryClient.invalidateQueries({ queryKey: ["locations"] }),
				queryClient.invalidateQueries({ queryKey: ["pantry"] }),
			]),
	});
	const param = { param: { locationId: location.id } };

	return (
		<>
			{/* Saves when you leave the box (Done on a phone, or Enter). */}
			<Field label="Name">
				<Input
					defaultValue={location.name}
					enterKeyHint="done"
					maxLength={50}
					disabled={change.isPending}
					onKeyDown={(e) => e.key === "Enter" && e.currentTarget.blur()}
					onBlur={(e) => {
						const name = e.target.value.trim();
						if (name && name !== location.name)
							change.mutate(() =>
								client.api.locations[":locationId"].$patch({
									...param,
									json: { name },
								}),
							);
					}}
				/>
			</Field>
			{location.tagId && (
				<TagUrl url={tagUrl(location.tagId)}>
					Stick it on {location.name}: scanning it lists what's kept there.
				</TagUrl>
			)}
			{change.error && <Alert>{change.error.message}</Alert>}
			<Button
				variant="destructive"
				disabled={change.isPending}
				onClick={() => {
					if (
						window.confirm(
							`Delete ${location.name}? Its items will have no location, and its tag will ask what it is next time you scan it.`,
						)
					)
						change.mutate(() =>
							client.api.locations[":locationId"].$delete(param),
						);
				}}
			>
				Delete
			</Button>
		</>
	);
}
