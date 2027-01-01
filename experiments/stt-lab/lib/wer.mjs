// WER/CER exactly as defined in THRESHOLDS.md, sections 3 and 4. Used by the page and by score.mjs.

const VI_DIGITS = ['không', 'một', 'hai', 'ba', 'bốn', 'năm', 'sáu', 'bảy', 'tám', 'chín'];
const EN_ONES = ['zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven',
  'twelve', 'thirteen', 'fourteen', 'fifteen', 'sixteen', 'seventeen', 'eighteen', 'nineteen'];
const EN_TENS = ['', '', 'twenty', 'thirty', 'forty', 'fifty', 'sixty', 'seventy', 'eighty', 'ninety'];
const SCALES = { vi: ['', 'nghìn', 'triệu'], en: ['', 'thousand', 'million'] };
const MAX_CARDINAL = 999_999_999;

function threeDigitsVi(n, hasHigherGroup) {
  const hundreds = Math.floor(n / 100);
  const tens = Math.floor(n / 10) % 10;
  const ones = n % 10;
  const words = [];
  if (hundreds || hasHigherGroup) words.push(VI_DIGITS[hundreds], 'trăm');
  if (tens > 1) words.push(VI_DIGITS[tens], 'mươi');
  else if (tens === 1) words.push('mười');
  else if (ones && words.length) words.push('linh');
  if (ones === 1 && tens > 1) words.push('mốt');
  else if (ones === 5 && tens) words.push('lăm');
  else if (ones) words.push(VI_DIGITS[ones]);
  return words;
}

function threeDigitsEn(n) {
  const words = n >= 100 ? [EN_ONES[Math.floor(n / 100)], 'hundred'] : [];
  const rest = n % 100;
  if (rest >= 20) words.push(EN_TENS[Math.floor(rest / 10)]);
  const ones = rest >= 20 ? rest % 10 : rest;
  if (ones) words.push(EN_ONES[ones]);
  return words;
}

const digitByDigit = (digits, lang) => [...digits].map((d) => (lang === 'en' ? EN_ONES : VI_DIGITS)[d]).join(' ');

function cardinal(digits, lang) {
  const n = Number(digits);
  if (n > MAX_CARDINAL || (digits.length > 1 && digits[0] === '0')) return digitByDigit(digits, lang);
  if (n === 0) return digitByDigit('0', lang);
  const words = [];
  for (let scale = 2; scale >= 0; scale--) {
    const group = Math.floor(n / 1000 ** scale) % 1000;
    if (!group) continue;
    words.push(...(lang === 'en' ? threeDigitsEn(group) : threeDigitsVi(group, words.length > 0)));
    if (scale) words.push(SCALES[lang][scale]);
  }
  return words.join(' ');
}

function numberToWords(text, lang) {
  const thousands = lang === 'en' ? /^[1-9]\d{0,2}(,\d{3})+(?=\.|$)/ : /^[1-9]\d{0,2}(\.\d{3})+(?=,|$)/;
  const plain = text.replace(thousands, (m) => m.replace(/[.,]/g, ''));
  const decimal = plain.match(/^(\d+)([.,])(\d+)$/);
  if (decimal) {
    const separator = lang === 'en' ? 'point' : decimal[2] === ',' ? 'phẩy' : 'chấm';
    return `${cardinal(decimal[1], lang)} ${separator} ${digitByDigit(decimal[3], lang)}`;
  }
  return plain.split(/[.,]/).map((part) => cardinal(part, lang)).join(' ');
}

const OLD_TONE = { à: 'òa', á: 'óa', ả: 'ỏa', ã: 'õa', ạ: 'ọa', è: 'òe', é: 'óe', ẻ: 'ỏe', ẽ: 'õe', ẹ: 'ọe',
  ỳ: 'ùy', ý: 'úy', ỷ: 'ủy', ỹ: 'ũy', ỵ: 'ụy' };
const HESITATIONS = new Set(['ờ', 'ờm', 'ừm', 'uh', 'uhm', 'um', 'hmm']);

export function normalize(text, lang) {
  const numberLang = lang === 'en' ? 'en' : 'vi';
  return text
    .normalize('NFC')
    .toLowerCase()
    .replace(/(?<![\p{L}\p{N}])(\d+(?:[.,]\d+)*)(?![.,]?[\p{L}\p{N}])\s?(%?)/gu, (_, number, percent) =>
      ` ${numberToWords(number, numberLang)} ${percent && (numberLang === 'en' ? 'percent' : 'phần trăm')} `)
    .replace(/['’]/g, '')
    .replace(/[\p{P}\p{S}]/gu, ' ')
    .replace(/(?:o([àáảãạèéẻẽẹ])|(?<!q)u([ỳýỷỹỵ]))(?!\p{L})/gu, (_, afterO, afterU) => OLD_TONE[afterO ?? afterU])
    .split(/\s+/)
    .filter((word) => word && !HESITATIONS.has(word))
    .join(' ')
    .replace(/(?<!\p{L})ngàn(?!\p{L})/gu, 'nghìn')
    .replace(/(?<!\p{L})trăm lẻ(?!\p{L})/gu, 'trăm linh')
    .replace(/(?<!\p{L})mươi tư(?!\p{L})/gu, 'mươi bốn')
    .replace(/\bhundred and\b/g, 'hundred');
}

function editDistance(a, b) {
  let row = Array.from({ length: b.length + 1 }, (_, j) => j);
  for (let i = 1; i <= a.length; i++) {
    const next = [i];
    for (let j = 1; j <= b.length; j++) {
      next[j] = Math.min(row[j] + 1, next[j - 1] + 1, row[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    }
    row = next;
  }
  return row[b.length];
}

export function scoreClip(reference, transcript, lang) {
  const ref = normalize(reference, lang);
  const hyp = normalize(transcript, lang);
  if (!ref) throw new Error('The reference is empty after normalisation.');
  const refWords = ref.split(' ');
  const wordErrors = editDistance(refWords, hyp ? hyp.split(' ') : []);
  const charErrors = editDistance([...ref], [...hyp]);
  const refChars = [...ref].length;
  return { wordErrors, refWords: refWords.length, wer: wordErrors / refWords.length, charErrors, refChars, cer: charErrors / refChars };
}

const sum = (items, key) => items.reduce((total, item) => total + item[key], 0);

/** Pooled scores per language group. Clips must already carry the fields of scoreClip. */
export function summarize(clips) {
  const groups = {};
  for (const clip of clips) (groups[clip.lang] ??= []).push(clip);
  return Object.fromEntries(Object.entries(groups).map(([lang, group]) => {
    const timed = group.filter((c) => c.processingMs != null);
    const latencies = group.map((c) => c.endToFinalMs).filter((ms) => ms != null).sort((a, b) => a - b);
    return [lang, {
      clips: group.length,
      wer: sum(group, 'wordErrors') / sum(group, 'refWords'),
      cer: sum(group, 'charErrors') / sum(group, 'refChars'),
      refWords: sum(group, 'refWords'),
      rtf: timed.length ? sum(timed, 'processingMs') / sum(timed, 'durationMs') : null,
      endToFinalMsMax: latencies.at(-1) ?? null,
      endToFinalMsMedian: latencies[Math.floor((latencies.length - 1) / 2)] ?? null,
      within1500ms: latencies.filter((ms) => ms <= 1500).length,
    }];
  }));
}

/** Adds scores to every clip of a run and a summary per language. A clip without a transcript scores as empty. */
export function scoreRun(run) {
  for (const clip of run.clips) Object.assign(clip, scoreClip(clip.reference, clip.transcript ?? '', clip.lang));
  run.summary = summarize(run.clips);
}
