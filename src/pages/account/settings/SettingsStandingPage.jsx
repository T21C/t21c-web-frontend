// tuf-search: #SettingsStandingPage #settingsStandingPage #account #settings
import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { useAuth } from "@/contexts/AuthContext";
import api from "@/utils/api";
import { routes } from "@/api/routes";
import LevelRequestFormPopup from "@/components/requests/LevelRequestFormPopup";
import "./settingsSubPage.css";
import "./settingsStandingPage.css";

function formatStandingDate(value, locale) {
  if (!value) return "";
  const date = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  return new Intl.DateTimeFormat(locale || undefined, {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(date);
}

const SettingsStandingPage = () => {
  const { t, i18n } = useTranslation("pages");
  const { user } = useAuth();
  const playerId = user?.playerId;
  const [standing, setStanding] = useState(null);
  const [loading, setLoading] = useState(Boolean(playerId));
  const [error, setError] = useState(false);
  const [appealing, setAppealing] = useState(false);

  const load = useCallback(async () => {
    if (!playerId) return;
    setLoading(true);
    setError(false);
    try {
      const response = await api.get(routes.rules.mine());
      setStanding(response.data);
    } catch {
      setStanding(null);
      setError(true);
    } finally {
      setLoading(false);
    }
  }, [playerId]);

  useEffect(() => {
    void load();
  }, [load]);

  if (!playerId) {
    return (
      <div className="settings-sub-page settings-standing-page">
        <h2 className="settings-sub-page__title">{t("settings.standing.noPlayerTitle")}</h2>
        <p className="settings-sub-page__text">{t("settings.standing.noPlayerBody")}</p>
      </div>
    );
  }

  if (loading) {
    return (
      <div className="settings-sub-page settings-sub-page--centered settings-standing-page">
        <p className="settings-sub-page__text">{t("settings.standing.loading")}</p>
      </div>
    );
  }

  if (error) {
    return (
      <div className="settings-sub-page settings-standing-page">
        <h2 className="settings-sub-page__title">{t("settings.standing.title")}</h2>
        <p className="settings-sub-page__text">{t("settings.standing.loadError")}</p>
        <button
          type="button"
          className="settings-sub-page__btn btn-fill-secondary"
          onClick={() => void load()}
        >
          {t("settings.standing.retry")}
        </button>
      </div>
    );
  }

  const incidents = Array.isArray(standing?.incidents) ? standing.incidents : [];
  const activePoints = standing?.activePoints || 0;
  const cap = standing?.warningCap || 0;
  const bannedUntil = standing?.bannedUntil
    ? formatStandingDate(standing.bannedUntil, i18n.language)
    : "";
  const appeal = standing?.appeal || {};
  const pendingRequestId = Number(appeal.pendingRequestId) || 0;

  return (
    <div className="settings-sub-page settings-standing-page">
      <h2 className="settings-sub-page__title">{t("settings.standing.title")}</h2>
      <p className="settings-sub-page__text">{t("settings.standing.subtitle")}</p>
      <p className="settings-standing-page__summary">
        {t("settings.standing.summary", { active: activePoints, cap })}
      </p>
      {standing?.isBanned && (
        <div className="settings-standing-page__ban-row">
          <p className="settings-standing-page__ban">
            {bannedUntil
              ? t("settings.standing.bannedUntil", { date: bannedUntil })
              : t("settings.standing.banned")}
          </p>
          {appeal.eligible && (
            <button
              type="button"
              className="settings-sub-page__btn btn-fill-secondary"
              onClick={() => setAppealing(true)}
            >
              {t("settings.standing.appeal")}
            </button>
          )}
          {pendingRequestId > 0 && (
            <Link
              className="settings-standing-page__appeal-link"
              to={`/submissions?tab=requests&request=${pendingRequestId}`}
            >
              {t("settings.standing.appealPending")}
            </Link>
          )}
          {appeal.used && (
            <p className="settings-standing-page__appeal-used">{t("settings.standing.appealUsed")}</p>
          )}
        </div>
      )}
      {incidents.length === 0 ? (
        <p className="settings-sub-page__text">{t("settings.standing.empty")}</p>
      ) : (
        <ul className="settings-standing-page__list">
          {incidents.map((incident) => (
            <li key={incident.id} className="settings-standing-page__item">
              <div className="settings-standing-page__item-head">
                <span className="settings-standing-page__title-text">{incident.title}</span>
                <span className="settings-standing-page__points">
                  {t("settings.standing.points", { count: incident.pointsApplied || 0 })}
                </span>
              </div>
              <div className="settings-standing-page__meta">
                {incident.createdAt && (
                  <span>
                    {t("settings.standing.applied", {
                      date: formatStandingDate(incident.createdAt, i18n.language),
                    })}
                  </span>
                )}
                {incident.expiresAt && (
                  <span>
                    {t("settings.standing.expires", {
                      date: formatStandingDate(incident.expiresAt, i18n.language),
                    })}
                  </span>
                )}
              </div>
            </li>
          ))}
        </ul>
      )}
      {appealing && (
        <LevelRequestFormPopup
          type="ban_appeal"
          onClose={() => setAppealing(false)}
          onSaved={() => {
            setAppealing(false);
            void load();
          }}
        />
      )}
    </div>
  );
};

export default SettingsStandingPage;
