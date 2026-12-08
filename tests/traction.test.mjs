import test from 'node:test';
import assert from 'node:assert/strict';
import {slideRig,moveTraction,dropWeight} from '../traction.mjs';
test('匀速和加速牵引使用同一仪器几何并保持在台面内',()=>{
  for(const mode of [2,3]) for(const t of [0,0.7,3,5]){
    const params={mode,mu:0.3,mass:3,frame:0,target:0};
    assert.ok(slideRig(params,t).handleX<471);
    assert.ok(Math.abs(moveTraction(params,slideRig(params,t).handleX)-t)<1e-8);
  }
});
test('只有将砝码放入物块或砝码架才改变正压力',()=>{
  const v={mass:2,mode:2,mu:0.3}; const rig=slideRig(v,2);
  assert.equal(dropWeight('rack',rig.blockX,120,rig,v.mass),3);
  assert.equal(dropWeight('loaded',51,61,rig,v.mass),1);
  assert.equal(dropWeight('loaded',421,203,rig,v.mass),2);
});
