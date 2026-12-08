import {catalog} from './catalog.mjs';
import {loadExtendedExperiment} from './extended/index.mjs';
export {catalog};
const sectionIndex=new Map();
for(const book of catalog) for(const chapter of book.chapters) for(const section of chapter.sections) sectionIndex.set(section.id,{book,chapter,section});
export const escapeHTML=str=>String(str??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const active=new WeakMap();
export async function mountCurriculum(container,options) {
  active.get(container)?.();
  const controller=new AbortController(), clean=()=>controller.abort();
  active.set(container,clean);
  const {sectionId,pointId,view='lesson',verifyContainer}=options;
  const ctx=sectionIndex.get(sectionId);
  if(!ctx)throw new RangeError('找不到教材节次 '+sectionId);
  if(!document.querySelector('link[data-curriculum-style]')){
    const link=document.createElement('link');link.rel='stylesheet';link.dataset.curriculumStyle='';link.href=new URL('./curriculum.css',import.meta.url).href;document.head.append(link);
  }
  const [{default:data},module]=await Promise.all([import('./sections/'+sectionId+'.mjs'),view==='lesson'?import('./lesson.mjs'):import('./reader.mjs')]);
  if(controller.signal.aborted)return clean;
  const atom=data.atoms.find(a=>a.id===pointId)??data.atoms[0];
  const target=document.createElement('div');target.className='cu';container.replaceChildren(target);
  let verify=null;
  if(verifyContainer){verify=document.createElement('div');verify.className='cu cu-verify';verifyContainer.replaceChildren(verify);}
  const extension=view==='lesson'?await loadExtendedExperiment(atom.id):null;
  if(controller.signal.aborted)return clean;
  const scope={...ctx,data,atom,target,verify,extension,signal:controller.signal,...options};
  await module.mount(scope);
  return clean;
}
