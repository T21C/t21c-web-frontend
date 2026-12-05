import { routes } from '@/api/routes';
// tuf-search: #SubmissionCreatorPopup #submissionCreatorPopup #popups #levels #submissionCreator
import { useCallback } from 'react';
import { useTranslation } from 'react-i18next';
import { CreatorStatusBadge } from '@/components/common/display';
import { EntityAssignPopup } from '@/components/popups/EntityAssignPopup';
import api from '@/utils/api';

const CreditRole = {
  CHARTER: 'charter',
  VFXER: 'vfxer',
  SPECIAL_THANKS: 'specialThanks',
  TEAM: 'team',
};

const ROLE_LABELS = {
  charter: 'Charter',
  vfxer: 'VFXer',
  specialThanks: 'Special Thanks',
  team: 'Team',
};

const getUniqueLevelCount = (credits) => {
  if (!credits || !Array.isArray(credits)) return 0;
  return new Set(credits.map((credit) => credit.levelId)).size;
};

const getRoleCreditCount = (credits, role) => {
  if (!credits || !Array.isArray(credits)) return 0;
  return credits.filter((credit) => credit.role === role).length;
};

function aliasNames(aliases) {
  if (!Array.isArray(aliases)) return [];
  return aliases
    .map((entry) => (typeof entry === 'string' ? entry : entry?.alias || entry?.name))
    .filter(Boolean);
}

function EntityRow({ entity, isTeam }) {
  const aliases = aliasNames(entity?.aliases);
  return (
    <>
      <span className="entity-assign-popup__name">
        {entity?.name}
        {entity?.id != null && ` (ID: ${entity.id})`}
      </span>
      {aliases.length > 0 && (
        <span className="entity-assign-popup__aliases">[{aliases.join(', ')}]</span>
      )}
      {!isTeam && entity?.user?.username && (
        <span className="entity-assign-popup__meta">({entity.user.username})</span>
      )}
      {isTeam && entity?.members && (
        <span className="entity-assign-popup__meta">({entity.members.length})</span>
      )}
      {!isTeam && entity?.verificationStatus && (
        <CreatorStatusBadge status={entity.verificationStatus} size="small" />
      )}
    </>
  );
}

export const SubmissionCreatorPopup = ({
  submission,
  onClose,
  onUpdate,
  initialRole,
  initialRequest,
}) => {
  const { t } = useTranslation(['components', 'common']);
  const selectedRole = initialRole || CreditRole.CHARTER;
  const isTeamMode = selectedRole === CreditRole.TEAM;
  const initialId = isTeamMode ? initialRequest?.teamId : initialRequest?.creatorId;
  const initialName = isTeamMode
    ? (typeof initialRequest?.teamName === 'string' ? initialRequest.teamName : '')
    : (typeof initialRequest?.creatorName === 'string' ? initialRequest.creatorName : '');
  const committed = initialId != null ? { id: initialId, name: initialName } : null;

  const search = useCallback(
    async (query, { signal }) => {
      let response;
      if (isTeamMode) {
        response = await api.get(routes.teamsV3.search(), {
          params: { query },
          signal,
        });
      } else {
        response = await api.get(
          `${routes.database.creators.root()}/search/${encodeURIComponent(query)}`,
          { signal },
        );
      }
      const body = response.data;
      return Array.isArray(body) ? body : (body?.results ?? []);
    },
    [isTeamMode],
  );

  const loadDetails = useCallback(
    async (entityId, { signal }) => {
      if (isTeamMode) {
        const response = await api.get(routes.teamsV3.byId(entityId), { signal });
        const team = response.data;
        if (!team) {
          throw new Error(t('submissionCreator.messages.error.teamNotFound'));
        }
        return team;
      }
      const response = await api.get(`${routes.database.creators.root()}/byId/${entityId}`, {
        signal,
      });
      const creator = response.data;
      if (!creator) {
        throw new Error(t('submissionCreator.messages.error.creatorNotFound'));
      }
      return creator;
    },
    [isTeamMode, t],
  );

  const handleAssign = useCallback(
    async (staged, details) => {
      if (!initialRequest?.id) {
        throw new Error(t('submissionCreator.messages.error.creditRequestIdMissing'));
      }
      const name = details?.name || staged.name;
      const updateData = isTeamMode
        ? {
            teamRequestData: {
              ...submission.teamRequestData,
              teamId: staged.id,
              teamName: name,
              isNewRequest: false,
            },
          }
        : {
            creatorRequests: submission.creatorRequests.map((request) =>
              request.id === initialRequest.id
                ? {
                    ...request,
                    creatorId: staged.id,
                    creatorName: name,
                    role: selectedRole,
                    isNewRequest: false,
                  }
                : request,
            ),
          };

      const finalSubmission = await api.put(
        `${routes.admin.submissions.root()}/levels/${submission.id}/profiles`,
        updateData,
      );
      onUpdate(finalSubmission.data);
    },
    [initialRequest, isTeamMode, onUpdate, selectedRole, submission, t],
  );

  const handleCreate = useCallback(
    async ({ name, extras }) => {
      if (!initialRequest?.id) {
        throw new Error(t('submissionCreator.messages.error.creditRequestIdMissing'));
      }
      const aliases = String(extras?.aliases || '')
        .split(',')
        .map((alias) => alias.trim())
        .filter((alias) => alias.length > 0);
      const response = await api.post(
        `${routes.admin.submissions.root()}/levels/${submission.id}/creators`,
        {
          name,
          aliases,
          role: selectedRole,
          creditRequestId: initialRequest.id,
        },
      );
      onUpdate(response.data);
    },
    [initialRequest, onUpdate, selectedRole, submission, t],
  );

  return (
    <EntityAssignPopup
      title={t('submissionCreator.title')}
      contextLine={ROLE_LABELS[selectedRole] || selectedRole}
      onClose={onClose}
      committed={committed}
      allowCreate
      startInCreate={Boolean(initialRequest?.isNewRequest) && initialId == null}
      searchPlaceholder={
        isTeamMode
          ? t('submissionCreator.search.teamPlaceholder')
          : t('submissionCreator.search.placeholder')
      }
      noResultsText={
        isTeamMode
          ? t('submissionCreator.search.noTeamsFound')
          : t('submissionCreator.search.noResults')
      }
      currentLabel={
        isTeamMode
          ? t('submissionCreator.currentTeam.label')
          : t('submissionCreator.currentCreator.label')
      }
      requestNewLabel={t('submissionCreator.buttons.createNew')}
      assignLabel={
        isTeamMode
          ? t('submissionCreator.buttons.assignTeam')
          : t('submissionCreator.buttons.assign')
      }
      createTitle={
        isTeamMode ? t('submissionCreator.teamForm.title') : t('submissionCreator.createForm.title')
      }
      createNameLabel={
        isTeamMode ? t('submissionCreator.teamForm.name') : t('submissionCreator.createForm.name')
      }
      createNamePlaceholder={
        isTeamMode
          ? t('submissionCreator.teamForm.namePlaceholder')
          : t('submissionCreator.createForm.namePlaceholder')
      }
      createSubmitLabel={
        isTeamMode ? t('submissionCreator.buttons.createTeam') : t('submissionCreator.buttons.create')
      }
      successAssign={
        isTeamMode
          ? t('submissionCreator.messages.success.teamAssigned')
          : t('submissionCreator.messages.success.creatorAssigned')
      }
      successCreate={
        isTeamMode
          ? t('submissionCreator.messages.success.teamCreatedAndAssigned')
          : t('submissionCreator.messages.success.creatorCreatedAndAssigned')
      }
      search={search}
      loadDetails={loadDetails}
      initialDraft={{
        name: initialId == null ? initialName : '',
        extras: { aliases: '' },
      }}
      renderResult={(row) => <EntityRow entity={row} isTeam={isTeamMode} />}
      renderCurrent={(row, details) => <EntityRow entity={details || row} isTeam={isTeamMode} />}
      renderDetails={(details) => (
        <div className="entity-assign-popup__stats">
          <h3>
            {isTeamMode
              ? t('submissionCreator.teamStats.title')
              : t('submissionCreator.stats.title')}
          </h3>
          <div className="entity-assign-popup__stats-list">
            {isTeamMode ? (
              <>
                <span>
                  {t('submissionCreator.teamStats.totalLevels')}: {details.levels?.length || 0}
                </span>
                <span>
                  {t('submissionCreator.teamStats.memberCount')}: {details.members?.length || 0}
                </span>
              </>
            ) : (
              <>
                <span>
                  {t('submissionCreator.stats.totalLevels')}: {getUniqueLevelCount(details.credits)}
                </span>
                <span>
                  {t('submissionCreator.stats.charterCount')}:{' '}
                  {getRoleCreditCount(details.credits, 'charter')}
                </span>
                <span>
                  {t('submissionCreator.stats.vfxerCount')}:{' '}
                  {getRoleCreditCount(details.credits, 'vfxer')}
                </span>
              </>
            )}
          </div>
        </div>
      )}
      renderCreateExtra={({ extras, setExtras, disabled }) => (
        <div className="entity-assign-popup__field">
          <label htmlFor="entity-assign-aliases">
            {isTeamMode
              ? t('submissionCreator.teamForm.aliases')
              : t('submissionCreator.createForm.aliases')}
          </label>
          <input
            id="entity-assign-aliases"
            type="text"
            value={extras.aliases || ''}
            onChange={(event) => setExtras({ ...extras, aliases: event.target.value })}
            placeholder={
              isTeamMode
                ? t('submissionCreator.teamForm.aliasesPlaceholder')
                : t('submissionCreator.createForm.aliasesPlaceholder')
            }
            disabled={disabled}
          />
          <small>
            {isTeamMode
              ? t('submissionCreator.teamForm.aliasesHelp')
              : t('submissionCreator.createForm.aliasesHelp')}
          </small>
        </div>
      )}
      onAssign={handleAssign}
      onCreate={handleCreate}
    />
  );
};

export default SubmissionCreatorPopup;
