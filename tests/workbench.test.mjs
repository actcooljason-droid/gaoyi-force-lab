import test from 'node:test';
import assert from 'node:assert/strict';
import { buildDirectory, curriculumRoute, selectResources } from '../workbench.mjs';
import { lessons } from '../course.mjs';
import { catalog } from '../curriculum/catalog.mjs';

test('知识体系跨册聚合，概念始终指向同一个教材知识点',()=>{
  const dir=buildDirectory(catalog,lessons);
  const law=dir.domains.get('力学').get('相互作用与运动定律');
  const books=new Set([...law.values()].flat().map(p=>p.book.id));
  assert.deepEqual([...books].sort(),['B1','B2']);
  assert.equal(dir.points.get('B2-7-5-K1').domain,'近代物理');
  assert.equal(dir.points.get('B3-13-5-K1').family,'量子与原子');
  const indexed=[...dir.domains.values()].flatMap(area=>[...area.values()].flatMap(groups=>[...groups.values()].flat()));
  assert.equal(new Set(indexed).size,dir.points.size);
  for(const p of indexed) {
    assert.equal(dir.points.get(p.id),p);
    assert.ok(p.title.length<=20,p.id+' '+p.title);
  }
  assert.equal(dir.points.get('S3-1-1-K3').title,'布朗运动');
});

const books = [{id:'B1',title:'必修第一册',chapters:[
  {id:'B1-1',number:1,title:'运动的描述',sections:[{id:'B1-1-1',number:1,title:'质点 参考系',mode:'studio',points:[{id:'B1-1-1-K1',title:'质点模型'}]}]},
  {id:'B1-3',number:3,title:'相互作用——力',sections:Array.from({length:5},(_,i)=>({id:'B1-3-'+(i+1),number:i+1,title:'节'+(i+1),points:[],mode:'force'}))}
]}];

test('两套目录使用同一知识点和来源章节，旧版第三章保留24个入口',()=>{
  const tree=buildDirectory(books,lessons);
  assert.equal(tree.points.size,25);
  assert.equal(tree.points.get('slide').section.id,'B1-3-2');
  assert.equal(tree.points.get('slide').domain,'力学');
  assert.equal(tree.points.get('slide').chapter.id,'B1-3');
  assert.equal(tree.books[0].chapters[1].sections[1].points[0],tree.points.get('slide'));
  assert.equal(tree.points.get('B1-1-1-K1').section.number,1);
});
test('课程、正文、节练习和章复习使用各自层级的稳定地址',()=>{
  const tree=buildDirectory(books,lessons);
  assert.equal(curriculumRoute('unit/B1-1-1-K1',tree).point.id,'B1-1-1-K1');
  assert.equal(curriculumRoute('text/B1-1-1-K1',tree).view,'book');
  assert.equal(curriculumRoute('practice/B1-1-1',tree).view,'practice');
  assert.equal(curriculumRoute('review/B1-1',tree).view,'review');
  assert.equal(curriculumRoute('practice/B1-1-1-K1',tree),null);
  assert.equal(curriculumRoute('studio/slide/bench',tree),null);
});
test('补充资源同时支持章和知识点，同一资源只显示一次，空章没有占位',()=>{
  const p={id:'slide',chapter:{id:'B1-3'}};
  const one={id:'r1',title:'相对运动',url:'https://www.bilibili.com/video/demo',platform:'哔哩哔哩',pointIds:['slide'],chapterIds:['B1-3']};
  const chapter={...one,id:'r2',title:'本章复习',url:'https://example.org/chapter',pointIds:[]};
  const bad={...one,id:'r3',url:'javascript:alert(1)'};
  assert.deepEqual(selectResources([one,chapter,bad],p),{point:[one],chapter:[chapter]});
  assert.deepEqual(selectResources([],p),{point:[],chapter:[]});
});
