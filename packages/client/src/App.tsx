import { useEffect, useState } from "react";
import { Outlet } from "react-router-dom";
import { Sidebar } from "./components/Sidebar";
import { DisconnectionBanner } from "./components/DisconnectionBanner";
import { ToastContainer } from "./components/ui/ToastContainer";
import { ErrorBoundary } from "./components/ErrorBoundary";
import { OnboardingOverlay } from "./components/onboarding/OnboardingOverlay";
import { fetchOnboardingStatus } from "./lib/onboarding-api";

const ONBOARDING_KEY = "oteam:onboarding-complete";

export function App() {
  const [showOnboarding, setShowOnboarding] = useState(false);

  useEffect(() => {
    if (localStorage.getItem(ONBOARDING_KEY) === "true") return;

    void fetchOnboardingStatus().then((status) => {
      if (status.needsOnboarding) {
        setShowOnboarding(true);
      }
    });
  }, []);

  return (
    <div className="app-layout">
      <DisconnectionBanner />
      <Sidebar />
      <main className="app-main">
        <ErrorBoundary>
          <Outlet />
        </ErrorBoundary>
      </main>
      <ToastContainer />
      {showOnboarding && (
        <OnboardingOverlay onClose={() => setShowOnboarding(false)} />
      )}
    </div>
  );
}
