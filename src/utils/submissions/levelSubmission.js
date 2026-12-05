// tuf-search: #levelSubmission #submissions
import api from '@/utils/api';
import { routes } from '@/api/routes';
import ChunkedUploadClient from '@/utils/upload/ChunkedUploadClient';
import { throwFromError } from '@/utils/submissions/formErrors';

/** Same ceiling as server `LEVEL_SUBMISSION_ZIP_MAX_BYTES`. */
export const LEVEL_SUBMISSION_ZIP_MAX_BYTES = 1024 * 1024 * 1024;

/**
 * Level submission client: orchestrates the three-step flow introduced by the
 * form monolith split:
 *
 *   1. POST /v2/form/level/validate — pure validation, zero side effects.
 *   2. If a zip was attached, run the chunked upload against /v2/upload with
 *      kind `level-zip`. Submissions pass meta `{ forSubmission: true }`.
 *      Download change requests pass meta `{ forLevelRequest: true }`.
 *      If the user submitted a download or Workshop link instead, skip this
 *      step; `/submit` imports the archive from that URL as the zip step.
 *   3. POST /v2/form/level/submit — multipart: { meta: JSON, evidence[]: File }.
 *
 * Each step is its own method so callers can render per-step UI (validation
 * errors, upload progress, final submit spinner) without caring about the
 * orchestration.
 */

/**
 * @param {object} payload normalised form fields (see LevelSubmissionPage)
 * @param {object} [opts]
 * @param {AbortSignal} [opts.signal]
 * @returns {Promise<{ ok: true, sanitized: object, evidence: object, upload: { kind: string } }>}
 */
export async function validateLevel(payload, { signal } = {}) {
  try {
    const res = await api.post(routes.form.level.validate(), payload, { signal });
    return res.data;
  } catch (err) {
    throwFromError(err, 'Validation failed');
  }
}

/**
 * Upload a level-zip file via the chunked upload system. Returns the final
 * assembled server-side session (including `id`) so the caller can pass it to
 * `submitLevel` as `uploadSessionId`.
 *
 * @param {File} file
 * @param {object} [opts]
 * @param {(p: { phase: string, percent: number }) => void} [opts.onProgress]
 * @param {Record<string, unknown>} [opts.meta] Session purpose. Defaults to `{ forSubmission: true }`.
 * @param {AbortSignal} [opts.signal]
 */
export async function uploadLevelZip(file, { onProgress, signal, meta } = {}) {
  const client = new ChunkedUploadClient({ kind: 'level-zip' });
  const { session } = await client.upload(file, {
    meta: meta ?? { forSubmission: true },
    onProgress,
    signal,
  });
  return session;
}

/**
 * Finalise the submission. `payload` is the sanitised form; `uploadSessionId`
 * is the id of the assembled upload session, or null when the server should
 * import the zip from `directDL` / `wsLink`. `evidenceFiles` is an array of
 * up to 10 File objects.
 */
export async function submitLevel({
  payload,
  uploadSessionId = null,
  uploadJobId = null,
  evidenceFiles = [],
  signal,
  onUploadProgress,
} = {}) {
  const formData = new FormData();
  formData.append(
    'meta',
    JSON.stringify({
      ...payload,
      uploadSessionId,
      uploadJobId,
    }),
  );
  for (const file of evidenceFiles) {
    formData.append('evidence', file);
  }

  try {
    const res = await api.post(routes.form.level.submit(), formData, {
      signal,
      onUploadProgress:
        typeof onUploadProgress === 'function'
          ? (evt) => {
              const { loaded, total } = evt;
              const percent = total ? Math.round((loaded / total) * 100) : 0;
              onUploadProgress(percent);
            }
          : undefined,
    });
    return res.data;
  } catch (err) {
    throwFromError(err, 'Submission failed');
  }
}

export async function selectLevelChart({ submissionId, selectedLevel, signal } = {}) {
  try {
    const res = await api.post(
      routes.form.level.selectLevel(),
      { submissionId, selectedLevel },
      { signal },
    );
    return res.data;
  } catch (err) {
    throwFromError(err, 'Level selection failed');
  }
}
