import test from 'node:test';
import assert from 'node:assert/strict';
import { normalize, scoreClip, summarize } from './wer.mjs';

const same = (lang, pairs) => {
  for (const [input, expected] of pairs) assert.equal(normalize(input, lang), expected, input);
};

test('lowercases, strips punctuation and keeps Vietnamese diacritics', () => {
  same('vi', [
    ['Xin chào, tôi tên là Đặng Thị Ước!', 'xin chào tôi tên là đặng thị ước'],
    ['“Kỹ năng” – giao tiếp…', 'kỹ năng giao tiếp'],
    ['  nhiều   khoảng\ntrắng ', 'nhiều khoảng trắng'],
  ]);
});

test('decomposed and composed Unicode are the same text', () => {
  const text = 'Tiếng Việt được chuẩn hoá';
  assert.notEqual(text.normalize('NFD'), text.normalize('NFC'));
  assert.equal(normalize(text.normalize('NFD'), 'vi'), normalize(text.normalize('NFC'), 'vi'));
});

test('a different diacritic is an error, a different tone placement is not', () => {
  assert.equal(scoreClip('bán hàng', 'bàn hàng', 'vi').wordErrors, 1);
  assert.equal(scoreClip('hoà khoẻ thuỷ tuỳ', 'hòa khỏe thủy tùy', 'vi').wordErrors, 0);
  same('vi', [['quý toàn hoàn quỳ', 'quý toàn hoàn quỳ']]);
});

test('digits become Vietnamese words', () => {
  same('vi', [
    ['5', 'năm'], ['10', 'mười'], ['15', 'mười lăm'], ['21', 'hai mươi mốt'], ['24', 'hai mươi bốn'],
    ['55', 'năm mươi lăm'], ['105', 'một trăm linh năm'], ['110', 'một trăm mười'], ['300', 'ba trăm'],
    ['1005', 'một nghìn không trăm linh năm'],
    ['2024', 'hai nghìn không trăm hai mươi bốn'],
    ['1.000', 'một nghìn'], ['1.500.000', 'một triệu năm trăm nghìn'],
    ['0', 'không'], ['0912', 'không chín một hai'],
    ['1,5 triệu', 'một phẩy năm triệu'], ['Python 3.11', 'python ba chấm một một'],
    ['tăng 20%.', 'tăng hai mươi phần trăm'],
    ['năm 2024, 30 người', 'năm hai nghìn không trăm hai mươi bốn ba mươi người'],
    ['h264', 'h264'],
  ]);
});

test('digits become English words', () => {
  same('en', [
    ['21', 'twenty one'], ['105', 'one hundred five'], ['one hundred and five', 'one hundred five'],
    ['1,000', 'one thousand'], ['2,500,000', 'two million five hundred thousand'],
    ['3.5%', 'three point five percent'], ['13 people', 'thirteen people'], ["Don't re-run", 'dont re run'],
  ]);
});

test('spoken variants and hesitation sounds', () => {
  same('vi', [
    ['hai ngàn', 'hai nghìn'], ['một trăm lẻ năm', 'một trăm linh năm'], ['ba mươi tư', 'ba mươi bốn'],
    ['đầu tư lẻ', 'đầu tư lẻ'], ['ờ, em nghĩ ừm là được à', 'em nghĩ là được à'],
  ]);
});

test('mixed-language lines use Vietnamese number rules and keep English words', () => {
  same('mixed', [
    ['Em deploy API lên AWS, latency giảm 30%.', 'em deploy api lên aws latency giảm ba mươi phần trăm'],
  ]);
  const s = scoreClip('em dùng docker để deploy backend', 'em dùng đốc cơ để deploy backend', 'mixed');
  assert.equal(s.wordErrors, 2); // one substitution, one insertion
  assert.equal(s.refWords, 6);
});

test('word and character error counts', () => {
  const s = scoreClip('tôi đi học', 'tôi học', 'vi');
  assert.deepEqual([s.wordErrors, s.refWords], [1, 3]);
  assert.deepEqual([s.charErrors, s.refChars], [3, 10]);
  assert.equal(s.wer, 1 / 3);
  assert.equal(s.cer, 0.3);
});

test('empty transcript is 100 percent, extra words can exceed it, empty reference is rejected', () => {
  assert.equal(scoreClip('một hai', '', 'vi').wer, 1);
  assert.equal(scoreClip('một', 'một hai ba bốn', 'vi').wer, 3);
  assert.throws(() => scoreClip(' ... ', 'a', 'vi'), /reference/);
});

test('summary pools errors instead of averaging clips', () => {
  const clips = [
    { lang: 'vi', reference: 'một', transcript: 'hai', durationMs: 1000, processingMs: 100, endToFinalMs: 900 },
    { lang: 'vi', reference: 'một hai ba bốn năm sáu bảy tám chín', transcript: 'một hai ba bốn năm sáu bảy tám chín',
      durationMs: 3000, processingMs: 300, endToFinalMs: 1600 },
    { lang: 'en', reference: 'hello', transcript: null, durationMs: 1000, processingMs: null, endToFinalMs: null },
  ].map((c) => ({ ...c, ...scoreClip(c.reference, c.transcript ?? '', c.lang) }));
  const s = summarize(clips);
  assert.equal(s.vi.wer, 0.1);
  assert.equal(s.vi.rtf, 0.1);
  assert.equal(s.vi.clips, 2);
  assert.equal(s.vi.within1500ms, 1);
  assert.equal(s.en.wer, 1);
  assert.equal(s.en.rtf, null);
  assert.equal(s.mixed, undefined);
});
