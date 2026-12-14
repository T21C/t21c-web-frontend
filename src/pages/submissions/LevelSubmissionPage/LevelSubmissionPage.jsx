import { routes } from '@/api/routes';
// tuf-search: #LevelSubmissionPage #levelSubmissionPage #submissions #levelSubmission

import "./levelsubmission.css";
import placeholder from "@/assets/placeholder/3.png";
import { useEffect, useRef, useState, useMemo } from "react";
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { resolveSubmissionVideoUrl } from "@/utils/resolveVideoUrl";
import { getLocalVideoPreview, getVideoEmbedModifierClass, getVideoIframeReferrerPolicy, getVideoIframeScrolling } from "@/utils/videoLink";
import { loadSubmissionVideoDetail } from "@/utils/fetchVideoDetail";
import { useDebouncedRequest } from "@/hooks/useDebouncedRequest";
import { useArchiveFilePaste } from "@/hooks/useArchiveFilePaste";
import { collectDomFieldPatch, useDomFieldSync } from "@/hooks/useDomFieldSync";
import { useAuth } from "@/contexts/AuthContext";
import { validateFeelingRating, formatDate, truncateString } from "@/utils/Utility";
import { Trans, useTranslation } from "react-i18next";
import i18next from "i18next";
import { ArtistGenAiChip, StagingModeWarning, MetaTags } from "@/components/common/display";
import { buildStaticPageMeta } from '@/utils/meta';
import { ProfileSelector } from "@/components/common/selectors";
import { LevelSelectionPopup, CDNTosPopup, ChartClearNotifyOptInPopup } from "@/components/popups/Levels";
import { AnnouncementDelayPopup, SubmitDelaySplit } from "@/components/popups/Passes";
import {
  EMPTY_ANNOUNCEMENT_DELAY,
  isAnnouncementDelayActive,
  toAnnouncementDelayPayload,
} from "@/utils/announcementDelay";
import { SongSelectorPopup } from "@/components/popups/Songs";
import { ArtistSelectorPopup } from "@/components/popups/Artists";
import { YoutubeVideoPicker } from "@/components/common/cores/YoutubeVideoPicker/YoutubeVideoPicker";

import api from "@/utils/api";
import {
  prepareZipForUpload,
  isAcceptedArchiveFile,
  ARCHIVE_ACCEPT_ATTR,
} from '@/utils/zipUtils';
import { zipLevelFileKey } from '@/components/popups/Levels/ZipLevelFilesList/ZipLevelFilesList';
import { isRestrictingArtistGenAiStance } from '@/utils/verificationStates';
import { hasFlag, isUserBanned, permissionFlags } from "@/utils/UserPermissions";
import { QuestionmarkCircleIcon } from "@/components/common/icons";
import { Tooltip } from '@/components/common/display/Tooltip';
import toast from "react-hot-toast";
import { CDN_IMAGE_ACCEPT } from '@/config/constants/cdnImageAccept';
import {
  validateLevel,
  LEVEL_SUBMISSION_ZIP_MAX_BYTES,
  uploadLevelZip,
  submitLevel,
  selectLevelChart,
} from '@/utils/submissions/levelSubmission';
import { getSubmissionErrorMessage } from '@/utils/submissions/formErrors';
import { useJobProgressStream } from '@/hooks/useJobProgressStream';
import { CLIENT_PREF_KEYS, getClientPreference } from '@/utils/clientPreferences';
import SubmissionTagRequest from '@/components/submissions/SubmissionTagRequest/SubmissionTagRequest';
import { LevelMentionField } from '@/components/misc';

/** Keep in sync with server/src/server/submissions/submissionEvidenceRules.ts (display-only). */
const SONG_VERIFICATION_NO_EVIDENCE = new Set(['ysmod_only', 'allowed']);
const ARTIST_VERIFICATION_NO_EVIDENCE = new Set(['ysmod_only', 'allowed', 'mostly_allowed']);
const ARTIST_LINEUP_WAIVES_SONG_EVIDENCE = new Set(['allowed', 'mostly_allowed']);

const normalizeVerificationState = (value) =>
  typeof value === 'string' && value.trim() ? value.trim().toLowerCase() : null;

const songStateDoesNotRequireEvidenceDisplay = (state) => {
  const n = normalizeVerificationState(state);
  return Boolean(n && SONG_VERIFICATION_NO_EVIDENCE.has(n));
};

const artistStateDoesNotRequireEvidenceDisplay = (state) => {
  const n = normalizeVerificationState(state);
  return Boolean(n && ARTIST_VERIFICATION_NO_EVIDENCE.has(n));
};

const artistLineupWaivesSongEvidenceDisplay = (establishedStates) => {
  if (!establishedStates.length) return false;
  return establishedStates.every((s) => {
    const n = normalizeVerificationState(s);
    return Boolean(n && ARTIST_LINEUP_WAIVES_SONG_EVIDENCE.has(n));
  });
};

const getEstablishedArtistStatesForDisplay = (artistList) =>
  artistList.filter((a) => a.id && !a.isNewRequest).map((a) => a.verificationState);

/** UI hint only; server enforces evidence in form route. */
const displaySongEvidenceLikelyRequired = (song, artistList) => {
  if (!song?.isNewRequest) return false;
  if (song.songId && songStateDoesNotRequireEvidenceDisplay(song.verificationState)) return false;
  const lineup = getEstablishedArtistStatesForDisplay(artistList || []);
  if (artistLineupWaivesSongEvidenceDisplay(lineup)) return false;
  return true;
};

const displayArtistEvidenceLikelyRequired = (artistList) =>
  artistList.some((a) => {
    if (!a.isNewRequest) return false;
    if (!a.id) return true;
    return !artistStateDoesNotRequireEvidenceDisplay(a.verificationState);
  });

function AddCreatorButton({ onClick, children, pad = false }) {
  return (
    <button
      className={`add-creator-btn btn-fill-ghost btn-sm ${pad ? 'pad' : ''}`}
      onClick={onClick}
      type="button"
    >
      <span className="add-creator-btn__mark" aria-hidden="true">+</span>
      {children}
    </button>
  );
}

const LevelSubmissionPage = () => {
  const initialFormState = {
    levelId: '',
    videoLink: '',
    speed: 1.0,
    is12K: false,
    is16K: false,
    isNoHoldTap: false,
    isWorldsFirst: false,
    accuracy: 0,
    scoreV2: 0,
    feelingDifficulty: 1.0,
    title: '',
    rawTime: '',
    artist: '',
    diff: '',
    song: '',
    suffix: '',
    dlLink: '',
    workshopLink: '',
    charter: null,
    vfxer: null,
    team: null,
    levelZip: null,
    songId: null,
    artistId: null,
    isNewSongRequest: false,
    isNewArtistRequest: false,
    notes: '',
    tagIds: [],
  };

  const { t } = useTranslation('pages');
  const location = useLocation();
  const pageMeta = useMemo(
    () =>
      buildStaticPageMeta({
        title: t('levelSubmission.title'),
        description: t('submission.meta.description'),
        pathname: location.pathname,
        noindex: true,
      }),
    [t, location.pathname],
  );
  const { user } = useAuth();
  const navigate = useNavigate();

  useEffect(() => {
    if (hasFlag(user, permissionFlags.SUBMISSIONS_PAUSED) || isUserBanned(user) || !hasFlag(user, permissionFlags.EMAIL_VERIFIED)) {
      navigate('/submission')
    }
  }, [user]);

  const [form, setForm] = useState(initialFormState);
  const [formStateKey, setFormStateKey] = useState(0);
  const [isInvalidFeelingRating, setIsInvalidFeelingRating] = useState(false);
  const [isFormValid, setIsFormValid] = useState(false);
  const [isFormValidDisplay, setIsFormValidDisplay] = useState({});
  const [finalSubmissionId, setFinalSubmissionId] = useState(null);

  const [submitAttempt, setSubmitAttempt] = useState(false);
  const [submission, setSubmission] = useState(false);

  const [videoDetail, setVideoDetail] = useState(null);
  const [videoLinkResolving, setVideoLinkResolving] = useState(false);
  const [pendingProfiles, setPendingProfiles] = useState([]);

  // State for multiple creators
  const [charters, setCharters] = useState([{ name: '', id: null, isNewRequest: false }]);
  const [vfxers, setVfxers] = useState([{ name: '', id: null, isNewRequest: false }]);
  const [specialThanks, setSpecialThanks] = useState([{ name: '', id: null, isNewRequest: false }]);
  const [team, setTeam] = useState({ name: '', id: null, isNewRequest: false });

  // State for song/artist selection
  const [selectedSong, setSelectedSong] = useState(null);
  const [artists, setArtists] = useState([{ name: '', id: null, isNewRequest: false }]);
  const [genAiAcknowledged, setGenAiAcknowledged] = useState(false);
  const [delayRequest, setDelayRequest] = useState(EMPTY_ANNOUNCEMENT_DELAY);
  const [delayPopupOpen, setDelayPopupOpen] = useState(false);
  const [showSongSelector, setShowSongSelector] = useState(false);
  const [showArtistSelector, setShowArtistSelector] = useState({ show: false, index: 0 });
  const [evidenceFiles, setEvidenceFiles] = useState([]);
  const [evidenceType, setEvidenceType] = useState('song'); // 'song' or 'artist'

  const [levelZipInfo, setLevelZipInfo] = useState(null);
  const [showLevelSelection, setShowLevelSelection] = useState(false);
  const [levelFiles, setLevelFiles] = useState([]);
  const [selectedFileId, setSelectedFileId] = useState(null);

  const [showCdnTos, setShowCdnTos] = useState(false);
  const [showChartClearNotifyOptIn, setShowChartClearNotifyOptIn] = useState(false);
  const [chartClearOptInBusy, setChartClearOptInBusy] = useState(false);
  const [pendingZipFile, setPendingZipFile] = useState(null);
  const [isDragOver, setIsDragOver] = useState(false);
  const [uploadProgress, setUploadProgress] = useState({ phase: 'idle', percent: 0 });
  const [cdnJobId, setCdnJobId] = useState(null);
  const uploadAbortRef = useRef(null);
  const pendingLinkSubmitRef = useRef(false);
  const acceptedCdnTosThisVisitRef = useRef(false);
  const formDomRef = useRef(null);
  const formValueRef = useRef(form);
  formValueRef.current = form;

  const restrictingGenAiArtists = useMemo(
    () => artists.filter((artist) => (
      artist.id && !artist.isNewRequest && isRestrictingArtistGenAiStance(artist.genAiStance)
    )),
    [artists],
  );
  const restrictingGenAiKey = restrictingGenAiArtists.map((artist) => artist.id).join(',');
  useEffect(() => {
    setGenAiAcknowledged(false);
  }, [restrictingGenAiKey]);

  useDomFieldSync(formDomRef, form, (patch) => {
    setForm((prev) => {
      let changed = false;
      const next = { ...prev };
      Object.entries(patch).forEach(([name, value]) => {
        if (typeof prev[name] !== 'string' || prev[name] === value) return;
        next[name] = value;
        changed = true;
      });
      return changed ? next : prev;
    });
  }, { scanOnMount: true });

  const { job: cdnJob } = useJobProgressStream(cdnJobId, Boolean(submission && cdnJobId));

  const resolveVideoLinkRequest = useDebouncedRequest(500);

  const maybePromptChartClearNotify = async () => {
    try {
      const { data } = await api.get(routes.notifications.preferences());
      const pref = (data?.preferences || []).find((row) => row.type === 'chart.cleared');
      if (!pref || pref.inAppExplicit) return;
      setShowChartClearNotifyOptIn(true);
    } catch (error) {
      console.error('Failed to check chart-clear notification preference:', error);
    }
  };

  const saveChartClearOptIn = async (enabled) => {
    if (chartClearOptInBusy) return;
    setChartClearOptInBusy(true);
    try {
      await api.put(routes.notifications.preferences(), {
        type: 'chart.cleared',
        inApp: enabled,
      });
      setShowChartClearNotifyOptIn(false);
    } catch (error) {
      console.error('Failed to save chart-clear notification preference:', error);
      toast.error(t('settings.notifications.saveError'));
    } finally {
      setChartClearOptInBusy(false);
    }
  };

  const validateForm = (source = form) => {
    // Use selected song/artist or fallback to form text fields
    const songValue = selectedSong?.songName || source.song;
    const hasArtists = artists.some(artist => artist.name && (artist.id !== null || artist.isNewRequest));
    const artistValue = artists.length > 0 ? artists.map(a => a.name).filter(Boolean).join(', ') : source.artist;
    
    const validationResult = {};
    const displayValidationRes = {};
    
    // Validate required fields
    validationResult.artist = hasArtists || artistValue?.trim?.() !== '';
    validationResult.song = songValue?.trim?.() !== '';
    validationResult.diff = source.diff?.trim?.() !== '';
    validationResult.videoLink = source.videoLink?.trim?.() !== '';

    // Credits: a charter is required. VFX, special thanks, and team are optional.
    validationResult.charter = charters.some(charter => 
      charter.name && (charter.id !== null || charter.isNewRequest)
    );

    // Validate download links - only required if no zip is uploaded
    validationResult.directLink = source.levelZip || source.dlLink?.trim?.() !== '' || source.workshopLink?.trim?.() !== '';
    validationResult.genAiAcknowledged = restrictingGenAiArtists.length === 0 || genAiAcknowledged;
    
    // Check for pending profile creations
    const newPendingProfiles = [];
    
    // Add charter profiles
    charters.forEach(charter => {
      if (charter.name && charter.isNewRequest) {
        newPendingProfiles.push({
          type: 'charter',
          name: charter.name
        });
      }
    });

    // Add VFX-er profiles
    vfxers.forEach(vfxer => {
      if (vfxer.name && vfxer.isNewRequest) {
        newPendingProfiles.push({
          type: 'vfxer',
          name: vfxer.name
        });
      }
    });

    specialThanks.forEach(credit => {
      if (credit.name && credit.isNewRequest) {
        newPendingProfiles.push({
          type: 'specialThanks',
          name: credit.name
        });
      }
    });

    // Add team profile if needed
    if (team.name && team.isNewRequest) {
      newPendingProfiles.push({
        type: 'team',
        name: team.name
      });
    }

    setPendingProfiles(newPendingProfiles);

    for (const field in validationResult) {
      displayValidationRes[field] = submitAttempt ? validationResult[field] : true;
    }
    
    const frValid = validateFeelingRating(source.diff || '');
    setIsInvalidFeelingRating(!frValid);
    setIsFormValidDisplay(displayValidationRes);
    setIsFormValid(validationResult);
    return validationResult;
  };

  useEffect(() => {
    validateForm();
  }, [form, submitAttempt, charters, vfxers, specialThanks, team, selectedSong, artists]);

  useEffect(() => {
    const videoLink = form.videoLink?.trim?.() ?? "";
    if (!videoLink) {
      setVideoDetail(null);
      setVideoLinkResolving(false);
      return;
    }

    setVideoLinkResolving(true);
    setVideoDetail(getLocalVideoPreview(videoLink));

    resolveVideoLinkRequest(async ({ signal }) => {
      let previewUrl = videoLink;
      try {
        const { url: resolvedUrl, resolved } = await resolveSubmissionVideoUrl(videoLink, { signal });
        if (resolved && resolvedUrl && resolvedUrl !== videoLink) {
          setForm((prevForm) => ({ ...prevForm, videoLink: resolvedUrl }));
          toast.success(t('levelSubmission.videoInfo.linkResolved', {
            defaultValue: 'Short link resolved',
          }));
        }
        if (resolvedUrl) previewUrl = resolvedUrl;
      } catch (error) {
        if (api.isCancel(error)) throw error;
        console.error("Error fetching data:", error);
      }

      const detail = await loadSubmissionVideoDetail(previewUrl, { signal });
      if (detail) {
        setVideoDetail(detail);
      } else if (!getLocalVideoPreview(videoLink)) {
        setVideoDetail(null);
      }
    })
      .catch((error) => {
        if (api.isCancel(error)) return;
        console.error("Error fetching data:", error);
        if (!getLocalVideoPreview(videoLink)) {
          setVideoDetail(null);
        }
      })
      .finally(() => {
        setVideoLinkResolving(false);
      });

    return () => {
      resolveVideoLinkRequest.cancel();
    };
  }, [form.videoLink, resolveVideoLinkRequest, t]);

  const handleInputChange = (e) => {
    const { name, value } = e.target;
    setForm((prev) => (prev[name] === value ? prev : {
      ...prev,
      [name]: value,
    }));
  };

  const commitDomFields = () => {
    const patch = collectDomFieldPatch(formDomRef.current, formValueRef.current);
    if (!patch) return formValueRef.current;
    const next = { ...formValueRef.current, ...patch };
    formValueRef.current = next;
    setForm(next);
    return next;
  };

  const resetForm = () => {
    setFormStateKey((k) => k + 1);
    // Reset all form state
    setForm(initialFormState);
    setPendingProfiles([]);
    setVideoDetail(null);
    setLevelZipInfo(null);
    setPendingZipFile(null);
    setShowCdnTos(false);
    pendingLinkSubmitRef.current = false;
    acceptedCdnTosThisVisitRef.current = false;
    setIsDragOver(false);
    setUploadProgress({ phase: 'idle', percent: 0 });
    setCdnJobId(null);
    setFinalSubmissionId(null);
    setDelayRequest(EMPTY_ANNOUNCEMENT_DELAY);
    setDelayPopupOpen(false);

    // Reset creator states with empty values
    setCharters([{ name: '', id: null, isNewRequest: false }]);
    setVfxers([{ name: '', id: null, isNewRequest: false }]);
    setSpecialThanks([{ name: '', id: null, isNewRequest: false }]);
    setTeam({ name: '', id: null, isNewRequest: false });

    // Reset song/artist selection
    setSelectedSong(null);
    setArtists([{ name: '', id: null, isNewRequest: false }]);
    setGenAiAcknowledged(false);
    setEvidenceFiles([]);
    setEvidenceType('song');
    // Note: Artist selector will be re-enabled automatically when selectedSong is null

    // Reset validation states
    setSubmitAttempt(false);
    setIsInvalidFeelingRating(false);
    setIsFormValidDisplay({});
  };

  const handleSubmit = async (e) => {
    e.preventDefault();

    if(!user){
      console.error("No user logged in");
      toast.error(t('levelSubmission.alert.login'));
      return;
    }

    const submittedForm = commitDomFields();
    const validationResult = validateForm(submittedForm);
    const invalidKeys = Object.entries(validationResult).filter(([, ok]) => !ok).map(([k]) => k);

    if (invalidKeys.length > 0) {
      setSubmitAttempt(true);

      const labelForKey = (k) => {
        const fallback = {
          song: 'Song',
          artist: 'Artist',
          diff: 'Difficulty',
          videoLink: 'Video link',
          charter: 'Charter',
          directLink: 'Download/Workshop/Zip',
          genAiAcknowledged: 'GenAI confirmation',
        };
        return t(`levelSubmission.fieldShort.${k}`, { defaultValue: fallback[k] || k });
      };

      if (invalidKeys.includes('genAiAcknowledged')) {
        toast.error(t('levelSubmission.warnings.genAiRequired', {
          defaultValue: 'Confirm you followed the genAI requirements of the credited artists',
        }));
      }

      const shownCount = 3;
      const invalidFieldsText = invalidKeys.map(labelForKey).slice(0, shownCount).join(', ');
      const remainingCount = invalidKeys.length - shownCount;
      const moreText =
        remainingCount > 0 ? ` ${t('levelSubmission.alert.more', { count: remainingCount })}` : '';

      toast.error(`${t('levelSubmission.alert.form')}: ${invalidFieldsText}${moreText}`);
      return;
    }

    const importFromLink = Boolean(
      !submittedForm.levelZip &&
        (submittedForm.dlLink?.trim() || submittedForm.workshopLink?.trim()),
    );
    if (importFromLink && !hasAgreedToCdnTos() && !acceptedCdnTosThisVisitRef.current) {
      pendingLinkSubmitRef.current = true;
      setShowCdnTos(true);
      return;
    }

    setSubmission(true);
    setUploadProgress({ phase: 'validating', percent: 0 });
    setCdnJobId(null);

    const abortController = new AbortController();
    uploadAbortRef.current = abortController;

    try {
      const { url: cleanedVideoUrl } = await resolveSubmissionVideoUrl(submittedForm.videoLink);

      const creatorRequests = [
        ...charters
          .filter(charter => charter.name)
          .map(charter => ({
            role: 'charter',
            creatorName: charter.name,
            creatorId: charter.id,
            isNewRequest: charter.isNewRequest
          })),
        ...vfxers
          .filter(vfxer => vfxer.name)
          .map(vfxer => ({
            role: 'vfxer',
            creatorName: vfxer.name,
            creatorId: vfxer.id,
            isNewRequest: vfxer.isNewRequest
          })),
        ...specialThanks
          .filter(credit => credit.name)
          .map(credit => ({
            role: 'specialThanks',
            creatorName: credit.name,
            creatorId: credit.id,
            isNewRequest: credit.isNewRequest
          }))
      ];

      const teamRequest = team.name ? {
        teamName: team.name,
        teamId: team.id,
        isNewRequest: team.isNewRequest
      } : null;

      const artistDisplayName = artists.length > 0
        ? artists.map(a => a.name).filter(Boolean).join(', ')
        : submittedForm.artist;
      const firstArtistId = artists.length === 1 && artists[0].id ? artists[0].id : null;
      const hasNewArtistRequest = artists.some(artist => artist.isNewRequest);

      const artistRequests = artists
        .filter(artist => artist.name)
        .map(artist => ({
          artistName: artist.name,
          artistId: artist.id,
          isNewRequest: artist.isNewRequest,
          verificationState: artist.verificationState || null
        }));

      const payload = {
        artist: artistDisplayName,
        song: selectedSong?.songName || submittedForm.song,
        songId: selectedSong?.songId || null,
        artistId: firstArtistId,
        isNewSongRequest: selectedSong?.isNewRequest || false,
        songVerificationState: selectedSong?.isNewRequest
          ? (selectedSong?.verificationState || 'pending')
          : null,
        isNewArtistRequest: hasNewArtistRequest,
        diff: submittedForm.diff,
        suffix: submittedForm.suffix || '',
        notes: submittedForm.notes || '',
        tagIds: submittedForm.tagIds || [],
        videoLink: cleanedVideoUrl,
        directDL: submittedForm.dlLink,
        wsLink: submittedForm.workshopLink,
        creatorRequests,
        teamRequest,
        artistRequests,
        genAiAcknowledged,
        hasZip: Boolean(submittedForm.levelZip),
        evidenceType: evidenceFiles.length > 0 ? evidenceType : null,
        originalname: submittedForm.levelZip
          ? (typeof submittedForm.levelZip.name === 'string' ? submittedForm.levelZip.name.normalize('NFC') : submittedForm.levelZip.name)
          : null,
        ...toAnnouncementDelayPayload(delayRequest),
      };

      await validateLevel(payload, { signal: abortController.signal });

      let uploadSessionId = null;
      if (submittedForm.levelZip) {
        setUploadProgress({ phase: 'uploading', percent: 0 });
        const session = await uploadLevelZip(submittedForm.levelZip, {
          signal: abortController.signal,
          onProgress: (p) => {
            const percent = typeof p?.percent === 'number' ? p.percent : 0;
            setUploadProgress({ phase: p?.phase || 'uploading', percent });
          },
        });
        uploadSessionId = session?.id ?? null;
      }

      const needsCdnIngest = Boolean(uploadSessionId) || importFromLink;
      const cdnUploadJobId = needsCdnIngest ? crypto.randomUUID() : null;
      if (cdnUploadJobId) {
        setCdnJobId(cdnUploadJobId);
      }
      setUploadProgress({
        phase: importFromLink ? 'importing' : 'submitting',
        percent: importFromLink ? 0 : 100,
      });

      const response = await submitLevel({
        payload,
        uploadSessionId,
        uploadJobId: cdnUploadJobId,
        evidenceFiles,
        signal: abortController.signal,
      });

      if (response?.requiresLevelSelection) {
        setLevelFiles(response.levelFiles);
        setSelectedFileId(response.fileId);
        setShowLevelSelection(true);
        resetForm();
        setFinalSubmissionId(response.submissionId);
        setSubmission(false);
        return;
      }

      if (response?.success) {
        resetForm();
        toast.success(t('levelSubmission.alert.success'));
        void maybePromptChartClearNotify();
      } else {
        throw new Error(response?.error || 'Failed to submit form');
      }
    } catch (error) {
      if (error?.name === 'AbortError' || error?.name === 'CanceledError') {
        return;
      }
      console.error('Submission error:', error);
      // Prefer message: API `details` is structured metadata (object), not display text.
      const errMsg = getSubmissionErrorMessage(error);
      toast.error(`${t('levelSubmission.alert.error')} ${truncateString(errMsg, 120)}`);
    } finally {
      uploadAbortRef.current = null;
      setSubmission(false);
      setUploadProgress({ phase: 'idle', percent: 0 });
      setCdnJobId(null);
    }
  };

  const handleLevelSelect = async (selectedLevel) => {
    try {
      setSubmission(true);
      const response = await selectLevelChart({
        submissionId: finalSubmissionId,
        selectedLevel,
      });

      if (response?.success) {
        resetForm();
        toast.success(t('levelSubmission.alert.success'));
        void maybePromptChartClearNotify();
      } else {
        throw new Error(response?.error || 'Failed to select level');
      }
    } catch (error) {
      console.error('Level selection error:', error);
      toast.error(error.message || 'Failed to select level');
    } finally {
      setShowLevelSelection(false);
      setLevelFiles([]);
      setSelectedFileId(null);
      setSubmission(false);
    }
  };

  const handleLevelSelectionClose = async () => {
    if (submission) return;
    const leaveDefault = window.confirm(t('levelSubmission.levelSelection.leaveDefault'));
    if (!leaveDefault) return;

    try {
      setSubmission(true);
      const largestFile = levelFiles.reduce((largest, current) =>
        current.size > largest.size ? current : largest
      );

      const response = await selectLevelChart({
        submissionId: finalSubmissionId,
        selectedLevel: zipLevelFileKey(largestFile) || largestFile.name,
      });

      if (response?.success) {
        resetForm();
        toast.success(t('levelSubmission.alert.success'));
        void maybePromptChartClearNotify();
      } else {
        throw new Error(response?.error || 'Failed to select level');
      }
    } catch (error) {
      console.error('Level selection error:', error);
      toast.error(error.message || 'Failed to select level');
    } finally {
      setShowLevelSelection(false);
      setLevelFiles([]);
      setSelectedFileId(null);
      setSubmission(false);
    }
  };

  const addCharter = () => {
    if (!Array.isArray(charters)) {
      setCharters([{ name: '', id: null, isNewRequest: false }]);
      return;
    }
    setCharters([...charters, { name: '', id: null, isNewRequest: false }]);
  };

  const removeCharter = (index) => {
    if (!Array.isArray(charters)) {
      setCharters([{ name: '', id: null, isNewRequest: false }]);
      return;
    }
    setCharters(charters.filter((_, i) => i !== index));
  };

  const addVfxer = () => {
    if (!Array.isArray(vfxers)) {
      setVfxers([{ name: '', id: null, isNewRequest: false }]);
      return;
    }
    setVfxers([...vfxers, { name: '', id: null, isNewRequest: false }]);
  };

  const removeVfxer = (index) => {
    if (!Array.isArray(vfxers)) {
      setVfxers([{ name: '', id: null, isNewRequest: false }]);
      return;
    }
    setVfxers(vfxers.filter((_, i) => i !== index));
  };

  const handleCharterChange = (index, value) => {
    if (!Array.isArray(charters)) {
      setCharters([{ name: '', id: null, isNewRequest: false }]);
      return;
    }
    setCharters(prev => prev.map((charter, i) => 
      i === index ? (value || { name: '', id: null, isNewRequest: false }) : charter
    ));
  };

  const handleVfxerChange = (index, value) => {
    if (!Array.isArray(vfxers)) {
      setVfxers([{ name: '', id: null, isNewRequest: false }]);
      return;
    }
    setVfxers(prev => prev.map((vfxer, i) => 
      i === index ? (value || { name: '', id: null, isNewRequest: false }) : vfxer
    ));
  };

  const addSpecialThanks = () => {
    if (!Array.isArray(specialThanks)) {
      setSpecialThanks([{ name: '', id: null, isNewRequest: false }]);
      return;
    }
    setSpecialThanks([...specialThanks, { name: '', id: null, isNewRequest: false }]);
  };

  const removeSpecialThanks = (index) => {
    if (!Array.isArray(specialThanks)) {
      setSpecialThanks([{ name: '', id: null, isNewRequest: false }]);
      return;
    }
    setSpecialThanks(specialThanks.filter((_, i) => i !== index));
  };

  const handleSpecialThanksChange = (index, value) => {
    if (!Array.isArray(specialThanks)) {
      setSpecialThanks([{ name: '', id: null, isNewRequest: false }]);
      return;
    }
    setSpecialThanks(prev => prev.map((credit, i) =>
      i === index ? (value || { name: '', id: null, isNewRequest: false }) : credit
    ));
  };

  const addArtist = () => {
    if (!Array.isArray(artists)) {
      setArtists([{ name: '', id: null, isNewRequest: false }]);
      return;
    }
    setArtists([...artists, { name: '', id: null, isNewRequest: false }]);
  };

  const removeArtist = (index) => {
    if (!Array.isArray(artists)) {
      setArtists([{ name: '', id: null, isNewRequest: false }]);
      return;
    }
    if (artists.length === 1) {
      // Keep at least one empty entry
      setArtists([{ name: '', id: null, isNewRequest: false }]);
    } else {
      setArtists(artists.filter((_, i) => i !== index));
    }
    
    // Update form
    const updatedArtists = artists.filter((_, i) => i !== index);
    const artistDisplayName = updatedArtists.map(a => a.name).filter(Boolean).join(', ');
    const hasNewArtistRequest = updatedArtists.some(a => a.isNewRequest);
    setForm(prev => ({
      ...prev,
      artist: artistDisplayName,
      artistId: updatedArtists.length === 1 && updatedArtists[0].id ? updatedArtists[0].id : null,
      isNewArtistRequest: hasNewArtistRequest
    }));
  };

  const handleArtistChange = (index, value) => {
    if (!Array.isArray(artists)) {
      setArtists([{ name: '', id: null, isNewRequest: false }]);
      return;
    }
    const updatedArtists = artists.map((artist, i) => 
      i === index ? (value || { name: '', id: null, isNewRequest: false }) : artist
    );
    setArtists(updatedArtists);
    
    // Update form
    const artistDisplayName = updatedArtists.map(a => a.name).filter(Boolean).join(', ');
    const hasNewArtistRequest = updatedArtists.some(a => a.isNewRequest);
    setForm(prev => ({
      ...prev,
      artist: artistDisplayName,
      artistId: updatedArtists.length === 1 && updatedArtists[0].id ? updatedArtists[0].id : null,
      isNewArtistRequest: hasNewArtistRequest
    }));
  };

  // Check if user has agreed to CDN ToS
  const hasAgreedToCdnTos = () => {
    return getClientPreference(CLIENT_PREF_KEYS.SUBMISSIONS_CDN_TOS_AGREED, false) === true;
  };

  const handleCdnTosAgree = () => {
    setShowCdnTos(false);
    acceptedCdnTosThisVisitRef.current = true;
    if (pendingZipFile) {
      processZipUpload(pendingZipFile);
      setPendingZipFile(null);
    }
    if (pendingLinkSubmitRef.current) {
      pendingLinkSubmitRef.current = false;
      queueMicrotask(() => {
        handleSubmit({ preventDefault() {} });
      });
    }
  };

  const handleCdnTosDecline = () => {
    setShowCdnTos(false);
    setPendingZipFile(null);
    pendingLinkSubmitRef.current = false;
  };

  const processZipUpload = async (file) => {
    try {
      // Validate file type and size
      if (file.size > LEVEL_SUBMISSION_ZIP_MAX_BYTES) {
        toast.error(t('levelSubmission.alert.invalidZipSize', { maxSize: 1024 }));
        return;
      }

      // Prepare zip file for upload
      const preparedZip = prepareZipForUpload(file);
      if (!preparedZip) {
        toast.error(t('levelSubmission.alert.invalidZip'));
        return;
      }

      setLevelZipInfo({
        name: preparedZip.originalName,
        size: preparedZip.size
      });

      setForm(prev => ({
        ...prev,
        levelZip: preparedZip.file
      }));

    } catch (error) {
      console.error('Error preparing zip file:', error);
      toast.error(t('levelSubmission.alert.invalidZip'));
    }
  };

  const acceptZipFile = (file) => {
    if (!file) return;
    if (!isAcceptedArchiveFile(file)) {
      toast.error(t('levelSubmission.alert.invalidZip'));
      return;
    }
    if (!hasAgreedToCdnTos()) {
      setPendingZipFile(file);
      setShowCdnTos(true);
      return;
    }
    processZipUpload(file);
  };

  const handleZipUpload = async (event) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    acceptZipFile(file);
  };

  const handleRemoveZip = () => {
    setLevelZipInfo(null);
    setForm(prev => ({
      ...prev,
      levelZip: null
    }));
  };

  // Drag and drop handlers for zip upload
  const handleZipDragOver = (e) => {
    e.preventDefault();
    e.stopPropagation();
  };

  const handleZipDragEnter = (e) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragOver(true);
  };

  const handleZipDragLeave = (e) => {
    e.preventDefault();
    e.stopPropagation();
    // Only set drag over to false if we're leaving the container entirely
    if (e.currentTarget.contains(e.relatedTarget)) return;
    setIsDragOver(false);
  };

  const handleZipDrop = (e) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragOver(false);

    const file = e.dataTransfer?.files?.[0];
    if (!file) return;
    acceptZipFile(file);
  };

  useArchiveFilePaste(
    acceptZipFile,
    !levelZipInfo &&
      !submission &&
      !showCdnTos &&
      !showLevelSelection &&
      !showSongSelector &&
      !showArtistSelector.show &&
      !showChartClearNotifyOptIn,
  );

  return (
    <div className="level-submission-page">
      <MetaTags {...pageMeta} />
      <div className="form-container">
        {import.meta.env.MODE !== "production" && <StagingModeWarning />}

        {showLevelSelection && (
          <LevelSelectionPopup
            isOpen={showLevelSelection}
            levelFiles={levelFiles}
            onSelect={handleLevelSelect}
            onClose={handleLevelSelectionClose}
            closeDisabled={submission}
          />
        )}

        {/* CDN ToS Agreement Prompt */}
        {showCdnTos && (
          <CDNTosPopup 
            onAgree={handleCdnTosAgree}
            onDecline={handleCdnTosDecline}
          />
        )}

        {showChartClearNotifyOptIn && (
          <ChartClearNotifyOptInPopup
            busy={chartClearOptInBusy}
            onEnable={() => saveChartClearOptIn(true)}
            onDismiss={() => saveChartClearOptIn(false)}
          />
        )}

        <AnnouncementDelayPopup
          isOpen={delayPopupOpen}
          subject="level"
          initialSkip={delayRequest.skipAnnouncement}
          initialAnnounceAt={delayRequest.announceAt}
          onClose={() => setDelayPopupOpen(false)}
          onSave={(next) => {
            setDelayRequest(next);
            setDelayPopupOpen(false);
          }}
        />

        {/* Song Selector Popup */}
        {showSongSelector && (
          <SongSelectorPopup
            onClose={() => setShowSongSelector(false)}
            onSelect={async (songData) => {
              const finalSongData = {...songData};
              setSelectedSong(finalSongData);
              setForm(prev => ({
                ...prev,
                song: finalSongData.songName || prev.song,
                songId: finalSongData.songId || null,
                isNewSongRequest: finalSongData.isNewRequest || false
              }));
              
              // If a valid song is selected (not a new request), fetch artists and auto-assign them
              if (finalSongData.songId && !finalSongData.isNewRequest) {
                try {
                  const response = await api.get(routes.database.songs.byId(finalSongData.songId));
                  const songDetails = response.data;
                  
                  if (songDetails?.credits && songDetails.credits.length > 0) {
                    // Extract artists from credits and populate artists array
                    const songArtists = songDetails.credits
                      .map(credit => credit.artist)
                      .filter(Boolean)
                      .map(artist => ({
                        name: artist.name,
                        id: artist.id,
                        isNewRequest: false,
                        verificationState: artist.verificationState || null,
                        genAiStance: artist.genAiStance || 'none',
                        genAiConditions: artist.genAiConditions || '',
                      }));
                    
                    if (songArtists.length > 0) {
                      setArtists(songArtists);
                      const artistDisplayName = songArtists.map(a => a.name).join(', ');
                      setForm(prev => ({
                        ...prev,
                        artist: artistDisplayName,
                        artistId: songArtists.length === 1 ? songArtists[0].id : null
                      }));
                    }
                  }
                } catch (error) {
                  console.error('Error fetching song details for artists:', error);
                  // Don't show error to user, just continue without auto-assigning artists
                }
              } else {
                // If it's a new song request or no songId, keep existing artists but don't reset them
                // Users can have artists selected before requesting a new song
                // Only reset if artists array is empty
                if (!artists || artists.length === 0 || artists.every(a => !a.name)) {
                  setArtists([{ name: '', id: null, isNewRequest: false }]);
                  setForm(prev => ({
                    ...prev,
                    artist: '',
                    artistId: null
                  }));
                } else {
                  // Keep existing artists, just update form with artist display name
                  const artistDisplayName = artists.map(a => a.name).filter(Boolean).join(', ');
                  const hasNewArtistRequest = artists.some(a => a.isNewRequest);
                  setForm(prev => ({
                    ...prev,
                    artist: artistDisplayName,
                    artistId: artists.length === 1 && artists[0].id ? artists[0].id : null,
                    isNewArtistRequest: hasNewArtistRequest
                  }));
                }
              }
              
              setShowSongSelector(false);
            }}
            initialSong={selectedSong}
          />
        )}

        {/* Artist Selector Popup */}
        {showArtistSelector.show && (
          <ArtistSelectorPopup
            onClose={() => setShowArtistSelector({ show: false, index: 0 })}
            onSelect={(artistData) => {
              const finalArtistData = {
                ...artistData,
                verificationState: artistData.verificationState || null
              };
              
              // Update the specific artist in the array
              const updatedArtists = [...artists];
              updatedArtists[showArtistSelector.index] = {
                name: finalArtistData.artistName || '',
                id: finalArtistData.artistId || null,
                isNewRequest: finalArtistData.isNewRequest || false,
                verificationState: finalArtistData.verificationState || null,
                genAiStance: finalArtistData.genAiStance || 'none',
                genAiConditions: finalArtistData.genAiConditions || '',
              };
              setArtists(updatedArtists);
              
              // Update form with combined artist names
              const artistDisplayName = updatedArtists.map(a => a.name).filter(Boolean).join(', ');
              const hasNewArtistRequest = updatedArtists.some(a => a.isNewRequest);
              setForm(prev => ({
                ...prev,
                artist: artistDisplayName,
                artistId: updatedArtists.length === 1 && updatedArtists[0].id ? updatedArtists[0].id : null,
                isNewArtistRequest: hasNewArtistRequest
              }));
              
              setShowArtistSelector({ show: false, index: 0 });
            }}
            initialArtist={artists[showArtistSelector.index] || { name: '', id: null, isNewRequest: false }}
          />
        )}

        <form
          ref={formDomRef}
          className={`main-form form-container ${videoDetail ? 'shadow' : ''}`}
          onSubmit={handleSubmit}
        >
          <div className={`thumbnail-container ${getVideoEmbedModifierClass(form.videoLink)}`.trim()}>
            {videoDetail ? (
              <iframe
                src={videoDetail.embed}
                title="Video player"
                frameBorder="0"
                allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
                referrerPolicy={getVideoIframeReferrerPolicy(form.videoLink)}
                scrolling={getVideoIframeScrolling(form.videoLink)}
                allowFullScreen
                style={{
                  width: "100%",
                  height: "100%",
                  borderRadius: "10px",
                  objectFit: "contain",
                  objectPosition: "center"
                }}
              ></iframe>
            ) : (<>
              <div className="thumbnail-text">
                <img src={placeholder} alt="placeholder" />
              </div>
              <h2>{t('levelSubmission.thumbnailInfo')}</h2>
            </>)}
          </div>

          <div className="info">
            <h1>{t('levelSubmission.title')}</h1>

            <div className="information">
              <div 
                className="song-selector-field"
                onClick={() => setShowSongSelector(true)}
                style={{ 
                  borderColor: isFormValidDisplay.song ? "" : "red",
                  cursor: 'pointer'
                }}
              >
                <input
                  type="text"
                  autoComplete='level-song'
                  placeholder={t('levelSubmission.submInfo.song')}
                  name="song"
                  value={selectedSong?.songName || form.song}
                  readOnly
                  style={{ cursor: 'pointer' }}
                />
                {selectedSong && (
                  <span className="selector-badge">
                    {selectedSong.isNewRequest ? 'New Request' : 'Selected'}
                  </span>
                )}
              </div>
              <div className="suffix-input">
                <input 
                  type="text"
                  autoComplete='level-suffix'
                  placeholder={t('levelSubmission.submInfo.suffix')}
                  name="suffix"
                  value={form.suffix}
                  onChange={handleInputChange}
                />
                < QuestionmarkCircleIcon 
                style={{opacity: 0.7}}
                className="suffix-tooltip-icon" 
                data-tooltip-id="suffix-tooltip" 
                data-tooltip-place="bottom"
                />
                <Tooltip 
                id="suffix-tooltip" 
                style={{maxWidth: "400px", zIndex: 100}}>
                  <Trans 
                  ns={"pages"}
                  i18nKey="levelSubmission.suffixTooltip" 
                  components={{ bold: <b /> }} />
                </Tooltip>
              </div>
              <br/>
              <h3>{t('levelSubmission.submInfo.artists')}</h3>
              {Array.isArray(artists) && artists.map((artist, index) => (
                <div key={index} className="creator-row">
                  <div 
                    className="artist-selector-field"
                    onClick={() => {
                      // Only allow opening if artist selector is not disabled (when existing song is selected)
                      if (!selectedSong?.songId || selectedSong?.isNewRequest) {
                        setShowArtistSelector({ show: true, index });
                      }
                    }}
                    style={{ 
                      borderColor: isFormValidDisplay.artist ? "" : "red",
                      cursor: (selectedSong?.songId && !selectedSong?.isNewRequest) ? 'not-allowed' : 'pointer',
                      opacity: (selectedSong?.songId && !selectedSong?.isNewRequest) ? 0.6 : 1
                    }}
                  >
                    <input
                      type="text"
                      autoComplete='level-artist'
                      placeholder={t('levelSubmission.submInfo.artist')}
                      name={`artist-${index}`}
                      value={artist.name || ''}
                      readOnly
                      disabled={selectedSong?.songId && !selectedSong?.isNewRequest}
                      style={{ 
                        cursor: (selectedSong?.songId && !selectedSong?.isNewRequest) ? 'not-allowed' : 'pointer'
                      }}
                    />
                    {artist.name && (
                      <span className="selector-badge">
                        {artist.isNewRequest ? 'New Request' : selectedSong?.songId && !selectedSong?.isNewRequest ? 'Auto-assigned' : 'Selected'}
                      </span>
                    )}
                    {index === artists.length - 1 && (
                <AddCreatorButton onClick={addArtist}>
                  {t('levelSubmission.buttons.addArtist')}
                </AddCreatorButton>
              )}
                  </div>
                  <ArtistGenAiChip artist={artist} />
                  {index > 0 && (
                    <button 
                      className="creator-action-btn remove-creator-btn btn-fill-danger"
                      onClick={() => removeArtist(index)}
                      type="button"
                      disabled={selectedSong?.songId && !selectedSong?.isNewRequest}
                    >
                      🗑️
                    </button>
                  )}
                </div>
              ))}

            </div>



            <div className="youtube-input">
              <input
                type="text"
                autoComplete='level-video-link'
                placeholder={t('levelSubmission.submInfo.videoLink')}
                name="videoLink"
                value={form.videoLink}
                onChange={handleInputChange}
                style={{ borderColor: isFormValidDisplay.videoLink ? "" : "red" }}
              />
              <YoutubeVideoPicker
                onSelectUrl={(url) => handleInputChange({ target: { name: 'videoLink', value: url } })}
              >
              {videoDetail?.title || videoDetail?.channelName || videoDetail?.timestamp ? 
              (<div className="youtube-info">
                {videoDetail.title ? (
                <div className="yt-info">
                  <h4>{t('levelSubmission.videoInfo.title')}</h4>
                  <p>{videoDetail.title}</p>
                </div>
                ) : null}
                {videoDetail.channelName ? (
                <div className="yt-info">
                  <h4>{t('levelSubmission.videoInfo.channel')}</h4>
                  <p>{videoDetail.channelName}</p>
                </div>
                ) : null}
                {videoDetail.timestamp ? (
                <div className="yt-info">
                  <h4>{t('levelSubmission.videoInfo.timestamp')}</h4>
                  <p>{formatDate(videoDetail.timestamp, i18next?.language)}</p>
                </div>
                ) : null}
              </div>) : !videoDetail ? 
              (<div className="yt-info">
                <p style={{color: "#aaa"}}>
                  {videoLinkResolving
                    ? t('levelSubmission.videoInfo.resolving', { defaultValue: 'Resolving video link…' })
                    : t('levelSubmission.videoInfo.nolink')}
                </p>
              </div>) : null}
              </YoutubeVideoPicker>
            </div>

            <div className="zip-upload-section">
              <h3>{t('levelSubmission.submInfo.levelZip')}</h3>
              {!levelZipInfo ? (
                <div 
                  className={`zip-upload-container ${isDragOver ? 'drag-over' : ''}`}
                  onDragOver={handleZipDragOver}
                  onDragEnter={handleZipDragEnter}
                  onDragLeave={handleZipDragLeave}
                  onDrop={handleZipDrop}
                >
                  <input
                    type="file"
                    accept={ARCHIVE_ACCEPT_ATTR}
                    onChange={handleZipUpload}
                    id="levelZip"
                    style={{ display: 'none' }}
                  />
                  {
                  <label htmlFor="levelZip" className={`zip-upload-button btn-fill-accent ${isDragOver ? 'drag-over' : ''}`}>
                    {t('levelSubmission.buttons.uploadZip')}
                  </label>
                  }
                  <p className="zip-drop-hint">{isDragOver ? t('levelSubmission.buttons.dropHere') : t('levelSubmission.buttons.orDragDrop')}</p>
                </div>
              ) : (
                <div className="zip-info">
                  <div className="zip-details">
                    <span className="zip-name">{levelZipInfo.name}</span>
                    <span className="zip-size">{(levelZipInfo.size / 1024 / 1024).toFixed(2)} MB</span>
                  </div>
                  <button 
                    type="button" 
                    className="remove-zip-btn btn-fill-danger"
                    onClick={handleRemoveZip}
                  >
                    🗑️
                  </button>
                </div>
              )}
            </div>

            {/* Evidence Upload Section */}
            {(selectedSong?.isNewRequest || artists.some(artist => artist.isNewRequest)) && (
              <div className="evidence-upload-section">
                <h3>{t('levelSubmission.submInfo.evidence')}</h3>
                <div className="evidence-type-selector">
                  {selectedSong?.isNewRequest && (
                    <label>
                      <input
                        type="radio"
                        name="evidenceType"
                        value="song"
                        checked={evidenceType === 'song'}
                        onChange={(e) => setEvidenceType(e.target.value)}
                      />
                      {t('levelSubmission.submInfo.evidenceForSong')}
                    </label>
                  )}
                  {artists.some(artist => artist.isNewRequest) && (
                    <label>
                      <input
                        type="radio"
                        name="evidenceType"
                        value="artist"
                        checked={evidenceType === 'artist'}
                        onChange={(e) => setEvidenceType(e.target.value)}
                      />
                      {t('levelSubmission.submInfo.evidenceForArtist')}
                    </label>
                  )}
                </div>
                {evidenceFiles.length === 0 &&
                  (displaySongEvidenceLikelyRequired(selectedSong, artists) ||
                    displayArtistEvidenceLikelyRequired(artists)) && (
                  <div className="evidence-required-warning" style={{ color: 'red', marginTop: '10px' }}>
                    {t('levelSubmission.alert.evidenceRequired')}
                  </div>
                )}
                <div className="evidence-files-container">
                  <input
                    type="file"
                    accept={CDN_IMAGE_ACCEPT}
                    multiple
                    onChange={(e) => {
                      const MAX_EVIDENCE_SIZE_MB = 10;
                      const maxBytes = MAX_EVIDENCE_SIZE_MB * 1024 * 1024;
                      const files = Array.from(e.target.files || []);
                      const oversized = files.filter((f) => f.size > maxBytes);
                      if (oversized.length > 0) {
                        toast.error(t('levelSubmission.alert.evidenceFileTooLarge', { maxMb: MAX_EVIDENCE_SIZE_MB }));
                        return;
                      }
                      if (files.length + evidenceFiles.length > 10) {
                        toast.error(t('levelSubmission.alert.maxEvidenceFiles'));
                        return;
                      }
                      setEvidenceFiles(prev => [...prev, ...files].slice(0, 10));
                    }}
                    id="evidenceFiles"
                    style={{ display: 'none' }}
                  />
                  <label htmlFor="evidenceFiles" className="evidence-upload-button">
                    {t('levelSubmission.buttons.uploadEvidence')} ({evidenceFiles.length}/10)
                  </label>
                  {evidenceFiles.length > 0 && (
                    <div className="evidence-files-list">
                      {evidenceFiles.map((file, index) => (
                        <div key={index} className="evidence-file-item">
                          <span>{file.name}</span>
                          <button
                            type="button"
                            onClick={() => setEvidenceFiles(prev => prev.filter((_, i) => i !== index))}
                            className="remove-evidence-btn"
                          >
                            ×
                          </button>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            )}

            <div className="info-group">
              <div className="diff-tooltip">
                <div
                  className="diff-feeling-tooltip-trigger"
                  data-tooltip-id={isInvalidFeelingRating ? 'level-submission-diff-tooltip' : ''}
                  data-tooltip-content={t('levelSubmission.tooltip')}
                  style={{ visibility: isInvalidFeelingRating ? 'visible' : 'hidden' }}
                >
                  <span
                    style={{
                      color: 'red',
                      backgroundColor: 'rgba(255, 255, 0, 0.25)',
                      padding: '0.2rem 0.4rem',
                      borderRadius: '5px',
                      margin: '0 -0.1rem',
                    }}
                  >
                    ?
                  </span>
                </div>
                <Tooltip
                  id="level-submission-diff-tooltip"
                  place="bottom"
                  style={{ maxWidth: '220px', zIndex: 100 }}
                  effect="solid"
                />
                <input
                  type="text"
                  autoComplete='off'
                  placeholder={t('levelSubmission.submInfo.diff')}
                  name="diff"
                  value={form.diff}
                  onChange={handleInputChange}
                  style={{ 
                    borderColor: isFormValidDisplay.diff ? "" : "red",
                    backgroundColor: isInvalidFeelingRating ? "rgba(255, 255, 0, 0.25)" : ""
                  }}
                />
              </div>
              <ProfileSelector
                key={`team-${formStateKey}`}
                type="team"
                value={team}
                onChange={setTeam}
                allowNewRequest
                placeholder={t('levelSubmission.submInfo.team')}
              />
            </div>

            
            <div className="info-group" style={{marginTop: "2rem"}}>
              <input
                type="text"
                autoComplete='level-dl-link'
                placeholder={t('levelSubmission.submInfo.dlLink')}
                name="dlLink"
                value={form.dlLink}
                onChange={handleInputChange}
                data-tooltip-id="dl-link-import-tooltip"
                data-tooltip-place="bottom"
                style={{ 
                  borderColor: isFormValidDisplay.directLink ? "" : "red",
                  opacity: form.levelZip ? 0.5 : 1,
                  cursor: form.levelZip ? 'not-allowed' : 'text'
                }}
                disabled={!!form.levelZip}
              />
              <span className="dl-links-or">{t('levelSubmission.submInfo.dlLinksOr')}</span>
              <input
                type="text"
                autoComplete='level-workshop-link'
                placeholder={t('levelSubmission.submInfo.workshop')}
                name="workshopLink"
                value={form.workshopLink}
                onChange={handleInputChange}
                data-tooltip-id="dl-link-import-tooltip"
                data-tooltip-place="bottom"
                style={{ 
                  borderColor: isFormValidDisplay.directLink ? "" : "red",
                }}
              />
              <Tooltip id="dl-link-import-tooltip" style={{ maxWidth: '280px', zIndex: 100 }}>
                {t('levelSubmission.tooltips.downloadImport')}
              </Tooltip>
            </div>



            <div className="creators-section">
              <h3>{t('levelSubmission.submInfo.charters')}</h3>
              {Array.isArray(charters) && charters.map((charter, index) => (
                <div key={index} className="creator-row">
                  <ProfileSelector
                    key={`charter-${formStateKey}`}
                    type="charter"
                    value={charter || { name: '', id: null, isNewRequest: false }}
                    onChange={(value) => handleCharterChange(index, value)}
                    allowNewRequest
                    required={index === 0}
                    placeholder={t('levelSubmission.submInfo.charter')}
                  />
                  {index > 0 && (
                    <button 
                      className="creator-action-btn remove-creator-btn btn-fill-danger"
                      onClick={() => removeCharter(index)}
                      type="button"
                    >
                      🗑️
                    </button>
                  )}
                  {index === charters.length - 1 && ( 
                    <AddCreatorButton onClick={addCharter} pad={charters.length > 1}>
                      {t('levelSubmission.buttons.addCharter')}
                    </AddCreatorButton>
                  )}
                </div>
              ))}
            </div>

            <div className="creators-section">
              <h3>{t('levelSubmission.submInfo.vfxers')}</h3>
              {Array.isArray(vfxers) && vfxers.map((vfxer, index) => (
                <div key={index} className="creator-row">
                  <ProfileSelector
                    key={`vfxer-${formStateKey}`}
                    type="vfx"
                    value={vfxer || { name: '', id: null, isNewRequest: false }}
                    onChange={(value) => handleVfxerChange(index, value)}
                    allowNewRequest
                    required={false}
                    placeholder={t('levelSubmission.submInfo.vfxer')}
                  />
                  {index > 0 && (
                    <button 
                      className="creator-action-btn remove-creator-btn btn-fill-danger"
                      onClick={() => removeVfxer(index)}
                      type="button"
                    >
                      🗑️
                    </button>
                  )}
                  
              {index === vfxers.length - 1 && (
                <AddCreatorButton onClick={addVfxer} pad={vfxers.length > 1}>
                  {t('levelSubmission.buttons.addVfxer')}
                </AddCreatorButton>
              )}
                </div>
              ))}
            </div>

            <div className="creators-section">
              <h3>{t('levelSubmission.submInfo.specialThanks')}</h3>
              {Array.isArray(specialThanks) && specialThanks.map((credit, index) => (
                <div key={index} className="creator-row">
                  <ProfileSelector
                    key={`specialThanks-${formStateKey}`}
                    type="charter"
                    value={credit || { name: '', id: null, isNewRequest: false }}
                    onChange={(value) => handleSpecialThanksChange(index, value)}
                    allowNewRequest
                    required={false}
                    placeholder={t('levelSubmission.submInfo.specialThanks')}
                  />
                  {index > 0 && (
                    <button 
                      className="creator-action-btn remove-creator-btn btn-fill-danger"
                      onClick={() => removeSpecialThanks(index)}
                      type="button"
                    >
                      🗑️
                    </button>
                  )}
                  {index === specialThanks.length - 1 && (
                    <AddCreatorButton onClick={addSpecialThanks} pad={specialThanks.length > 1}>
                      {t('levelSubmission.buttons.addSpecialThanks')}
                    </AddCreatorButton>
                  )}
                </div>
              ))}
            </div>

            <SubmissionTagRequest
              tagIds={form.tagIds}
              onChange={(nextIds) => {
                setForm((prev) => ({ ...prev, tagIds: nextIds }));
              }}
            />

            <div className="notes-section">
              <h3>{t('levelSubmission.submInfo.notes')}</h3>
              <LevelMentionField
                className="notes-textarea"
                name="notes"
                value={form.notes}
                onChange={handleInputChange}
                placeholder={t('levelSubmission.placeholders.notes')}
                rows={4}
                autoComplete="off"
              />
            </div>

                          {/* Display pending profiles warning */}
            {pendingProfiles.length > 0 && (
              <div className="pending-profiles-warning">
                <h3>{t('levelSubmission.warnings.pendingProfiles')}</h3>
                
                {/* Group profiles by type */}
                {['charter', 'vfxer', 'specialThanks', 'team'].map(type => {
                  const profiles = pendingProfiles.filter(p => p.type === type);
                  
                  if (profiles.length === 0) return null;

                  const headingKey = type === 'specialThanks' ? 'specialThanks' : `${type}s`;
                  
                  return (
                    <div key={type} className="profile-group">
                      <h4>{t(`levelSubmission.roles.${headingKey}`)}</h4>
                      {profiles.map((profile, index) => (
                        <div key={index} className="profile-item">
                          <span>{profile.name}</span>
                          <span className="new-profile-badge">
                            {t('levelSubmission.badges.newProfile')}
                          </span>
                        </div>
                      ))}
                    </div>
                  );
                })}
              </div>
            )}

            {submission && uploadProgress.phase !== 'idle' && (
              <p className="level-submission-page__zip-job-status" aria-live="polite">
                {uploadProgress.phase === 'validating' && 'Validating…'}
                {uploadProgress.phase === 'uploading' && `Uploading zip… ${uploadProgress.percent}%`}
                {uploadProgress.phase === 'assembling' && 'Assembling upload…'}
                {uploadProgress.phase === 'importing' && (
                  cdnJob
                    ? `${cdnJob.message || 'Downloading archive'}${
                        typeof cdnJob.percent === 'number' ? ` · ${cdnJob.percent}%` : ''
                      }`
                    : 'Downloading archive…'
                )}
                {uploadProgress.phase === 'submitting' && (
                  cdnJob
                    ? `${cdnJob.message || cdnJob.phase || 'Processing on CDN'}${
                        typeof cdnJob.percent === 'number' ? ` · ${cdnJob.percent}%` : ''
                      }`
                    : cdnJobId
                      ? 'Processing on CDN… 0%'
                      : 'Finalising submission…'
                )}
                {!['validating', 'uploading', 'assembling', 'importing', 'submitting'].includes(uploadProgress.phase) && 'Working…'}
              </p>
            )}

            {restrictingGenAiArtists.length > 0 && (
              <div className="level-submission-page__genai-ack">
                <label className="level-submission-page__genai-ack-label">
                  <input
                    type="checkbox"
                    checked={genAiAcknowledged}
                    onChange={(event) => setGenAiAcknowledged(event.target.checked)}
                  />
                  <span>
                    {t('levelSubmission.warnings.genAiAcknowledge', {
                      defaultValue: 'I followed the genAI requirements of',
                    })}
                    {' '}
                    {restrictingGenAiArtists.map((artist, index) => (
                      <span key={artist.id}>
                        {index > 0 && ', '}
                        <Link
                          to={`/artists/${artist.id}`}
                          target="_blank"
                          rel="noopener noreferrer"
                          onClick={(event) => event.stopPropagation()}
                        >
                          {artist.name}
                        </Link>
                      </span>
                    ))}
                  </span>
                </label>
              </div>
            )}

            <div
              className="level-submission-page__submit-wrap"
              onClick={() => {
                if (restrictingGenAiArtists.length > 0 && !genAiAcknowledged && !submission) {
                  toast.error(t('levelSubmission.warnings.genAiRequired', {
                    defaultValue: 'Confirm you followed the genAI requirements of the credited artists',
                  }));
                }
              }}
            >
              <SubmitDelaySplit
                submitLabel={
                  <>
                    {t('levelSubmission.buttons.submit')}
                    {submission && t('levelSubmission.buttons.submitWait')}
                  </>
                }
                submitting={submission}
                disabled={restrictingGenAiArtists.length > 0 && !genAiAcknowledged}
                delayActive={isAnnouncementDelayActive(delayRequest)}
                onDelayClick={(event) => {
                  event.stopPropagation();
                  setDelayPopupOpen(true);
                }}
                delayTitle={
                  isAnnouncementDelayActive(delayRequest)
                    ? t('levelSubmission.announcementDelay.buttonActive')
                    : t('levelSubmission.announcementDelay.button')
                }
              />
            </div>
          </div>
        </form>      
      </div>
    </div>
  );
};

export default LevelSubmissionPage;
