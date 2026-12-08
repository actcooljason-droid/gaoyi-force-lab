import * as secondBook from './b2-practice/index.mjs';
import * as thirdBook from './b3-practice/index.mjs';

const libraries = {
  B2: { source: secondBook, figures: 'b2-practice/figures' },
  B3: { source: thirdBook, figures: 'b3-practice/figures' }
};

export function hasBookPractice(id) {
  const entry = libraries[id.split('-')[0]];
  return entry?.source.hasPractice(id) ?? false;
}

export async function getBookPractice(id) {
  if (!hasBookPractice(id)) return null;
  const entry = libraries[id.split('-')[0]];
  return { ...await entry.source.loadPractice(id), figureDirectory: entry.figures };
}
