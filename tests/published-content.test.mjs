import test from 'node:test';
import assert from 'node:assert/strict';
import { access, readdir } from 'node:fs/promises';
import { catalog } from '../curriculum/catalog.mjs';
import { buildDirectory } from '../workbench.mjs';
import { lessons } from '../course.mjs';
import { exercises } from '../exercises.mjs';
import { solutions } from '../curriculum/solutions.mjs';
import { getBookPractice, hasBookPractice } from '../curriculum/practice-library.mjs';

test('六册双导航的来源与正文、各题配图都能在静态发布路径读取',async()=>{
 const tree=buildDirectory(catalog,lessons);
 assert.equal(tree.books.length,6);assert.equal(tree.chapters.size,27);assert.equal(tree.sections.size,125);
 assert.equal(tree.points.size,439);
 const assets=new Set();
 for(const s of tree.sections.values()){
   const {default:content}=await import('../curriculum/readings/'+s.id+'.mjs');
   assert.ok(content.length,s.id);
   for(const p of content){
     for(const img of p.figures)assets.add('figures/'+img.src);
     for(const image of p.supplements??[]){
       assets.add('layout/'+image.src);
       assert.ok(image.after>=0 && image.after<Math.max(1,p.paragraphs.length),s.id+' '+p.page);
     }
   }
   if(s.chapter.id!=='B1-3'){
     const {default:block}=await import('../curriculum/sections/'+s.id+'.mjs');
     for(const atom of block.atoms)assert.equal(block.items.filter(q=>q.atom_id===atom.id).length,3,atom.id);
   }
 }
 await Promise.all([...assets].map(name=>access(new URL('../curriculum/'+name,import.meta.url))));
});
test('必修一各节与四个章末均有配套原题答案，有图题可独立看图',async()=>{
 const dir=new URL('../curriculum/practice/',import.meta.url);
 const files=(await readdir(dir)).filter(f=>f.endsWith('.mjs'));
 assert.equal(files.length,17);
 let count=exercises.length;
 for(const name of files){
   const {default:items}=await import(new URL(name,dir));
   const id=name.replace('.mjs','');
   assert.equal(items.length,solutions[id].length,id);
   for(const [i,q] of items.entries()){
     assert.ok(q.text && solutions[id][i]?.length>5,id+' '+q.number);
     for(const ref of q.text.matchAll(/图\s*([\d.]+[-－]\d+)/g))assert.ok(q.figures.includes(ref[1].replace('－','-')),id+' 缺图 '+ref[1]);
     for(const f of q.figures)await access(new URL('../curriculum/practice-figures/'+f+'.webp',import.meta.url));
   }
   count+=items.length;
 }
 assert.equal(count,140);
});

test('必修三各组的题数、同步入口、已用配图和表格随发布包提供',async()=>{
 const book=catalog.find(b=>b.id==='B3');
 const byChapter=[33,35,37,32,36], figures=new Set();
 let total=0, tables=0;
 for(const [index,chapter] of book.chapters.entries()){
   assert.ok(chapter.capabilities.review);
   let count=0;
   for(const id of [...chapter.sections.map(s=>s.id),chapter.id]){
     assert.ok(hasBookPractice(id),id);
     const group=await getBookPractice(id);
     assert.equal(group.solutions.length,group.questions.length,id);
     for(const [i,q] of group.questions.entries()){
       assert.ok(q.text.trim() && group.solutions[i].trim(),id);
       for(const figure of q.figures)figures.add(figure);
       if(q.table)tables++;
     }
     count+=group.questions.length;
   }
   assert.equal(count,byChapter[index],chapter.id);
   total+=count;
 }
 assert.deepEqual([total,figures.size,tables],[173,114,6]);
 await Promise.all([...figures].map(f=>access(new URL('../curriculum/b3-practice/figures/'+f+'.webp',import.meta.url))));
});
