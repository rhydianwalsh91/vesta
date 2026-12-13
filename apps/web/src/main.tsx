import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { MotionConfig } from "motion/react";
import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import "./index.css";
import { BrowserRouter, Route, Routes } from "react-router";
import { Layout } from "./Layout";
import { BarcodePage } from "./pages/BarcodePage";
import { HomePage } from "./pages/HomePage";
import { ListPage } from "./pages/ListPage";
import { PantryPage } from "./pages/PantryPage";
import { ScanPage } from "./pages/ScanPage";
import { SettingsPage } from "./pages/SettingsPage";
import { UiPage } from "./pages/UiPage";

// One cache for the whole app; every useQuery reads from it.
const queryClient = new QueryClient();

createRoot(document.getElementById("root")!).render(
	<StrictMode>
		<QueryClientProvider client={queryClient}>
			{/* Animations respect iOS's Reduce Motion setting. */}
			<MotionConfig reducedMotion="user">
				<BrowserRouter>
					<Routes>
						{/* A route with no path: wraps every page in the tab bar layout. */}
						<Route element={<Layout />}>
							<Route path="/" element={<HomePage />} />
							<Route path="/shopping" element={<ListPage />} />
							<Route path="/pantry" element={<PantryPage />} />
							<Route path="/t/:tagId" element={<ScanPage />} />
							<Route path="/scan" element={<BarcodePage />} />
							<Route path="/settings" element={<SettingsPage />} />
							<Route path="/ui" element={<UiPage />} />
						</Route>
					</Routes>
				</BrowserRouter>
			</MotionConfig>
		</QueryClientProvider>
	</StrictMode>,
);
