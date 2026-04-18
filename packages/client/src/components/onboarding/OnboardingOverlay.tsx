import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { useTranslation } from "react-i18next";
import type { Workflow } from "@o-team/shared";
import { loadDemoTeams } from "../../lib/onboarding-api";
import { useTeamStore } from "../../stores/teamStore";
import { useWorkflowStore } from "../../stores/workflowStore";
import { useUIStore } from "../../stores/uiStore";
import "./OnboardingOverlay.css";

const TOTAL_STEPS = 5;
const STORAGE_KEY = "oteam:onboarding-complete";

interface OnboardingOverlayProps {
  onClose: () => void;
}

/**
 * OnboardingOverlay renders a 5-step wizard for first-time users.
 *
 * Steps:
 * 0 - Welcome
 * 1 - Load Demo Teams
 * 2 - Teams Loaded success
 * 3 - Canvas Explanation
 * 4 - Complete
 */
export function OnboardingOverlay({ onClose }: OnboardingOverlayProps): JSX.Element {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const [step, setStep] = useState(0);
  const [isLoading, setIsLoading] = useState(false);
  const [demoWorkflow, setDemoWorkflow] = useState<Workflow | null>(null);

  const markComplete = () => {
    localStorage.setItem(STORAGE_KEY, "true");
    onClose();
  };

  const handleSkip = () => {
    markComplete();
  };

  const handleLoadDemoTeams = async () => {
    setIsLoading(true);
    try {
      const result = await loadDemoTeams();
      await useTeamStore.getState().fetchTeams();
      setDemoWorkflow(result.workflow);
      setStep(2);
    } catch {
      useUIStore.getState().addToast({
        type: "error",
        message: t("onboarding.loadFailed"),
      });
    } finally {
      setIsLoading(false);
    }
  };

  const handleOpenCanvas = () => {
    void navigate("/canvas");
    setStep(3);
  };

  const handleLetsRun = async () => {
    // Load the sample workflow template onto the canvas
    if (demoWorkflow) {
      useWorkflowStore.getState().loadFromTemplate(demoWorkflow);
    } else {
      // Fallback: fetch templates and load "Quick Insight"
      try {
        const templates = await useWorkflowStore.getState().fetchWorkflowList(true);
        const quickInsight = templates.find((w) => w.name === "Quick Insight");
        if (quickInsight) {
          useWorkflowStore.getState().loadFromTemplate(quickInsight);
        }
      } catch {
        // Best effort; user can manually load
      }
    }
    setStep(4);
  };

  const handleStartExploring = () => {
    markComplete();
  };

  const renderStepContent = () => {
    switch (step) {
      case 0:
        return (
          <>
            <h2 className="onboarding-overlay__title">{t("onboarding.welcomeTitle")}</h2>
            <p className="onboarding-overlay__body">{t("onboarding.welcomeBody")}</p>
            <div className="onboarding-overlay__actions">
              <button className="onboarding-overlay__skip-btn" onClick={handleSkip}>
                {t("onboarding.skip")}
              </button>
              <button className="onboarding-overlay__primary-btn" onClick={() => setStep(1)}>
                {t("onboarding.getStarted")}
              </button>
            </div>
          </>
        );
      case 1:
        return (
          <>
            <h2 className="onboarding-overlay__title">{t("onboarding.loadTeamsTitle")}</h2>
            <p className="onboarding-overlay__body">{t("onboarding.loadTeamsBody")}</p>
            <div className="onboarding-overlay__actions">
              <button className="onboarding-overlay__skip-btn" onClick={handleSkip}>
                {t("onboarding.skip")}
              </button>
              <button
                className="onboarding-overlay__primary-btn"
                onClick={() => void handleLoadDemoTeams()}
                disabled={isLoading}
              >
                {isLoading && <span className="onboarding-overlay__spinner" />}
                {isLoading ? t("onboarding.loadingTeams") : t("onboarding.loadTeamsBtn")}
              </button>
            </div>
          </>
        );
      case 2:
        return (
          <>
            <h2 className="onboarding-overlay__title">{t("onboarding.teamsLoadedTitle")}</h2>
            <p className="onboarding-overlay__body">{t("onboarding.teamsLoadedBody")}</p>
            <div className="onboarding-overlay__actions">
              <button className="onboarding-overlay__skip-btn" onClick={handleSkip}>
                {t("onboarding.skip")}
              </button>
              <button className="onboarding-overlay__primary-btn" onClick={handleOpenCanvas}>
                {t("onboarding.openCanvas")}
              </button>
            </div>
          </>
        );
      case 3:
        return (
          <>
            <h2 className="onboarding-overlay__title">{t("onboarding.canvasTitle")}</h2>
            <p className="onboarding-overlay__body">{t("onboarding.canvasBody")}</p>
            <div className="onboarding-overlay__actions">
              <button className="onboarding-overlay__skip-btn" onClick={handleSkip}>
                {t("onboarding.skip")}
              </button>
              <button
                className="onboarding-overlay__primary-btn"
                onClick={() => void handleLetsRun()}
              >
                {t("onboarding.letsRun")}
              </button>
            </div>
          </>
        );
      case 4:
        return (
          <>
            <h2 className="onboarding-overlay__title">{t("onboarding.completeTitle")}</h2>
            <p className="onboarding-overlay__body">{t("onboarding.completeBody")}</p>
            <div className="onboarding-overlay__actions">
              <button className="onboarding-overlay__primary-btn" onClick={handleStartExploring}>
                {t("onboarding.startExploring")}
              </button>
            </div>
          </>
        );
      default:
        return null;
    }
  };

  return (
    <div className="onboarding-overlay__backdrop">
      <div className="onboarding-overlay__modal">
        {renderStepContent()}
        <div className="onboarding-overlay__steps">
          {Array.from({ length: TOTAL_STEPS }, (_, i) => (
            <span
              key={i}
              className={`onboarding-overlay__dot${i === step ? " onboarding-overlay__dot--active" : ""}`}
            />
          ))}
        </div>
      </div>
    </div>
  );
}
