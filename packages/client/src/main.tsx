import "./i18n/index";
import React from "react";
import ReactDOM from "react-dom/client";
import { createBrowserRouter, RouterProvider, Navigate, useParams } from "react-router-dom";
import { initializeTheme } from "./stores/themeStore";
import { App } from "./App";
import { HomePage } from "./pages/HomePage";
import { WorkflowPage } from "./pages/WorkflowPage";
import { ActivityPage } from "./pages/ActivityPage";
import { DashboardPage } from "./pages/DashboardPage";
import { TeamsPage } from "./pages/TeamsPage";
import { CanvasPage } from "./pages/CanvasPage";
import { ChainsPage } from "./pages/ChainsPage";
import { RunsPage } from "./pages/RunsPage";
import { SchedulesPage } from "./pages/SchedulesPage";
import { FilePreviewPage } from "./pages/FilePreviewPage";
import "./App.css";
import "./styles/themes.css";

// Apply persisted theme synchronously so the first paint matches the user choice.
initializeTheme();

const router = createBrowserRouter([
  {
    path: "/",
    element: <App />,
    children: [
      // ── New canonical routes ──
      { index: true, element: <HomePage /> },
      { path: "w", element: <WorkflowPage /> },
      { path: "w/:workflowId", element: <WorkflowPage /> },
      { path: "activity", element: <ActivityPage /> },

      // File preview viewer — full-window, designed to be opened in its own
      // browser tab so users can compare artifacts and share deep links.
      // The splat after :runId captures the (possibly nested) file path.
      { path: "preview/run/:runId/*", element: <FilePreviewPage /> },

      // ── Legacy redirects ──
      { path: "dashboard", element: <Navigate to="/" replace /> },
      { path: "canvas", element: <Navigate to="/w" replace /> },
      { path: "canvas/:workflowId", element: <LegacyCanvasRedirect /> },
      { path: "runs", element: <Navigate to="/activity?tab=history" replace /> },
      { path: "runs/:runId", element: <LegacyRunRedirect /> },
      { path: "schedules", element: <Navigate to="/activity?tab=schedules" replace /> },

      // Retained pages that still have their own route
      { path: "teams", element: <TeamsPage /> },

      // `/chains` folded into the Workflow canvas as Prompt nodes.
      { path: "chains", element: <Navigate to="/w" replace /> },

      // Escape hatches to legacy pages for a deprecation window
      { path: "canvas-legacy", element: <CanvasPage /> },
      { path: "canvas-legacy/:workflowId", element: <CanvasPage /> },
      { path: "legacy-chains", element: <ChainsPage /> },
      { path: "legacy-dashboard", element: <DashboardPage /> },
      { path: "legacy-runs", element: <RunsPage /> },
      { path: "legacy-runs/:runId", element: <RunsPage /> },
      { path: "legacy-schedules", element: <SchedulesPage /> },
    ],
  },
]);

/** Preserve the workflowId param when redirecting /canvas/:id → /w/:id. */
function LegacyCanvasRedirect(): JSX.Element {
  const { workflowId } = useParams<{ workflowId?: string }>();
  const target = workflowId ? `/w/${workflowId}` : "/w";
  return <Navigate to={target} replace />;
}

/** Preserve the runId when redirecting /runs/:id → /activity?tab=history&run=:id. */
function LegacyRunRedirect(): JSX.Element {
  const { runId } = useParams<{ runId?: string }>();
  const target = runId
    ? `/activity?tab=history&run=${runId}`
    : "/activity?tab=history";
  return <Navigate to={target} replace />;
}

ReactDOM.createRoot(document.getElementById("root")!).render(
  <React.StrictMode>
    <RouterProvider router={router} />
  </React.StrictMode>
);
