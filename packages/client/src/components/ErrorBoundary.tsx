import { Component, type ReactNode } from "react";
import { withTranslation, type WithTranslation } from "react-i18next";
import "./ErrorBoundary.css";

interface ErrorBoundaryProps extends WithTranslation {
  children: ReactNode;
  fallback?: ReactNode;
}

interface ErrorBoundaryState {
  hasError: boolean;
}

class ErrorBoundaryBase extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
  constructor(props: ErrorBoundaryProps) {
    super(props);
    this.state = { hasError: false };
  }

  static getDerivedStateFromError(): ErrorBoundaryState {
    return { hasError: true };
  }

  componentDidCatch(error: Error, info: React.ErrorInfo): void {
    console.error("[ErrorBoundary] Uncaught error:", error, info.componentStack);
  }

  handleReload = (): void => {
    window.location.reload();
  };

  render(): ReactNode {
    const { hasError } = this.state;
    const { children, fallback, t } = this.props;

    if (!hasError) {
      return children;
    }

    if (fallback) {
      return fallback;
    }

    return (
      <div className="error-boundary" role="alert" aria-live="assertive">
        <div className="error-boundary__content">
          <span className="error-boundary__icon" aria-hidden="true">⚠</span>
          <h2 className="error-boundary__title">{t("error.title")}</h2>
          <p className="error-boundary__description">{t("error.description")}</p>
          <button
            className="error-boundary__reload-btn"
            onClick={this.handleReload}
            type="button"
          >
            {t("error.reload")}
          </button>
        </div>
      </div>
    );
  }
}

export const ErrorBoundary = withTranslation()(ErrorBoundaryBase);
