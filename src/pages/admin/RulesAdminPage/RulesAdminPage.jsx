import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { toast } from 'react-hot-toast';
import { useAuth } from '@/contexts/AuthContext';
import { hasFlag, permissionFlags } from '@/utils/UserPermissions';
import { MetaTags } from '@/components/common/display';
import AccessDenied from '@/components/common/display/AccessDenied/AccessDenied';
import { CustomSelect, StateDisplay } from '@/components/common/selectors';
import { LargeTextarea } from '@/components/common/LargeTextarea';
import { PopupShell } from '@/components/common/PopupShell';
import { CloseButton } from '@/components/common/buttons';
import { EditIcon } from '@/components/common/icons';
import { DragDropContext, Droppable, Draggable } from 'react-beautiful-dnd';
import { buildStaticPageMeta } from '@/utils/meta';
import api from '@/utils/api';
import { routes } from '@/api/routes';
import { isBuiltinOtherSlug } from '@/utils/ruleOther';
import './rulesAdminPage.css';

const SCOPES = [
  { value: 'pass', labelKey: 'rulesAdmin.scopes.pass' },
  { value: 'level', labelKey: 'rulesAdmin.scopes.level' },
];

const RULE_PUNISHMENTS = [
  { value: 'inherit', labelKey: 'rulesAdmin.punishments.inherit' },
  { value: 'none', labelKey: 'rulesAdmin.punishments.none' },
  { value: 'decline_only', labelKey: 'rulesAdmin.punishments.decline' },
  { value: 'warnings', labelKey: 'rulesAdmin.punishments.warnings' },
  { value: 'permanent', labelKey: 'rulesAdmin.punishments.permanent' },
];

const GROUP_PUNISHMENTS = RULE_PUNISHMENTS.filter((item) => item.value !== 'inherit');

const ROLES = [
  { value: 'prose', labelKey: 'rulesAdmin.roles.prose' },
  { value: 'offense', labelKey: 'rulesAdmin.roles.offense' },
];

const EMPTY_DRAFT = {
  title: '',
  summary: '',
  body: '',
  enabled: 'on',
  role: 'prose',
  punishmentKind: 'inherit',
  warningPoints: '',
  groupId: '',
};

function optionOf(options, value, t) {
  const match = options.find((option) => option.value === value) || options[0];
  return { value: match.value, label: t(match.labelKey) };
}

function labeled(options, t) {
  return options.map((item) => ({ value: item.value, label: t(item.labelKey) }));
}

function apiError(error, fallback) {
  return error?.response?.data?.error || fallback;
}

function localeOf(locales, code) {
  return (locales || []).find((locale) => locale.languageCode === code) || null;
}

function groupTitle(group, language) {
  return localeOf(group.locales, language)?.title
    || localeOf(group.locales, 'en')?.title
    || group.slug;
}

function punishmentLabel(kind, points, t) {
  if (kind === 'warnings') return t('rulesAdmin.punishments.warnings') + (points ? ` +${points}` : '');
  if (kind === 'permanent') return t('rulesAdmin.punishments.permanent');
  if (kind === 'decline_only') return t('rulesAdmin.punishments.decline');
  if (kind === 'none') return t('rulesAdmin.punishments.none');
  return '';
}

function groupPunishment(group) {
  if (group.role !== 'offense' || !group.punishmentKind) return null;
  return {
    kind: group.punishmentKind,
    points: group.punishmentKind === 'warnings' ? (group.warningPoints ?? 0) : null,
  };
}

function rulePunishmentOverride(group, rule) {
  const base = groupPunishment(group);
  const hasKind = Boolean(rule.punishmentKind);
  const hasPoints = rule.warningPoints != null;
  if (!hasKind && !hasPoints) return null;
  const kind = rule.punishmentKind || base?.kind || null;
  if (!kind) return null;
  const points = kind === 'warnings' ? (rule.warningPoints ?? base?.points ?? 0) : null;
  if (base && kind === base.kind && points === base.points) return null;
  return { kind, points };
}

function PunishmentChip({ punishment, t }) {
  if (!punishment) return null;
  return (
    <span className={`rules-admin-page__punishment rules-admin-page__punishment--${punishment.kind}`}>
      {punishmentLabel(punishment.kind, punishment.points, t)}
    </span>
  );
}

function SettingsPopup({ titleId, title, onClose, children, onSave, saveLabel }) {
  const { t } = useTranslation(['pages', 'common']);
  return (
    <PopupShell
      onClose={onClose}
      overlayClassName="rules-admin-popup"
      panelClassName="rules-admin-popup__panel"
      ariaLabelledBy={titleId}
    >
      <CloseButton
        variant="floating"
        onClick={onClose}
        aria-label={t('buttons.close', { ns: 'common' })}
      />
      <h2 id={titleId}>{title}</h2>
      <div className="rules-admin-popup__fields">{children}</div>
      <div className="rules-admin-popup__actions">
        <button type="button" className="btn-fill-secondary" onClick={onClose}>
          {t('buttons.cancel', { ns: 'common' })}
        </button>
        <button type="button" className="btn-fill-primary" onClick={onSave}>
          {saveLabel}
        </button>
      </div>
    </PopupShell>
  );
}

const RulesAdminPage = () => {
  const { t } = useTranslation(['pages', 'common']);
  const { user } = useAuth();
  const location = useLocation();
  const isAdmin = hasFlag(user, permissionFlags.SUPER_ADMIN);
  const [scope, setScope] = useState('pass');
  const [catalog, setCatalog] = useState(null);
  const [policyText, setPolicyText] = useState({ cap: '5', ttl: '2', grace: '24', ladder: '1, 3, 6, 12, permanent' });
  const [language, setLanguage] = useState('en');
  const [popup, setPopup] = useState(null);
  const [listTab, setListTab] = useState('rules');
  const [draft, setDraft] = useState(EMPTY_DRAFT);
  const pageMeta = useMemo(
    () => buildStaticPageMeta({
      title: t('rulesAdmin.metaTitle'),
      description: t('rulesAdmin.metaDescription'),
      pathname: location.pathname,
      type: 'website',
      noindex: true,
    }),
    [t, location.pathname],
  );

  const load = useCallback(async () => {
    const response = await api.get(routes.admin.rules.catalog(scope));
    setCatalog(response.data);
    const policy = response.data?.policy;
    if (policy) {
      setPolicyText({
        cap: String(policy.warningCap),
        ttl: String(policy.warningTtlMonths),
        grace: String(policy.graceHours),
        ladder: (policy.banLadderMonths || []).map((step) => (step == null ? 'permanent' : String(step))).join(', '),
      });
    }
  }, [scope]);

  useEffect(() => {
    if (!isAdmin) return undefined;
    let cancelled = false;
    load().catch((error) => {
      if (!cancelled) toast.error(apiError(error, t('rulesAdmin.loadError')));
    });
    return () => {
      cancelled = true;
    };
  }, [isAdmin, load, t]);

  const languages = catalog?.languages?.length
    ? catalog.languages.map((item) => ({ value: item.code, label: item.display }))
    : [{ value: 'en', label: 'English' }];
  const scopeOptions = labeled(SCOPES, t);
  const groups = catalog?.groups || [];
  const builtinOther = isBuiltinOtherSlug(popup?.slug);

  const closePopup = () => setPopup(null);

  const openGroup = (group) => {
    const locale = localeOf(group.locales, language) || localeOf(group.locales, 'en') || {};
    setDraft({
      ...EMPTY_DRAFT,
      title: locale.title || '',
      summary: locale.summary || '',
      enabled: group.enabled ? 'on' : 'off',
      role: group.role || 'prose',
      punishmentKind: group.punishmentKind || 'none',
      warningPoints: group.warningPoints ?? '',
    });
    setPopup({ kind: 'group', id: group.id, slug: group.slug });
  };

  const openRule = (group, rule) => {
    const locale = localeOf(rule.locales, language) || localeOf(rule.locales, 'en') || {};
    setDraft({
      ...EMPTY_DRAFT,
      title: locale.title || '',
      body: locale.body || '',
      enabled: rule.enabled ? 'on' : 'off',
      groupId: String(group.id),
      punishmentKind: rule.punishmentKind || 'inherit',
      warningPoints: rule.warningPoints ?? '',
    });
    setPopup({ kind: 'rule', id: rule.id, groupId: group.id, slug: rule.slug });
  };

  const openNewRule = (groupId) => {
    setDraft({ ...EMPTY_DRAFT, groupId: groupId ? String(groupId) : String(groups[0]?.id || '') });
    setPopup({ kind: 'new-rule' });
  };

  const savePolicy = async () => {
    const banLadderMonths = policyText.ladder.split(',').map((part) => part.trim()).filter(Boolean).map((part) => (
      part === 'permanent' ? null : Number(part)
    ));
    try {
      await api.put(routes.admin.rules.policy(), {
        warningCap: Number(policyText.cap),
        warningTtlMonths: Number(policyText.ttl),
        graceHours: Number(policyText.grace),
        banLadderMonths,
      });
      toast.success(t('rulesAdmin.saved'));
      closePopup();
      await load();
    } catch (error) {
      toast.error(apiError(error, t('rulesAdmin.saveError')));
    }
  };

  const saveGroup = async () => {
    if (popup?.kind !== 'group') return;
    try {
      await api.patch(routes.admin.rules.group(popup.id), {
        enabled: draft.enabled === 'on',
        role: draft.role,
        punishmentKind: draft.role === 'offense' ? draft.punishmentKind : null,
        warningPoints: draft.role === 'offense' && draft.punishmentKind === 'warnings'
          ? Number(draft.warningPoints)
          : null,
      });
      await api.put(routes.admin.rules.groupLocale(popup.id, language), {
        title: draft.title,
        summary: draft.summary,
      });
      toast.success(t('rulesAdmin.saved'));
      closePopup();
      await load();
    } catch (error) {
      toast.error(apiError(error, t('rulesAdmin.saveError')));
    }
  };

  const saveRule = async () => {
    if (popup?.kind !== 'rule') return;
    try {
      await api.patch(routes.admin.rules.rule(popup.id), {
        enabled: draft.enabled === 'on',
        groupId: Number(draft.groupId) || undefined,
        punishmentKind: draft.punishmentKind,
        warningPoints: draft.punishmentKind === 'warnings' && draft.warningPoints !== ''
          ? Number(draft.warningPoints)
          : null,
      });
      await api.put(routes.admin.rules.ruleLocale(popup.id, language), {
        title: draft.title,
        body: draft.body,
      });
      toast.success(t('rulesAdmin.saved'));
      closePopup();
      await load();
    } catch (error) {
      toast.error(apiError(error, t('rulesAdmin.saveError')));
    }
  };

  const createGroup = async () => {
    try {
      await api.post(routes.admin.rules.groups(), {
        scope,
        title: draft.title,
        summary: draft.summary,
        role: draft.role,
        punishmentKind: draft.role === 'offense' && draft.punishmentKind !== 'inherit'
          ? draft.punishmentKind
          : null,
        warningPoints: draft.role === 'offense' && draft.punishmentKind === 'warnings'
          ? Number(draft.warningPoints)
          : null,
      });
      toast.success(t('rulesAdmin.saved'));
      closePopup();
      await load();
    } catch (error) {
      toast.error(apiError(error, t('rulesAdmin.saveError')));
    }
  };

  const createRule = async () => {
    try {
      await api.post(routes.admin.rules.rules(), {
        groupId: Number(draft.groupId),
        title: draft.title,
        body: draft.body,
      });
      toast.success(t('rulesAdmin.saved'));
      closePopup();
      await load();
    } catch (error) {
      toast.error(apiError(error, t('rulesAdmin.saveError')));
    }
  };

  const handleGroupDragEnd = async (result) => {
    if (!result.destination || result.destination.index === result.source.index) return;
    const next = [...groups];
    const [moved] = next.splice(result.source.index, 1);
    next.splice(result.destination.index, 0, moved);
    setCatalog((prev) => (prev ? { ...prev, groups: next } : prev));
    try {
      await api.put(routes.admin.rules.reorderGroups(), { scope, ids: next.map((group) => group.id) });
    } catch (error) {
      toast.error(apiError(error, t('rulesAdmin.saveError')));
      await load();
    }
  };

  const handleRuleDragEnd = async (result, group) => {
    if (!result.destination || result.destination.index === result.source.index) return;
    const nextRules = [...(group.rules || [])];
    const [moved] = nextRules.splice(result.source.index, 1);
    nextRules.splice(result.destination.index, 0, moved);
    setCatalog((prev) => (prev ? {
      ...prev,
      groups: prev.groups.map((item) => (item.id === group.id ? { ...item, rules: nextRules } : item)),
    } : prev));
    try {
      await api.put(routes.admin.rules.reorderRules(), {
        groupId: group.id,
        ids: nextRules.map((rule) => rule.id),
      });
    } catch (error) {
      toast.error(apiError(error, t('rulesAdmin.saveError')));
      await load();
    }
  };

  if (!isAdmin) {
    return (
      <AccessDenied
        metaTitle={t('rulesAdmin.metaTitle')}
        metaDescription={t('rulesAdmin.metaDescription')}
      />
    );
  }

  const showPoints = draft.punishmentKind === 'warnings' && (popup?.kind !== 'group' || draft.role === 'offense');

  return (
    <div className="rules-admin-page">
      <MetaTags {...pageMeta} />
      <header className="rules-admin-page__bar">
        <div className="rules-admin-page__heading">
          <h1>{t('rulesAdmin.title')}</h1>
          <Link to="/admin">{t('rulesAdmin.back')}</Link>
        </div>
        <div className="rules-admin-page__actions">
          {scope === 'pass' && (
            <button type="button" className="btn-fill-secondary btn-sm" onClick={() => setPopup({ kind: 'policy' })}>
              {t('rulesAdmin.editPolicy')}
            </button>
          )}
          {listTab === 'groups' ? (
            <button type="button" className="btn-fill-primary btn-sm" onClick={() => { setDraft({ ...EMPTY_DRAFT, punishmentKind: 'none' }); setPopup({ kind: 'new-group' }); }}>
              {t('rulesAdmin.newGroup')}
            </button>
          ) : (
            <button type="button" className="btn-fill-primary btn-sm" onClick={() => openNewRule()} disabled={!groups.length}>
              {t('rulesAdmin.newRule')}
            </button>
          )}
        </div>
      </header>

      <div className="rules-admin-page__filters">
        <CustomSelect
          label={t('rulesAdmin.scope')}
          width="16rem"
          options={scopeOptions}
          value={optionOf(SCOPES, scope, t)}
          onChange={(option) => {
            setScope(option.value);
            closePopup();
          }}
        />
        <CustomSelect
          label={t('rulesAdmin.language')}
          width="16rem"
          options={languages}
          value={languages.find((item) => item.value === language) || languages[0]}
          onChange={(option) => setLanguage(option.value)}
        />
      </div>

      <div className="rules-admin-page__tabs" role="tablist">
        <button
          type="button"
          role="tab"
          aria-selected={listTab === 'rules'}
          className={`rules-admin-page__tab${listTab === 'rules' ? ' is-active' : ''}`}
          onClick={() => setListTab('rules')}
        >
          {t('rulesAdmin.tabs.rules')}
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={listTab === 'groups'}
          className={`rules-admin-page__tab${listTab === 'groups' ? ' is-active' : ''}`}
          onClick={() => setListTab('groups')}
        >
          {t('rulesAdmin.tabs.groups')}
        </button>
      </div>

      {listTab === 'rules' && (
        groups.length === 0 ? (
          <p className="rules-admin-page__empty">{t('rulesAdmin.noRules')}</p>
        ) : (
          <div className="rules-admin-page__sections">
            {groups.map((group) => (
              <section key={group.id} className={`rules-admin-page__section${group.enabled ? '' : ' is-hidden'}`}>
                <h2 className="rules-admin-page__section-title">
                  {groupTitle(group, language)}
                  <span className="rules-admin-page__section-count">{t('rulesAdmin.ruleCount', { count: (group.rules || []).length })}</span>
                  <PunishmentChip punishment={groupPunishment(group)} t={t} />
                </h2>
                <DragDropContext onDragEnd={(result) => handleRuleDragEnd(result, group)}>
                  <Droppable droppableId={`rules-${group.id}`}>
                    {(provided) => (
                      <div className="rules-admin-page__list" ref={provided.innerRef} {...provided.droppableProps}>
                        {(group.rules || []).map((rule, index) => {
                          const override = rulePunishmentOverride(group, rule);
                          const title = localeOf(rule.locales, language)?.title || localeOf(rule.locales, 'en')?.title || rule.slug;
                          return (
                            <Draggable key={rule.id} draggableId={`rule-${rule.id}`} index={index}>
                              {(dragProvided, snapshot) => (
                                <div
                                  ref={dragProvided.innerRef}
                                  {...dragProvided.draggableProps}
                                  {...dragProvided.dragHandleProps}
                                  className={`rules-admin-page__item${snapshot.isDragging ? ' is-dragging' : ''}${rule.enabled ? '' : ' is-hidden'}`}
                                >
                                  <div className="rules-admin-page__item-copy">
                                    <span className="rules-admin-page__item-name">{title}</span>
                                    <PunishmentChip punishment={override} t={t} />
                                  </div>
                                  <button
                                    type="button"
                                    className="rules-admin-page__icon-button"
                                    aria-label={t('rulesAdmin.edit')}
                                    onMouseDown={(event) => event.stopPropagation()}
                                    onClick={(event) => {
                                      event.stopPropagation();
                                      openRule(group, rule);
                                    }}
                                  >
                                    <EditIcon color="#fff" size="20px" />
                                  </button>
                                </div>
                              )}
                            </Draggable>
                          );
                        })}
                        {provided.placeholder}
                      </div>
                    )}
                  </Droppable>
                </DragDropContext>
              </section>
            ))}
          </div>
        )
      )}

      {listTab === 'groups' && (
        groups.length === 0 ? (
          <p className="rules-admin-page__empty">{t('rulesAdmin.noGroups')}</p>
        ) : (
          <DragDropContext onDragEnd={handleGroupDragEnd}>
            <Droppable droppableId="rule-groups">
              {(provided) => (
                <div className="rules-admin-page__list" ref={provided.innerRef} {...provided.droppableProps}>
                  {groups.map((group, index) => (
                    <Draggable key={group.id} draggableId={`group-${group.id}`} index={index}>
                      {(dragProvided, snapshot) => (
                        <div
                          ref={dragProvided.innerRef}
                          {...dragProvided.draggableProps}
                          {...dragProvided.dragHandleProps}
                          className={`rules-admin-page__item rules-admin-page__item--group${snapshot.isDragging ? ' is-dragging' : ''}${group.enabled ? '' : ' is-hidden'}`}
                        >
                          <div className="rules-admin-page__item-copy">
                            <span className="rules-admin-page__item-name">{groupTitle(group, language)}</span>
                            <span className="rules-admin-page__item-meta">
                              {t('rulesAdmin.ruleCount', { count: (group.rules || []).length })}
                            </span>
                            <PunishmentChip punishment={groupPunishment(group)} t={t} />
                          </div>
                          <div className="rules-admin-page__preview">
                            {(group.rules || []).slice(0, 4).map((rule) => (
                              <span key={rule.id} className="rules-admin-page__preview-chip">
                                {localeOf(rule.locales, language)?.title || localeOf(rule.locales, 'en')?.title || rule.slug}
                              </span>
                            ))}
                            {(group.rules || []).length > 4 && (
                              <span className="rules-admin-page__item-meta">+{(group.rules || []).length - 4}</span>
                            )}
                          </div>
                          <button
                            type="button"
                            className="rules-admin-page__icon-button"
                            aria-label={t('rulesAdmin.edit')}
                            onMouseDown={(event) => event.stopPropagation()}
                            onClick={(event) => {
                              event.stopPropagation();
                              openGroup(group);
                            }}
                          >
                            <EditIcon color="#fff" size="20px" />
                          </button>
                        </div>
                      )}
                    </Draggable>
                  ))}
                  {provided.placeholder}
                </div>
              )}
            </Droppable>
          </DragDropContext>
        )
      )}

      {popup?.kind === 'policy' && (
        <SettingsPopup
          titleId="rules-admin-policy-title"
          title={t('rulesAdmin.editPolicy')}
          onClose={closePopup}
          onSave={savePolicy}
          saveLabel={t('buttons.save', { ns: 'common' })}
        >
          <Field label={t('rulesAdmin.policy.cap')}>
            <input value={policyText.cap} onChange={(event) => setPolicyText((prev) => ({ ...prev, cap: event.target.value }))} />
          </Field>
          <Field label={t('rulesAdmin.policy.ttl')}>
            <input value={policyText.ttl} onChange={(event) => setPolicyText((prev) => ({ ...prev, ttl: event.target.value }))} />
          </Field>
          <Field label={t('rulesAdmin.policy.grace')} hint={t('rulesAdmin.policy.graceHint')}>
            <input value={policyText.grace} onChange={(event) => setPolicyText((prev) => ({ ...prev, grace: event.target.value }))} />
          </Field>
          <Field label={t('rulesAdmin.policy.ladder')}>
            <input value={policyText.ladder} onChange={(event) => setPolicyText((prev) => ({ ...prev, ladder: event.target.value }))} />
          </Field>
        </SettingsPopup>
      )}

      {popup?.kind === 'group' && (
        <SettingsPopup
          titleId="rules-admin-group-title"
          title={t('rulesAdmin.editGroup')}
          onClose={closePopup}
          onSave={saveGroup}
          saveLabel={t('buttons.save', { ns: 'common' })}
        >
          <Field label={t('rulesAdmin.fields.title')}>
            <input value={draft.title} onChange={(event) => setDraft((prev) => ({ ...prev, title: event.target.value }))} />
          </Field>
          <Field label={t('rulesAdmin.fields.summary')}>
            <input value={draft.summary} onChange={(event) => setDraft((prev) => ({ ...prev, summary: event.target.value }))} />
          </Field>
          {!builtinOther && (
            <CustomSelect
              label={t('rulesAdmin.fields.role')}
              width="100%"
              options={labeled(ROLES, t)}
              value={optionOf(ROLES, draft.role, t)}
              onChange={(option) => setDraft((prev) => ({ ...prev, role: option.value }))}
            />
          )}
          {!builtinOther && draft.role === 'offense' && (
            <CustomSelect
              label={t('rulesAdmin.fields.punishment')}
              width="100%"
              options={labeled(GROUP_PUNISHMENTS, t)}
              value={optionOf(GROUP_PUNISHMENTS, draft.punishmentKind, t)}
              onChange={(option) => setDraft((prev) => ({ ...prev, punishmentKind: option.value }))}
            />
          )}
          {!builtinOther && showPoints && (
            <Field label={t('rulesAdmin.fields.points')}>
              <input value={draft.warningPoints} onChange={(event) => setDraft((prev) => ({ ...prev, warningPoints: event.target.value }))} />
            </Field>
          )}
          {!builtinOther && (
            <StateDisplay
              label={t('rulesAdmin.enabled')}
              currentState={draft.enabled}
              states={['off', 'on']}
              activeStates={['on']}
              onChange={(next) => setDraft((prev) => ({ ...prev, enabled: next }))}
            />
          )}
        </SettingsPopup>
      )}

      {popup?.kind === 'rule' && (
        <SettingsPopup
          titleId="rules-admin-rule-title"
          title={t('rulesAdmin.editRule')}
          onClose={closePopup}
          onSave={saveRule}
          saveLabel={t('buttons.save', { ns: 'common' })}
        >
          {!builtinOther && (
            <CustomSelect
              label={t('rulesAdmin.fields.group')}
              width="100%"
              options={groups.map((group) => ({ value: String(group.id), label: groupTitle(group, language) }))}
              value={groups.map((group) => ({ value: String(group.id), label: groupTitle(group, language) })).find((item) => item.value === draft.groupId) || null}
              onChange={(option) => setDraft((prev) => ({ ...prev, groupId: option.value }))}
            />
          )}
          <Field label={t('rulesAdmin.fields.title')}>
            <input value={draft.title} onChange={(event) => setDraft((prev) => ({ ...prev, title: event.target.value }))} />
          </Field>
          <Field label={t('rulesAdmin.fields.body')}>
            <LargeTextarea rows={8} value={draft.body} onChange={(event) => setDraft((prev) => ({ ...prev, body: event.target.value }))} />
          </Field>
          {!builtinOther && (
            <CustomSelect
              label={t('rulesAdmin.fields.punishment')}
              width="100%"
              options={labeled(RULE_PUNISHMENTS, t)}
              value={optionOf(RULE_PUNISHMENTS, draft.punishmentKind, t)}
              onChange={(option) => setDraft((prev) => ({ ...prev, punishmentKind: option.value }))}
            />
          )}
          {!builtinOther && draft.punishmentKind === 'warnings' && (
            <Field label={t('rulesAdmin.fields.points')}>
              <input value={draft.warningPoints} onChange={(event) => setDraft((prev) => ({ ...prev, warningPoints: event.target.value }))} />
            </Field>
          )}
          {!builtinOther && (
            <StateDisplay
              label={t('rulesAdmin.enabled')}
              currentState={draft.enabled}
              states={['off', 'on']}
              activeStates={['on']}
              onChange={(next) => setDraft((prev) => ({ ...prev, enabled: next }))}
            />
          )}
        </SettingsPopup>
      )}

      {popup?.kind === 'new-group' && (
        <SettingsPopup
          titleId="rules-admin-new-group-title"
          title={t('rulesAdmin.newGroup')}
          onClose={closePopup}
          onSave={createGroup}
          saveLabel={t('rulesAdmin.create')}
        >
          <Field label={t('rulesAdmin.fields.title')}>
            <input value={draft.title} onChange={(event) => setDraft((prev) => ({ ...prev, title: event.target.value }))} />
          </Field>
          <Field label={t('rulesAdmin.fields.summary')}>
            <input value={draft.summary} onChange={(event) => setDraft((prev) => ({ ...prev, summary: event.target.value }))} />
          </Field>
          <CustomSelect
            label={t('rulesAdmin.fields.role')}
            width="100%"
            options={labeled(ROLES, t)}
            value={optionOf(ROLES, draft.role, t)}
            onChange={(option) => setDraft((prev) => ({ ...prev, role: option.value }))}
          />
          {draft.role === 'offense' && (
            <CustomSelect
              label={t('rulesAdmin.fields.punishment')}
              width="100%"
              options={labeled(GROUP_PUNISHMENTS, t)}
              value={optionOf(GROUP_PUNISHMENTS, draft.punishmentKind === 'inherit' ? 'none' : draft.punishmentKind, t)}
              onChange={(option) => setDraft((prev) => ({ ...prev, punishmentKind: option.value }))}
            />
          )}
          {draft.role === 'offense' && draft.punishmentKind === 'warnings' && (
            <Field label={t('rulesAdmin.fields.points')}>
              <input value={draft.warningPoints} onChange={(event) => setDraft((prev) => ({ ...prev, warningPoints: event.target.value }))} />
            </Field>
          )}
        </SettingsPopup>
      )}

      {popup?.kind === 'new-rule' && (
        <SettingsPopup
          titleId="rules-admin-new-rule-title"
          title={t('rulesAdmin.newRule')}
          onClose={closePopup}
          onSave={createRule}
          saveLabel={t('rulesAdmin.create')}
        >
          <CustomSelect
            label={t('rulesAdmin.fields.group')}
            width="100%"
            options={groups.map((group) => ({ value: String(group.id), label: groupTitle(group, language) }))}
            value={groups.map((group) => ({ value: String(group.id), label: groupTitle(group, language) })).find((item) => item.value === draft.groupId) || null}
            onChange={(option) => setDraft((prev) => ({ ...prev, groupId: option.value }))}
          />
          <Field label={t('rulesAdmin.fields.title')}>
            <input value={draft.title} onChange={(event) => setDraft((prev) => ({ ...prev, title: event.target.value }))} />
          </Field>
          <Field label={t('rulesAdmin.fields.body')}>
            <LargeTextarea rows={6} value={draft.body} onChange={(event) => setDraft((prev) => ({ ...prev, body: event.target.value }))} />
          </Field>
        </SettingsPopup>
      )}
    </div>
  );
};

function Field({ label, hint, children }) {
  return (
    <label className="rules-admin-popup__field">
      <span>{label}</span>
      {children}
      {hint ? <span className="rules-admin-popup__hint">{hint}</span> : null}
    </label>
  );
}

export default RulesAdminPage;
