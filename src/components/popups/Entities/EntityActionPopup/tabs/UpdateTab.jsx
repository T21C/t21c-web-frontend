// tuf-search: #UpdateTab #updateTab #popups #entities #entityAction #tabs
import React from 'react';
import { CustomSelect } from '@/components/common/selectors';
import { useTranslation } from 'react-i18next';
import { CDN_IMAGE_ACCEPT } from '@/config/constants/cdnImageAccept';
export const UpdateTab = ({
  type,
  name,
  setName,
  avatarUrl,
  avatarPreview,
  avatarFile,
  setAvatarFile,
  setAvatarPreview,
  handleAvatarUpload,
  handleDeleteAvatar,
  isUploadingAvatar,
  verificationState,
  setVerificationState,
  verificationStateOptions,
  tufVerified,
  setTufVerified,
  genAiStance,
  setGenAiStance,
  genAiStanceOptions = [],
  genAiConditions = '',
  setGenAiConditions,
  dedupeClears,
  setDedupeClears,
  handleUpdate,
  isLoading,
  tEntity,
  isLimited = false,
}) => {
  const { t } = useTranslation(['components', 'common']);
  return (
    <div className="form-section">
      {!isLimited && (
      <div className="form-group">
        <label>{tEntity('form.name')}</label>
        <input
          type="text"
          value={name}
          onChange={(e) => setName(e.target.value)}
        />
      </div>
      )}

      {type === 'artist' && (
        <div className="form-group">
          <label>{tEntity('form.avatarUrl')}</label>
          <div className="avatar-section">
            {(avatarUrl || avatarPreview) && (
              <div className="avatar-preview">
                <img src={avatarUrl || avatarPreview} alt="Avatar" />
                {avatarUrl && (
                  <button onClick={handleDeleteAvatar} className="delete-avatar-btn">
                    {tEntity('buttons.deleteAvatar')}
                  </button>
                )}
              </div>
            )}
            <div className="avatar-upload">
              <input
                type="file"
                accept={CDN_IMAGE_ACCEPT}
                onChange={(e) => {
                  const file = e.target.files?.[0] || null;
                  setAvatarFile(file);
                  if (file) {
                    const reader = new FileReader();
                    reader.onloadend = () => {
                      setAvatarPreview(reader.result);
                    };
                    reader.readAsDataURL(file);
                  } else {
                    setAvatarPreview(null);
                  }
                }}
                id="avatar-upload"
                style={{ display: 'none' }}
              />
              <label htmlFor="avatar-upload" className="upload-label">
                {tEntity('buttons.selectAvatar')}
              </label>
              {avatarFile && (
                <button onClick={handleAvatarUpload} disabled={isUploadingAvatar}>
                  {isUploadingAvatar ? t('loading.uploading', { ns: 'common' }) : t('buttons.upload', { ns: 'common' })}
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      {!isLimited && (
      <div className="form-group">
        <CustomSelect
          label={tEntity('form.verificationState')}
          options={verificationStateOptions}
          value={verificationStateOptions.find(opt => opt.value === verificationState) || verificationStateOptions[0]}
          onChange={(option) => setVerificationState(option?.value || (type === 'song' ? 'pending' : 'unverified'))}
          width="100%"
        />
      </div>
      )}

      {type === 'artist' && (
        <div className="form-group">
          <CustomSelect
            label={tEntity('form.genAiStance', { defaultValue: 'AI Stance' })}
            options={genAiStanceOptions}
            value={genAiStanceOptions.find(opt => opt.value === genAiStance) || genAiStanceOptions[0]}
            onChange={(option) => setGenAiStance(option?.value || 'none')}
            width="100%"
          />
          {genAiStance === 'conditional' && (
            <>
              <label htmlFor="artist-genai-conditions">
                {tEntity('form.genAiConditions', { defaultValue: 'GenAI conditions' })}
              </label>
              <textarea
                id="artist-genai-conditions"
                value={genAiConditions}
                onChange={(e) => setGenAiConditions(e.target.value)}
                placeholder={tEntity('form.genAiConditionsPlaceholder', {
                  defaultValue: 'When genAI is allowed (max 2000 characters). Shown as a tooltip on the stance chip.',
                })}
                maxLength={2000}
                rows={4}
              />
            </>
          )}
        </div>
      )}

      {!isLimited && (
      <div className="form-group">
        <label className="checkbox-label">
          <input
            type="checkbox"
            checked={!!tufVerified}
            onChange={(e) => setTufVerified(e.target.checked)}
          />
          {tEntity('form.tufVerified')}
        </label>
        {type === 'song' && (
          <label className="checkbox-label">
            <input
              type="checkbox"
              checked={!!dedupeClears}
              onChange={(e) => setDedupeClears(e.target.checked)}
            />
            {tEntity('form.dedupeClears')}
          </label>
        )}
      </div>
      )}

      <div className="form-actions">
        <button
          className="submit-button btn-fill-success"
          onClick={handleUpdate}
          disabled={isLoading || (!isLimited && !name.trim())}
        >
          {isLoading ? t('loading.updating', { ns: 'common' }) : t('buttons.update', { ns: 'common' })}
        </button>
      </div>
    </div>
  );
};

export default UpdateTab;
