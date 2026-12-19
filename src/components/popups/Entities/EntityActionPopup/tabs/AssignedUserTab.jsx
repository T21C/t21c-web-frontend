// tuf-search: #AssignedUserTab #assignedUserTab #popups #entities #entityAction #tabs
import React from 'react';
import { SearchField } from '@/components/common/SearchField';
import { userAvatarDisplayUrl } from '@/utils/playerAvatarDisplay';

export const AssignedUserTab = ({
  assignedUser,
  isLoading,
  playerSearch,
  setPlayerSearch,
  playerSearchLoading,
  playerResults,
  handleAssignPlayer,
  showUnassignConfirm,
  setShowUnassignConfirm,
  handleUnassignUser,
  tEntity,
  t,
}) => {
  const hasLinkedUser = Boolean(assignedUser?.id);
  const assignedAvatar = assignedUser ? userAvatarDisplayUrl(assignedUser) : null;

  return (
    <div className="form-section assigned-user-tab">
      {hasLinkedUser ? (
        <div className="form-group">
          <label>{tEntity('user.linked.label')}</label>
          <div className="linked-user-info">
            {assignedAvatar ? (
              <img
                src={assignedAvatar}
                alt={assignedUser.username || ''}
                className="user-avatar"
              />
            ) : null}
            <div className="user-info-content">
              <p className="user-username">
                {assignedUser.username
                  ? `@${assignedUser.username}`
                  : tEntity('user.linked.unknownUser')}
              </p>
              <button
                type="button"
                onClick={() => setShowUnassignConfirm(true)}
                className="unlink-button"
                disabled={isLoading}
              >
                {tEntity('user.linked.unassignButton')}
              </button>
            </div>
          </div>
        </div>
      ) : (
        <>
          <div className="form-group">
            <label>{tEntity('user.search.label')}</label>
            <SearchField
              type="text"
              autoComplete="off"
              value={playerSearch}
              onChange={(e) => setPlayerSearch(e.target.value)}
              placeholder={tEntity('user.search.placeholder')}
            />
          </div>
          <div className="player-results-list">
            {playerSearchLoading ? (
              <div className="player-loading-row">{t('loading.generic', { ns: 'common' })}</div>
            ) : playerResults.length === 0 ? (
              <div className="player-empty-row">
                {playerSearch.trim().length > 0
                  ? tEntity('user.search.noResults')
                  : tEntity('user.search.hint')}
              </div>
            ) : (
              playerResults.map((player) => (
                <div key={player.id} className="player-result-row">
                  <img
                    src={userAvatarDisplayUrl(player) || ''}
                    alt={player.name}
                    className="player-pfp"
                  />
                  <div className="player-result-info">
                    <span className="player-name">
                      {player.user?.nickname || player.name}
                    </span>
                    {player.user?.username ? (
                      <span className="player-handle">@{player.user.username}</span>
                    ) : null}
                  </div>
                  <button
                    type="button"
                    className="assign-row-button"
                    onClick={() => handleAssignPlayer(player)}
                    disabled={isLoading}
                  >
                    {tEntity('user.search.assignButton')}
                  </button>
                </div>
              ))
            )}
          </div>
        </>
      )}

      {showUnassignConfirm ? (
        <div className="confirm-dialog">
          <div className="confirm-content">
            <p>{tEntity('user.linked.unassignConfirm')}</p>
            <div className="confirm-buttons popup-btn-grid">
              <button
                type="button"
                onClick={handleUnassignUser}
                className="confirm-yes"
                disabled={isLoading}
              >
                {tEntity('user.linked.unassignYes')}
              </button>
              <button
                type="button"
                onClick={() => setShowUnassignConfirm(false)}
                className="confirm-no"
                disabled={isLoading}
              >
                {tEntity('user.linked.unassignCancel')}
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
};

export default AssignedUserTab;
