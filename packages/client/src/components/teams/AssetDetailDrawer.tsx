import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import type { ClaudeAssetDetail, ClaudeAssetKind } from "@o-team/shared";
import { fetchTeamAsset } from "../../lib/teams-api";
import { MarkdownRenderer } from "../workspace/renderers/MarkdownRenderer";
import "./AssetDetailDrawer.css";

/** Identifier for an asset to load — null closes the drawer. */
export interface AssetRef {
  teamId: string;
  kind: ClaudeAssetKind;
  name: string;
  /** Optional pre-known display name shown while loading. */
  displayName?: string;
}

interface AssetDetailDrawerProps {
  asset: AssetRef | null;
  onClose: () => void;
}

/**
 * Side drawer that lazy-loads and renders the full content of one
 * `.claude/` asset (agent, skill, or rule). Shows parsed frontmatter
 * as a key-value table and the markdown body via MarkdownRenderer.
 */
export function AssetDetailDrawer({ asset, onClose }: AssetDetailDrawerProps): JSX.Element | null {
  const { t } = useTranslation();
  const [data, setData] = useState<ClaudeAssetDetail | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!asset) {
      setData(null);
      setError(null);
      return;
    }
    let cancelled = false;
    setLoading(true);
    setError(null);
    setData(null);
    fetchTeamAsset(asset.teamId, asset.kind, asset.name)
      .then((d) => {
        if (!cancelled) setData(d);
      })
      .catch((err: unknown) => {
        if (cancelled) return;
        const message = err instanceof Error ? err.message : t("teams.assetLoadFailed");
        setError(message);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [asset, t]);

  useEffect(() => {
    if (!asset) return;
    const onKey = (e: KeyboardEvent): void => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [asset, onClose]);

  if (!asset) return null;

  const heading = data?.frontmatter && typeof data.frontmatter.name === "string"
    ? (data.frontmatter.name as string)
    : asset.displayName ?? asset.name;

  return (
    <div
      className="asset-drawer__overlay"
      onClick={onClose}
      data-testid="asset-drawer-overlay"
    >
      <aside
        className="asset-drawer"
        onClick={(e) => e.stopPropagation()}
        role="dialog"
        aria-modal="true"
        aria-label={heading}
        data-testid="asset-drawer"
      >
        <header className="asset-drawer__header">
          <div className="asset-drawer__heading">
            <span className="asset-drawer__kind" data-kind={asset.kind}>
              {t(`teams.assetKind.${asset.kind}`)}
            </span>
            <h2 className="asset-drawer__title">{heading}</h2>
            <span className="asset-drawer__slug">{asset.name}</span>
          </div>
          <button
            type="button"
            className="asset-drawer__close"
            onClick={onClose}
            aria-label={t("common.close")}
            data-testid="asset-drawer-close"
          >
            ×
          </button>
        </header>

        <div className="asset-drawer__body">
          {loading && (
            <div className="asset-drawer__loading">{t("teams.assetLoading")}</div>
          )}
          {error && (
            <div className="asset-drawer__error" role="alert">
              {error}
            </div>
          )}
          {data && (
            <>
              {Object.keys(data.frontmatter).length > 0 && (
                <section className="asset-drawer__frontmatter" aria-label={t("teams.assetFrontmatter")}>
                  <h3 className="asset-drawer__section-title">{t("teams.assetFrontmatter")}</h3>
                  <dl className="asset-drawer__kv">
                    {Object.entries(data.frontmatter).map(([k, v]) => (
                      <div key={k} className="asset-drawer__kv-row">
                        <dt>{k}</dt>
                        <dd>{formatFrontmatterValue(v)}</dd>
                      </div>
                    ))}
                  </dl>
                </section>
              )}
              <section className="asset-drawer__content" aria-label={t("teams.assetBody")}>
                <h3 className="asset-drawer__section-title">{t("teams.assetBody")}</h3>
                <div className="asset-drawer__path">{data.relativePath}</div>
                <div className="asset-drawer__markdown">
                  {data.body.trim().length > 0 ? (
                    <MarkdownRenderer content={data.body} />
                  ) : (
                    <div className="asset-drawer__empty">{t("teams.assetBodyEmpty")}</div>
                  )}
                </div>
              </section>
            </>
          )}
        </div>
      </aside>
    </div>
  );
}

function formatFrontmatterValue(value: unknown): string {
  if (value === null || value === undefined) return "—";
  if (typeof value === "string") return value;
  if (typeof value === "number" || typeof value === "boolean") return String(value);
  try {
    return JSON.stringify(value);
  } catch {
    return String(value);
  }
}
