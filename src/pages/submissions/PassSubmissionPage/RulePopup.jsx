// tuf-search: #RulePopup #rulePopup #submissions #passSubmission
import { useTranslation } from 'react-i18next';
import { PopupShell } from '@/components/common/PopupShell';
import { CloseButton } from '@/components/common/buttons';
import { CheckmarkIcon, CrossedPhoneIcon, CrossIcon } from '@/components/common/icons';
import RuleCatalogView from '@/components/rules/RuleCatalogView';
import strictIcon from '@/assets/icons/Strict.png';
import normalIcon from '@/assets/icons/Normal.png';
import lenientIcon from '@/assets/icons/Lenient.png';
import './RulePopup.css';

const RulePopup = ({ setShowRulesPopup }) => {
  const { t } = useTranslation(['components', 'common']);
  return (
    <PopupShell
      onClose={() => setShowRulesPopup(false)}
      overlayClassName="pass-rules-popup rules-popup-overlay"
      panelClassName="rules-popup"
    >
      <div className="rules-popup-header">
        <h2>{t('passSubmissionRules.title')}</h2>
        <CloseButton
          onClick={() => setShowRulesPopup(false)}
          aria-label={t('buttons.close', { ns: 'common' })}
        />
      </div>
      <div className="rules-popup-content">
        <div className="rules-section">
          <div className="main-rule-container">
            <h2 className="main-rule-title">{t('passSubmissionRules.strictOnly.title')}</h2>
            <div className="judgement-rule-icons">
              <div className="other-judgements-rule-icon-container">
                <img className="other-judgements-rule-icon" src={normalIcon} alt="normal" />
                <CrossIcon className="cross-icon" color="#ff0000bb" size={55} />
              </div>
              <div className="strict-rule-icon-container">
                <img className="strict-rule-icon" src={strictIcon} alt="strict" />
                <CheckmarkIcon color="#44ee44" size={38} />
              </div>
              <div className="other-judgements-rule-icon-container">
                <img className="other-judgements-rule-icon" src={lenientIcon} alt="lenient" />
                <CrossIcon className="cross-icon" color="#ff0000bb" size={55} />
              </div>
            </div>
            <span className="rule-important">{t('passSubmissionRules.strictOnly.note')}</span>
          </div>
        </div>
        <div className="rules-section">
          <div className="main-rule-container">
            <h2 className="main-rule-title content-shadow">{t('passSubmissionRules.noMobile.title')}</h2>
            <div className="crossed-phone-container">
              <CrossedPhoneIcon color="#ff2424" size={80} />
            </div>
          </div>
        </div>
        <RuleCatalogView scope="pass" />
      </div>
    </PopupShell>
  );
};

export default RulePopup;
