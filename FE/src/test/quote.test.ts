import { describe, expect, it } from 'vitest';

import { locateQuote } from '../lib/quote';

const found = (quote: string, transcript: string) => {
  const range = locateQuote(quote, transcript);
  return range && transcript.slice(...range);
};

describe('locateQuote', () => {
  it('finds a quote and keeps the transcript offsets', () => {
    expect(locateQuote('“bị trễ ba ngày”', 'Nhóm em bị trễ ba ngày so với kế hoạch.')).toEqual([8, 22]);
  });

  it('ignores case, punctuation and whitespace', () => {
    expect(found('kết quả, là nhóm nộp đúng hạn', 'Kết  quả là: nhóm nộp ĐÚNG HẠN!')).toBe('Kết  quả là: nhóm nộp ĐÚNG HẠN');
  });

  it('matches composed and decomposed Vietnamese without shifting offsets', () => {
    const decomposed = 'Rồi em sửa lỗi thanh toán xong.'.normalize('NFD');
    expect(found('sửa lỗi thanh toán', decomposed)?.normalize('NFC')).toBe('sửa lỗi thanh toán');
  });

  it('treats a different diacritic as a different word', () => {
    expect(locateQuote('em bán hàng', 'Em bàn hàng với nhóm.')).toBeNull();
  });

  it('skips hesitation sounds but not meaningful fillers', () => {
    expect(found('em đã làm hai dự án', 'Ờ, em đã làm, ừm, hai dự án.')).toBe('em đã làm, ừm, hai dự án');
    expect(locateQuote('em là trưởng nhóm', 'em trưởng nhóm')).toBeNull();
  });

  it('matches whole words, numbers and symbols only', () => {
    expect(locateQuote('tăng 500', 'Doanh thu tăng 500.000 đồng')).toBeNull();
    expect(locateQuote('dùng C', 'Em dùng C++ hằng ngày')).toBeNull();
    expect(found('tăng 12,5%', 'Doanh thu tăng 12,5%.')).toBe('tăng 12,5%');
  });

  it('returns null when the words are missing, split up, or the quote is empty', () => {
    const transcript = 'Em phân tích yêu cầu rồi chia việc.';
    expect(locateQuote('em viết kiểm thử', transcript)).toBeNull();
    expect(locateQuote('em chia việc', transcript)).toBeNull();
    expect(locateQuote('“”', transcript)).toBeNull();
    expect(locateQuote('em', '')).toBeNull();
  });
});
