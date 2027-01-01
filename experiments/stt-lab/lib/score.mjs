// Scores (or rescores) result files in place: node lib/score.mjs results/a.json [more.json]
import { readFile, writeFile } from 'node:fs/promises';
import { scoreRun } from './wer.mjs';

for (const file of process.argv.slice(2)) {
  const results = JSON.parse(await readFile(file, 'utf8'));
  results.runs.forEach(scoreRun);
  await writeFile(file, `${JSON.stringify(results, null, 2)}\n`);
  for (const { candidate, variant, error, summary } of results.runs) {
    const groups = Object.entries(summary).map(([lang, s]) => `${lang} WER ${(s.wer * 100).toFixed(1)}% RTF ${s.rtf?.toFixed(3) ?? '-'}`);
    console.log(`${file}\t${candidate}${variant ? ` (${variant})` : ''}\t${error ?? groups.join('\t')}`);
  }
}
