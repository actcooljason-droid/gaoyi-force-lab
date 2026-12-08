// The two origins below are intercepted test fixtures. No email is sent.
const {chromium}=require("playwright");
const assert=require("node:assert/strict");
const {readFile}=require("node:fs/promises");
const path=require("node:path");
const origin="https://physics.test", backend="https://account.test";
const html=`<!doctype html><html lang="zh"><meta charset="utf-8"><title>物理账号验收</title>
<main><div id="account"></div><label>学习草稿<input id="draft"></label></main>
<script type="module">
import {createPhysicsAccount,mountAccountPanel} from "/account/index.mjs";
let state;
const draft=document.getElementById("draft");
const controller=createPhysicsAccount({onHydrate(next){state=next;draft.value=state.quiz?.a?.draft || "";}});
state=controller.initialState;draft.value=state.quiz?.a?.draft || "";
draft.oninput=()=>{(state.quiz??={}).a={draft:draft.value};controller.save(state);};
mountAccountPanel(document.getElementById("account"),controller);await controller.start();window.ready=true;
</script></html>`;
(async()=>{
  const browser=await chromium.launch({channel:process.env.COURSE_CHANNEL || "chrome"});
  try{
    const context=await browser.newContext();
    let enabled=false;const logs=new Map(),requests=[];
    await context.route(origin+"/**",async route=>{
      const pathname=new URL(route.request().url()).pathname;
      if(pathname==="/") return route.fulfill({contentType:"text/html",body:html});
      if(pathname==="/account/config.mjs" && enabled) return route.fulfill({contentType:"text/javascript",body:
        'export const supabaseUrl="https://account.test"; export const supabaseKey="test-public";'});
      if(!/^\/(?:account|assessment|curriculum)\/(?:[a-z0-9-]+\/)*[a-z0-9-]+\.mjs$/.test(pathname)) return route.fulfill({status:404,body:""});
      await route.fulfill({contentType:"text/javascript",body:await readFile(path.join(__dirname,"..",pathname),"utf8")});
    });
    await context.route(backend+"/**",async route=>{
      const request=route.request(), pathname=new URL(request.url()).pathname;
      const headers={"access-control-allow-origin":origin,"access-control-allow-headers":"*","access-control-allow-methods":"POST,OPTIONS"};
      if(request.method()==="OPTIONS") return route.fulfill({status:204,headers});
      const body=request.postDataJSON();requests.push(pathname);
      let result={};
      if(pathname.endsWith("/verify")) result={user:{id:body.email,email:body.email},access_token:body.email,refresh_token:"test",expires_in:3600};
      if(pathname.endsWith("/physics_force_sync")){
        const user=request.headers().authorization,log=logs.get(user)||[];
        for(const ev of body.in_events) if(!log.some(r=>r.event.id===ev.id)) log.push({seq:log.length+1,event:ev});
        logs.set(user,log);result={admin:false,events:log.filter(r=>r.seq>body.after_seq),more:false};
      }
      await route.fulfill({headers,json:result});
    });
    const page=await context.newPage();await page.goto(origin);
    await page.waitForFunction(()=>window.ready);
    assert.equal(await page.locator("#account").innerText(),"本机记录");
    assert.equal(await page.getByLabel("邮箱",{exact:true}).count(),0);
    await page.getByLabel("学习草稿").fill("旧游客草稿");
    await page.reload();await page.waitForFunction(()=>window.ready);
    assert.equal(await page.getByLabel("学习草稿").inputValue(),"旧游客草稿");assert.equal(requests.length,0);
    enabled=true;await page.reload();await page.waitForFunction(()=>window.ready);
    await page.getByText("本机记录 · 邮箱登录").click();
    const signIn=async email=>{
      await page.getByLabel("邮箱",{exact:true}).fill(email);
      await page.getByRole("button",{name:"发送验证码"}).click();
      await page.getByLabel("邮箱验证码").fill("123456");
      await page.getByRole("button",{name:"验证并登录"}).click();
      await page.getByText("当前账号 "+email).waitFor();
    };
    await signIn("first@example.invalid");
    assert.equal(await page.getByLabel("学习草稿").inputValue(),"");
    await page.getByRole("button",{name:"导入我的游客记录"}).click();
    assert.equal(await page.getByLabel("学习草稿").inputValue(),"旧游客草稿");
    await page.getByLabel("学习草稿").fill("账号专属草稿");
    await page.getByRole("button",{name:"同步进度"}).click();
    await page.getByText("已与云端同步").waitFor();
    await page.getByRole("button",{name:"退出账号"}).click();
    assert.equal(await page.getByLabel("学习草稿").inputValue(),"旧游客草稿");
    await signIn("second@example.invalid");assert.equal(await page.getByLabel("学习草稿").inputValue(),"");
    await page.getByRole("button",{name:"跳过导入"}).click();
    await page.getByRole("button",{name:"退出账号"}).click();
    await signIn("first@example.invalid");assert.equal(await page.getByLabel("学习草稿").inputValue(),"账号专属草稿");
    assert.equal(requests.filter(p=>p.endsWith("/otp")).length,3);
    console.log("Chrome passed: no-config offline guest, refresh, explicit import, verified HTTP login flow, switch accounts, recover personal draft.");
  } finally{await browser.close();}
})().catch(err=>{console.error(err);process.exitCode=1;});
