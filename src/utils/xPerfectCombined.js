// tuf-search: #xPerfectCombined #isXPerfectCombined

export function isCombinedXPerfect(source) {
  if (!source) return false;
  return !!(source.isXPerfectCombined || source.flags?.isXPerfectCombined);
}

/** Add a typed Perfect+ into Perfect−. Empty inputs stay empty. */
export function foldPerfectBand(minus, plus) {
  const minusText = String(minus ?? '').trim();
  const plusText = String(plus ?? '').trim();
  if (minusText === '' && plusText === '') return '';
  const minusN = /^\d+$/.test(minusText) ? parseInt(minusText, 10) : 0;
  const plusN = /^\d+$/.test(plusText) ? parseInt(plusText, 10) : 0;
  return String(minusN + plusN);
}

export function combinedPerfectCount(judgements) {
  return (Number(judgements?.perfectMinus) || 0) + (Number(judgements?.perfectPlus) || 0);
}
