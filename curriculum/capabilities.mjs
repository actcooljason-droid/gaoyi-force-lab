import {hasExtendedExperiment} from './extended/index.mjs';
import {hasBookPractice} from './practice-library.mjs';
export function applyCapabilities(catalog) {
  for(const book of catalog) for(const chapter of book.chapters) {
    for(const section of chapter.sections) {
      const built=section.mode==='force'||section.mode==='studio';
      section.capabilities.practice ||= hasBookPractice(section.id);
      section.capabilities.review ||= hasBookPractice(chapter.id);
      for(const point of section.points)point.studio=built||hasExtendedExperiment(point.id);
      section.capabilities.studio=section.points.every(p=>p.studio);
      if(section.capabilities.studio&&section.mode==='reading')section.mode='studio';
    }
    chapter.capabilities={review:chapter.sections.every(s=>s.capabilities.review)};
  }
  return catalog;
}
