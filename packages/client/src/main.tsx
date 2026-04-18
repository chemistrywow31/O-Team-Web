import "./i18n/index";
import React from "react";
import ReactDOM from "react-dom/client";
import { createBrowserRouter, RouterProvider, Navigate } from "react-router-dom";
import { App } from "./App";
import { DashboardPage } from "./pages/DashboardPage";
import { TeamsPage } from "./pages/TeamsPage";
import { CanvasPage } from "./pages/CanvasPage";
import { ChainsPage } from "./pages/ChainsPage";
import { RunsPage } from "./pages/RunsPage";
import "./App.css";

const router = createBrowserRouter([
  {
    path: "/",
    element: <App />,
    children: [
      { index: true, element: <Navigate to="/teams" replace /> },
      { path: "dashboard", element: <DashboardPage /> },
      { path: "teams", element: <TeamsPage /> },
      { path: "canvas", element: <CanvasPage /> },
      { path: "canvas/:workflowId", element: <CanvasPage /> },
      { path: "chains", element: <ChainsPage /> },
      { path: "runs", element: <RunsPage /> },
      { path: "runs/:runId", element: <RunsPage /> },
    ],
  },
]);

ReactDOM.createRoot(document.getElementById("root")!).render(
  <React.StrictMode>
    <RouterProvider router={router} />
  </React.StrictMode>
);
