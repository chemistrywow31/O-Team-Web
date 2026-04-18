import { useTranslation } from "react-i18next";
import { useUIStore } from "../stores/uiStore";
import "./DisconnectionBanner.css";

/**
 * Full-width fixed top banner displayed when Socket.IO is disconnected,
 * or when the connection is restored but data may be stale.
 *
 * - Disconnected: red banner with reconnect attempt count.
 * - Stale (connected but last re-fetch failed): amber banner with a Refresh button.
 * Auto-hides when connection restores and data is fresh.
 */
export function DisconnectionBanner(): JSX.Element | null {
  const { t } = useTranslation();
  const isConnected = useUIStore((s) => s.isConnected);
  const reconnectAttempts = useUIStore((s) => s.reconnectAttempts);
  const isSyncStale = useUIStore((s) => s.isSyncStale);

  if (!isConnected) {
    return (
      <div className="disconnection-banner" role="alert">
        <span className="disconnection-banner__text">
          {t("disconnection.banner")}
          {reconnectAttempts > 2 ? ` ${t("disconnection.attempt", { count: reconnectAttempts })}` : ""}
        </span>
      </div>
    );
  }

  if (isSyncStale) {
    return (
      <div className="disconnection-banner disconnection-banner--stale" role="alert">
        <span className="disconnection-banner__text">
          {t("disconnection.stale")}
        </span>
        <button
          className="disconnection-banner__refresh-btn"
          onClick={() => window.location.reload()}
        >
          {t("disconnection.refresh")}
        </button>
      </div>
    );
  }

  return null;
}
