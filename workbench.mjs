import { groups } from './course.mjs';
import {hasExtendedExperiment} from './curriculum/extended/index.mjs';
import {requiredNames} from './curriculum/required-names.mjs';
import {electiveNames} from './curriculum/elective-names.mjs';

export const resources = [];

// The statement remains in the course. Navigation uses the name students see in the textbook.
const pointNames = {
  ...requiredNames, ...electiveNames,
  "B1-1-1":["质点","参考系"],
  "B1-1-2":["位移与路程","时间间隔与位置变化","位置—时间图像"],
  "B1-1-3":["平均速度与平均速率","瞬时速度"],"B1-1-4":["加速度"],
  "B1-2-1":["用纸带测速度","速度图像的拟合"],
  "B1-2-2":["速度与时间的关系","制动过程的适用区间"],
  "B1-2-3":["速度图像与位移","速度与位移的关系","追及与相遇"],
  "B1-2-4":["自由落体的条件","自由落体的实验检验"],
  "B1-4-1":["牛顿第一定律","惯性与质量"],
  "B1-4-2":["加速度实验的控制变量","绳拉力与槽码重力","阻力补偿与图像检验"],
  "B1-4-3":["牛顿第二定律"],
  "B1-4-4":["物理量与单位","量纲检验"],
  "B1-4-5":["运动与力的综合分析","整体法与隔离法"],
  "B1-4-6":["超重与失重","完全失重与脱离接触"]
};

// Families span volumes. Chapters remain available on the separate textbook path.
const families = {
  'B1-1':['力学','运动的描述与规律'], 'B1-2':['力学','运动的描述与规律'],
  'B1-3':['力学','相互作用与运动定律'], 'B1-4':['力学','相互作用与运动定律'],
  'B2-5':['力学','运动的描述与规律'], 'B2-6':['力学','相互作用与运动定律'],
  'B2-7':['力学','引力与天体运动'], 'B2-8':['力学','能量与动量'],
  'B3-9':['电磁学','电场与电势'], 'B3-10':['电磁学','电场与电势'],
  'B3-11':['电磁学','电路与电能'], 'B3-12':['电磁学','电路与电能'],
  'B3-13':['电磁学','磁场与电磁感应'], 'S1-1':['力学','能量与动量'],
  'S1-2':['振动与波','机械振动'], 'S1-3':['振动与波','机械波'],
  'S1-4':['光学','光的传播与波动性'],
  'S2-1':['电磁学','磁场与电磁感应'], 'S2-2':['电磁学','磁场与电磁感应'],
  'S2-3':['电磁学','电路与电能'], 'S2-4':['电磁学','电磁振荡与电磁波'],
  'S2-5':['电磁学','测量与控制'],
  'S3-1':['热学','物质的微观结构'], 'S3-2':['热学','物态与状态变化'],
  'S3-3':['热学','热力学定律'], 'S3-4':['近代物理','量子与原子'],
  'S3-5':['近代物理','原子核与粒子'],
  'B2-7-5':['近代物理','相对论与时空'], 'B3-13-4':['电磁学','电磁振荡与电磁波'],
  'B3-13-5':['近代物理','量子与原子']
};

export function buildDirectory(catalog, forceLessons) {
  const points = new Map(), chapters = new Map(), sections = new Map();
  const domains = new Map();
  const books = catalog.map(sourceBook => {
    const book = { ...sourceBook, chapters: [] };
    for (const sourceChapter of sourceBook.chapters) {
      const chapter = { ...sourceChapter, book, sections: [] };
      chapters.set(chapter.id, chapter);
      book.chapters.push(chapter);
      for (const sourceSection of sourceChapter.sections) {
        const section = { ...sourceSection, chapter, points: [] };
        sections.set(section.id, section);
        chapter.sections.push(section);
        const force = chapter.id === 'B1-3';
        const units = force ? forceLessons.filter(l => l.s + 1 === section.number) : sourceSection.points || [];
        for (const unit of units) {
          const [domain,family] = families[section.id] || families[chapter.id] || ['其他专题',chapter.title];
          const branch = force ? groups[unit.g] : section.title;
          const shortName = pointNames[section.id]?.[Number(unit.id.split("-K")[1])-1];
          const point = {id:unit.id, title:shortName || unit.title, statement:unit.title, studio:force || (book.id==="B1" && section.mode==="studio") || hasExtendedExperiment(unit.id), book, chapter, section, domain, family, branch, force};
          points.set(point.id, point);
          section.points.push(point);
          if (!domains.has(domain)) domains.set(domain, new Map());
          const domainBranches = domains.get(domain);
          if (!domainBranches.has(family)) domainBranches.set(family, new Map());
          const strands = domainBranches.get(family);
          if (!strands.has(branch)) strands.set(branch, []);
          strands.get(branch).push(point);
        }
      }
    }
    return book;
  });
  return {books, chapters, sections, points, domains};
}

export function curriculumRoute(hash, directory) {
  const parts = hash.split('/');
  if (parts.length !== 2) return null;
  const [mode, id] = parts;
  if (mode === 'unit' || mode === 'text') {
    const point = directory.points.get(id);
    if (!point || point.force) return null;
    return {point, view:mode === 'unit' ? 'lesson' : 'book'};
  }
  const section = mode === 'practice' ? directory.sections.get(id)
    : mode === 'review' ? directory.chapters.get(id)?.sections[0] : null;
  const point = section?.points[0];
  return point && !point.force ? {point,view:mode} : null;
}

export function selectResources(entries, point) {
  const chosen = {point:[],chapter:[]};
  const seen = new Set();
  const usable = entries.filter(item => {
    try { return item.title && new URL(item.url).protocol === 'https:'; }
    catch { return false; }
  });
  for (const scope of ['point','chapter']) {
    for (const entry of usable) {
      const matches = scope === 'point' ? entry.pointIds?.includes(point.id) : entry.chapterIds?.includes(point.chapter.id);
      if (matches && !seen.has(entry.url)) {
        chosen[scope].push(entry);
        seen.add(entry.url);
      }
    }
  }
  return chosen;
}

export function resourcePanel(point, entries = resources, chapterOnly = false) {
  const chosen = selectResources(entries, chapterOnly ? {id:null,chapter:point.chapter} : point);
  if (!chosen.point.length && !chosen.chapter.length) return null;
  const panel = document.createElement('details');
  panel.className = 'supplements';
  const summary = document.createElement('summary');
  summary.textContent = chapterOnly ? '本章补充资源' : '补充资源';
  panel.append(summary);
  for (const [scope,list] of Object.entries(chosen)) {
    for (const item of list) {
      const link = document.createElement('a');
      link.href = item.url;
      link.target = '_blank';
      link.rel = 'noopener noreferrer';
      link.className = 'resource-link';
      const title = document.createElement('span');
      title.textContent = item.title + ' ↗';
      const note = document.createElement('small');
      note.textContent = [scope === 'chapter' ? '本章' : '本知识点', item.platform, item.cue].filter(Boolean).join(' · ');
      link.append(title,note);
      panel.append(link);
    }
  }
  return panel;
}
