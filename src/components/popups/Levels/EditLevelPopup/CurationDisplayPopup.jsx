import { routes } from '@/api/routes';
// tuf-search: #CurationDisplayPopup #curationDisplayPopup #popups #levels #curation
import { useEffect, useMemo, useRef, useState } from 'react';
import './curationdisplaypopup.css';
import api from '@/utils/api';
import { useTranslation } from 'react-i18next';
import { CloseButton } from '@/components/common/buttons';
import { PopupShell } from '@/components/common/PopupShell';
import { StateDisplay } from '@/components/common/selectors';
import { EyeIcon, EyeOffIcon } from '@/components/common/icons';
import { ICON_SIZE, selectIconSize } from '@/utils/Utility';
import { toastError, toastSuccess } from '@/utils/toastMessage';
import { useUnsavedClose } from '@/hooks/useUnsavedClose';

function visibilityKey(blocked, typeRows) {
  const rows = Array.isArray(typeRows) ? typeRows : [];
  return JSON.stringify({
    blocked: blocked === true || blocked === 1,
    types: rows
      .map((type) => ({id: type.id, visible: type.visible !== false}))
      .sort((left, right) => left.id - right.id),
  });
}

export function CurationDisplayPopup({ levelId, onClose, onSaved }) {
  const { t } = useTranslation(['components', 'common']);
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [savedBlocked, setSavedBlocked] = useState(false);
  const [savedTypes, setSavedTypes] = useState([]);
  const [curationBlocked, setCurationBlocked] = useState(false);
  const [types, setTypes] = useState([]);
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;
  const isDirty = useMemo(
    () => visibilityKey(curationBlocked, types) !== visibilityKey(savedBlocked, savedTypes),
    [curationBlocked, types, savedBlocked, savedTypes],
  );
  const { requestClose } = useUnsavedClose({
    isDirty: isDirty && !isSaving,
    onClose,
  });

  useEffect(() => {
    let cancelled = false;
    const load = async () => {
      setIsLoading(true);
      try {
        const { data } = await api.get(routes.database.levels.curationDisplay(levelId));
        if (cancelled) return;
        const blocked = data?.curationBlocked === true || data?.curationBlocked === 1;
        const nextTypes = Array.isArray(data?.types) ? data.types : [];
        setSavedBlocked(blocked);
        setSavedTypes(nextTypes);
        setCurationBlocked(blocked);
        setTypes(nextTypes);
      } catch (error) {
        if (cancelled) return;
        toastError(error?.response?.data?.error || t('levelPopups.curationDisplay.toastError'));
        onCloseRef.current?.();
      } finally {
        if (!cancelled) setIsLoading(false);
      }
    };
    load();
    return () => {
      cancelled = true;
    };
  }, [levelId, t]);

  const applyPayload = (data) => {
    const blocked = data?.curationBlocked === true || data?.curationBlocked === 1;
    const nextTypes = Array.isArray(data?.types) ? data.types : [];
    setSavedBlocked(blocked);
    setSavedTypes(nextTypes);
    setCurationBlocked(blocked);
    setTypes(nextTypes);
  };

  const save = async () => {
    if (!isDirty || isSaving) return;
    const changedTypes = types.filter((type) => {
      const saved = savedTypes.find((row) => row.id === type.id);
      return (saved?.visible !== false) !== (type.visible !== false);
    });
    const body = {};
    if ((savedBlocked === true) !== (curationBlocked === true)) {
      body.curationBlocked = curationBlocked;
    }
    if (changedTypes.length > 0) {
      body.types = changedTypes.map((type) => ({
        id: type.id,
        visible: type.visible !== false,
      }));
    }
    setIsSaving(true);
    try {
      const { data } = await api.put(routes.database.levels.curationDisplay(levelId), body);
      applyPayload(data);
      toastSuccess(t('levelPopups.curationDisplay.toastSaved'));
      onSaved?.(data);
      onCloseRef.current?.();
    } catch (error) {
      toastError(error?.response?.data?.error || t('levelPopups.curationDisplay.toastError'));
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <PopupShell
      onClose={requestClose}
      closeDisabled={isSaving}
      overlayClassName="curation-display-popup-overlay"
      panelClassName="curation-display-popup"
      ariaLabel={t('levelPopups.curationDisplay.title')}
    >
      <CloseButton
        variant="floating"
        onClick={requestClose}
        aria-label={t('levelPopups.curationDisplay.close')}
      />
      <div className="curation-display-popup__content">
        <h2>{t('levelPopups.curationDisplay.title')}</h2>
        {isLoading ? (
          <div className="loader loader-relative" />
        ) : (
          <>
            {types.length === 0 ? (
              <p className="curation-display-popup__empty">{t('levelPopups.curationDisplay.empty')}</p>
            ) : (
              <div className="curation-display-popup__list">
                {types.map((type) => {
                  const visible = type.visible !== false;
                  return (
                    <button
                      key={type.id}
                      type="button"
                      className="curation-display-popup__chip"
                      data-visible={visible ? 'true' : 'false'}
                      aria-pressed={visible}
                      disabled={isSaving}
                      onClick={() => {
                        setTypes((current) => current.map((row) => (
                          row.id === type.id ? { ...row, visible: !visible } : row
                        )));
                      }}
                    >
                      {type.icon ? (
                        <img
                          className="curation-display-popup__icon"
                          src={selectIconSize(type.icon, ICON_SIZE.SMALL)}
                          alt=""
                        />
                      ) : (
                        <span className="curation-display-popup__letter">
                          {String(type.name || '?').charAt(0).toUpperCase()}
                        </span>
                      )}
                      <span className="curation-display-popup__name">{type.name}</span>
                      {visible ? (
                        <EyeIcon size="14px" />
                      ) : (
                        <EyeOffIcon size="14px" />
                      )}
                    </button>
                  );
                })}
              </div>
            )}
            <div className="curation-display-popup__block">
              <StateDisplay
                label={t('levelPopups.curationDisplay.blockLabel')}
                currentState={curationBlocked ? 'on' : 'off'}
                states={['off', 'on']}
                activeStates={['on']}
                onChange={(next) => {
                  if (isSaving) return;
                  setCurationBlocked(next === 'on');
                }}
              />
            </div>
            <div className="curation-display-popup__actions">
              <button
                type="button"
                className="btn-fill-neutral-dark"
                onClick={requestClose}
                disabled={isSaving}
              >
                {t('buttons.cancel', { ns: 'common' })}
              </button>
              <button
                type="button"
                className="btn-fill-primary"
                onClick={save}
                disabled={isSaving || isLoading || !isDirty}
              >
                {isSaving ? t('loading.saving', { ns: 'common' }) : t('buttons.save', { ns: 'common' })}
              </button>
            </div>
          </>
        )}
      </div>
    </PopupShell>
  );
}
