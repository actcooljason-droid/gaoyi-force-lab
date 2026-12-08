import {test} from "node:test";
import assert from "node:assert/strict";
import {randomUUID} from "node:crypto";
import {createPhysicsAccount} from "../account/index.mjs";
import {apply,changes,copy,emptySnapshot,materialize,alternateDrafts} from "../account/progress.mjs";
import {createAPI} from "../account/api.mjs";
function storage() {
  const map=new Map();
  return {get length(){return map.size;},key:i=>[...map.keys()][i],getItem:k=>map.get(k)??null,
    setItem:(k,v)=>map.set(k,String(v)),removeItem:k=>map.delete(k)};
}
function backend() {
  const logs=new Map();
  return {
    offline:false,
    verify:async(email)=>({user:{id:email,email},access_token:email,refresh_token:email,expires_in:3600}),
    logout:async()=>{},
    async rpc(name,{in_events,after_seq},user) {
      if(this.offline) throw new Error("network failure");
      const log=logs.get(user) || [];
      for(const ev of in_events) if(!log.some(r=>r.event.id===ev.id)) log.push({seq:log.length+1,event:copy(ev)});
      logs.set(user,log);
      const rows=log.filter(r=>r.seq>after_seq);
      return {admin:false,events:rows.slice(0,100),more:rows.length>100};
    }
  };
}
function device(api,local=storage(),session=storage()) {
  let visible;
  const account=createPhysicsAccount({local,session,url:"https://physics.example.invalid",key:"key",api,
    onHydrate:state=>{visible=state;}});
  visible=account.initialState;
  return {account,local,session,get view(){return visible;},set(patch) {Object.assign(visible,patch);assert.ok(account.save(visible));}};
}
test("unconfigured guest retains historical answer, stage and last topic, other apps stay intact",async()=>{
  const local=storage();
  local.setItem("different-course","private");
  local.setItem("force-course-v1",JSON.stringify({quiz:{legacy:{first:0}},last:"force"}));
  let calls=0;
  const controller=createPhysicsAccount({local,session:storage(),url:"",key:"",api:{rpc(){calls++;}}});
  await controller.start();
  const state=controller.initialState;
  assert.deepEqual(state.quiz.legacy.first,0);
  state.resume={lesson:"force",stage:"model"};
  assert.ok(controller.save(state));
  assert.deepEqual(JSON.parse(local.getItem("force-course-v1")),state);
  assert.equal(local.getItem("different-course"),"private");
  assert.equal(calls,0);
});
test("draft register keeps concurrent revisions and converges under reverse/duplicate delivery",()=>{
  const make=(writer,at,value,parents={})=>({id:randomUUID(),writer,at,patches:[{p:["quiz","q","draft"],v:value,parents}]});
  const edits=[make("one",1,"起始"),make("one",2,"独立草稿 A",{one:1}),make("two",3,"独立草稿 B",{one:1})];
  for(const order of [edits,[...edits].reverse(),[...edits,...edits]]) {
    const snap=emptySnapshot();order.forEach(ev=>apply(snap,ev));
    assert.equal(materialize(snap).quiz.q.draft,"独立草稿 B");
    assert.deepEqual(alternateDrafts(snap).map(d=>d.value),["独立草稿 A"]);
  }
});
test("two browsers reconcile independent answers and offline same-question drafts; switching isolates guests and accounts",async()=>{
  const cloud=backend(), a=device(cloud), b=device(cloud);
  try {
    a.set({quiz:{g:{first:"guest answer",draft:"游客意见"}}});
    await a.account.signIn("learner","123456");
    assert.deepEqual(a.view,{});
    assert.equal(a.account.state().importing,true);
    a.account.chooseImport(true);
    await a.account.sync();
    await b.account.signIn("learner","654321");
    assert.equal(b.view.quiz.g.first,"guest answer");
    cloud.offline=true;
    a.set({quiz:{...a.view.quiz,g:{...a.view.quiz.g,draft:"设备 A"},a:{first:{value:2,correct:false},correct:false}}});
    b.set({quiz:{...b.view.quiz,g:{...b.view.quiz.g,draft:"设备 B"},b:{first:{value:1,correct:true},correct:true}}});
    await assert.rejects(a.account.sync());
    assert.equal(a.account.state().user.id,"learner");
    const guestBefore=a.local.getItem("force-course-v1");
    cloud.offline=false;
    await b.account.sync(); await a.account.sync(); await b.account.sync();
    assert.deepEqual(a.view,b.view);
    assert.equal(a.view.quiz.a.first.value,2);assert.equal(b.view.quiz.b.first.correct,true);
    assert.deepEqual(new Set([a.view.quiz.g.draft,...a.account.state().alternateDrafts.map(d=>d.value)]),new Set(["设备 A","设备 B"]));
    await a.account.logout();
    assert.deepEqual(a.view,JSON.parse(guestBefore));
    await a.account.signIn("another","123456");
    assert.deepEqual(a.view,{});
    a.account.chooseImport(false);
    a.set({last:"gravity"});await a.account.sync();
    await a.account.logout();
    await a.account.signIn("learner","123456");
    assert.equal(a.view.last,undefined);
    assert.equal(a.view.quiz.b.correct,true);
  }finally{a.account.dispose();b.account.dispose();}
});
test("unavailable backend on reload uses guest, retains unsent account queue for later verified restore",async()=>{
  const cloud=backend(),a=device(cloud);
  a.set({last:"guest"});
  await a.account.signIn("learner","123");
  a.set({last:"private"});a.account.dispose();
  cloud.offline=true;
  const reload=device(cloud,a.local,a.session);
  await reload.account.start();
  assert.equal(reload.account.state().user,null);
  assert.equal(reload.view.last,"guest");
  cloud.offline=false;await reload.account.start();
  assert.equal(reload.view.last,"private");
  assert.equal(reload.account.state().user.id,"learner");
  reload.account.dispose();
});
test("another tab's logout invalidates an old session before sync, even without a storage event",async()=>{
  const cloud=backend(),a=device(cloud),b=device(cloud,a.local,storage());
  await a.account.signIn("shared","123"); await b.account.signIn("shared","123");
  await a.account.logout();
  await assert.rejects(b.account.sync(),/退出/);
  assert.equal(b.account.state().user,null);
  a.account.dispose();b.account.dispose();
});
test("published client uses GoTrue email verification, session-local logout and bearer-guarded physics RPC",async()=>{
  const calls=[];
  const client=createAPI("https://local.invalid","public-key",async(path,opts)=>{
    calls.push({path,body:JSON.parse(opts.body),headers:opts.headers});return {ok:true,json:async()=>({})};
  });
  await client.send("user@example.invalid"); await client.verify("user@example.invalid","123456");
  await client.refresh("rotating");await client.rpc("sync",{in_events:[],after_seq:0},"user-jwt");
  await client.logout("user-jwt");
  assert.match(calls[0].path,/auth\/v1\/otp$/);
  assert.deepEqual(calls[1].body,{email:"user@example.invalid",token:"123456",type:"email"});
  assert.match(calls[2].path,/grant_type=refresh_token/);
  assert.equal(calls[3].headers.Authorization,"Bearer user-jwt");
  assert.match(calls[4].path,/scope=local/);
});
