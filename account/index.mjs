import {reconcileCourseProgress} from '../curriculum/point-progress.mjs';
import {supabaseUrl, supabaseKey} from "./config.mjs";
import {createAPI} from "./api.mjs";
import {emptySnapshot, copy, changes, materialize, apply, alternateDrafts, keepsVersions} from "./progress.mjs";
export {mountAccountPanel} from "./panel.mjs";

const guestKey = "force-course-v1";
const noop = () => {};
const object = v => v !== null && typeof v === "object" && !Array.isArray(v);
const safeStorage = name => { try { return globalThis[name]; } catch { return null; } };
function read(storage, key, fallback) {
  const raw = storage?.getItem(key);
  return raw ? JSON.parse(raw) : fallback;
}
function guestState(storage) {
  try {
    const state = read(storage, guestKey, {});
    return object(state) ? reconcileCourseProgress(state) : {};
  } catch { return {}; }
}
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);

export function createPhysicsAccount(options = {}) {
  const url = options.url ?? supabaseUrl, key = options.key ?? supabaseKey;
  const api = options.api || createAPI(url, key);
  const configured = Boolean(url && key && globalThis.crypto?.randomUUID);
  const local = options.local ?? safeStorage("localStorage"), session = options.session ?? safeStorage("sessionStorage");
  const onHydrate = options.onHydrate || noop, writer = configured ? crypto.randomUUID() : null, listeners = new Set();
  const namespace = "physics-force-v1:" + url + ":";
  const sessionKey = namespace + "session";
  let user = null, credential = null, admin = false, epoch = 0, timer, interval, inFlight, needsSync = false;
  let status = "", importing = false, snapshot = emptySnapshot(), view = guestState(local);
  let baseline = copy(view);
  const initialState = view;
  const prefix = () => namespace + user.id + ":";
  const pendingPrefix = () => prefix() + "pending:";
  const pending = () => {
    const results = [];
    for (let i = 0; i < local.length; i++) {
      const k = local.key(i);
      if (k?.startsWith(pendingPrefix())) results.push(read(local,k));
    }
    return results.sort((a,b) => a.at - b.at || a.id.localeCompare(b.id));
  };
  const notify = () => listeners.forEach(listener => listener());
  const setStatus = text => { if (text !== status) { status = text; notify(); } };
  const state = () => ({ configured, user, admin, status, importing, alternateDrafts: user ? alternateDrafts(snapshot) : [] });
  function publish(next, reason) {
    view = next;
    baseline = copy(next);
    onHydrate(next, reason);
    // Renderers may initialize empty maps while mounting.
    notify();
  }
  function rebase(confirmed, reason) {
    snapshot = copy(confirmed);
    for (const event of pending()) apply(snapshot, event);
    const next = materialize(snapshot);
    // Empty helper maps inserted by renderers need no redraw.
    if (reason !== "sync" || changes(baseline,next,snapshot).length) publish(next,reason);
  }
  function leave(reason, message = "") {
    epoch++;
    clearTimeout(timer);
    needsSync = false;
    inFlight = null;
    user = credential = null;
    admin = importing = false;
    snapshot = emptySnapshot();
    try { session?.removeItem(sessionKey); } catch {}
    status = message;
    publish(guestState(local), reason);
  }
  function schedule(delay = 700) {
    if (!user) return;
    clearTimeout(timer);
    timer = setTimeout(() => sync().catch(noop), delay);
    timer.unref?.();
  }
  function queue(patches) {
    for (let i=0; i<patches.length; i+=128) {
      const event = {id:crypto.randomUUID(), writer, at:Math.max(Date.now(),snapshot.clock+1), patches:patches.slice(i,i+128)};
      local.setItem(pendingPrefix()+event.id, JSON.stringify(event));
      apply(snapshot,event);
    }
  }
  function save(next) {
    try {
      if (!user) {
        // A guest tab writes only the fields touched since it last displayed the guest state.
        const patches = changes(baseline, next, emptySnapshot());
        if (patches.length) {
          const current = read(local,guestKey,{});
          if (!object(current)) throw new Error("本机记录格式异常。");
          for (const {p,v,del} of patches) {
            let node = current;
            for (const name of p.slice(0,-1)) {
              if (!object(node[name])) node[name] = {};
              node = node[name];
            }
            if (del) delete node[p.at(-1)]; else node[p.at(-1)] = v;
          }
          local.setItem(guestKey, JSON.stringify(reconcileCourseProgress(current)));
        }
      } else {
        const patches = changes(baseline, next, snapshot);
        if (patches.length) {
          queue(patches);
          setStatus("已存本机，等待同步");
          schedule();
        }
      }
      baseline = copy(next);
      view = next;
      return true;
    } catch {
      setStatus("浏览器存储不可用，请保留当前页面");
      return false;
    }
  }
  function validateSession(s) {
    if (!s?.access_token || !s?.refresh_token || !s?.user?.id) throw new Error("未取得有效的邮箱登录会话。");
    return {...s,expires_at:s.expires_at || Math.floor(Date.now()/1000)+(s.expires_in || 3600)};
  }
  function remember(s) {
    try { session?.setItem(sessionKey,JSON.stringify(s)); } catch {}
  }
  const revisionKey = id => namespace+id+":logout-revision";
  const revision = id => local?.getItem(revisionKey(id)) || "";
  function assertIdentity(s, stamp) {
    if (epoch !== stamp) throw new Error("账号已切换。");
    if ((s.device_revision || "") !== revision(s.user.id)) {
      leave("logout");
      throw new Error("此账号已退出。");
    }
  }
  async function renew(s, stamp) {
    const fresh = validateSession(await api.refresh(s.refresh_token));
    if (stamp !== epoch || fresh.user.id !== s.user.id) throw new Error("账号已切换。");
    assertIdentity(s, stamp);
    fresh.device_revision = s.device_revision;
    remember(fresh);
    return fresh;
  }
  async function callRPC(name, args, s, stamp) {
    assertIdentity(s, stamp);
    if (s.expires_at <= Date.now()/1000+45) s = await renew(s,stamp);
    try {
      return [await api.rpc(name,args,s.access_token), s];
    } catch (err) {
      if (err.status !== 401 || stamp !== epoch) throw err;
      s = await renew(s,stamp);
      return [await api.rpc(name,args,s.access_token), s];
    }
  }
  function cacheKey(id) { return namespace + id + ":confirmed"; }
  function getCache(id) { return read(local,cacheKey(id),emptySnapshot()); }
  async function transfer(s, stamp, reason) {
    const id = s.user.id;
    let confirmed = getCache(id), send = reason === "sync" ? pending().slice(0,40) : [];
    for (;;) {
      const [res, fresh] = await callRPC("sync",{in_events:send,after_seq:confirmed.cursor},s,stamp);
      if (stamp !== epoch) return;
      if (!Array.isArray(res?.events) || typeof res.more !== "boolean" || typeof res.admin !== "boolean")
        throw new Error("物理进度接口响应异常。");
      assertIdentity(fresh, stamp);
      s = fresh;
      const seen = [];
      for (const row of res.events) {
        if (!Number.isSafeInteger(row.seq) || row.seq <= confirmed.cursor) throw new Error("进度游标异常。");
        apply(confirmed,row.event);
        confirmed.cursor = row.seq;
        seen.push(row.event.id);
      }
      const newer = getCache(id);
      if (newer.cursor > confirmed.cursor) confirmed = newer;
      else local.setItem(cacheKey(id),JSON.stringify(confirmed));
      // Delete after durable local confirmation. Other tabs still have a coherent server checkpoint.
      for (const eid of seen) local.removeItem(namespace+id+":pending:"+eid);
      if (!res.more) {
        for (const ev of send) local.removeItem(namespace+id+":pending:"+ev.id);
      }
      credential = s;
      remember(s);
      admin = res.admin;
      if (res.more) { send=[]; continue; }
      user = {id, email:s.user.email || ""};
      const guest = guestState(local);
      importing = !read(local,prefix()+"import-choice",false) && Boolean(Object.keys(guest.quiz || {}).some(k => Object.keys(guest.quiz[k] || {}).length) ||
        Object.keys(guest).some(k => !["last","resume","quiz"].includes(k)));
      rebase(confirmed,reason);
      send = pending().slice(0,40);
      if (send.length) { reason="sync"; continue; }
      setStatus("已与云端同步");
      return;
    }
  }
  function handleError(err, stamp, establishing) {
    if (stamp !== epoch) return;
    if (err.message?.includes("physics_suspended")) {
      leave("blocked","此账号的物理学习权限已暂停，当前使用本机记录。");
    } else if (err.status === 401 || err.status === 400 && /refresh|token/i.test(err.message)) {
      leave("logout","登录已过期，请重新验证邮箱。");
    } else {
      setStatus(establishing ? "云端暂未连接，当前使用本机记录。" : "暂未同步，已保存的本机记录会在连接恢复后重试。");
    }
  }
  async function establish(s, reason) {
    const stamp = ++epoch;
    try { await transfer(validateSession(s),stamp,reason); }
    catch(err) { handleError(err,stamp,true); throw err; }
  }
  function sync() {
    if (!user) return Promise.resolve();
    if (inFlight) { needsSync=true; return inFlight; }
    const stamp=epoch;
    const run=transfer(credential,stamp,"sync").catch(err=>{handleError(err,stamp,false);throw err;});
    inFlight=run;
    return run.finally(()=>{ if (stamp===epoch && inFlight===run) { inFlight=null; if(needsSync){needsSync=false;schedule();} } });
  }
  const onOnline = () => { if(user) schedule(0); else if(configured) restore().catch(noop); };
  let restoring = null;
  function restore() {
    if (restoring) return restoring;
    let cached;
    try { cached = read(session,sessionKey,null); } catch { return Promise.resolve(); }
    if (!cached || user) return Promise.resolve();
    restoring = establish(cached,"restore").finally(()=>{restoring=null;});
    return restoring;
  }
  function storageChanged(event) {
    if (user && event.key === revisionKey(user.id)) {
      if ((credential?.device_revision || "") !== revision(user.id)) leave("logout");
    }
  }
  function start() {
    if (!configured) return Promise.resolve();
    if (!interval) {
      globalThis.addEventListener?.("online",onOnline);
      globalThis.addEventListener?.("storage",storageChanged);
      globalThis.addEventListener?.("focus",onOnline);
      interval = setInterval(()=>{if(user && !globalThis.document?.hidden) schedule(0);},45000);
      interval.unref?.();
    }
    return restore().catch(noop);
  }
  async function logout() {
    const old=credential;
    if (old) { try { local.setItem(revisionKey(old.user.id),crypto.randomUUID()); } catch {} }
    leave("logout");
    if (old) try { await api.logout(old.access_token); } catch {}
  }
  function chooseImport(accept) {
    if (!user || !importing) return;
    if (accept) {
      const patches = changes({},guestState(local),emptySnapshot()).filter(p=>{
        const current=snapshot.fields[JSON.stringify(p.p)];
        return !current || (keepsVersions(p.p) && !same(current.v,p.v));
      });
      queue(patches);
      publish(materialize(snapshot),"import");
      schedule(0);
    }
    local.setItem(prefix()+"import-choice","true");
    importing=false;
    notify();
  }
  async function protectedRPC(name,args) {
    if (!user || !admin) throw new Error("需要物理管理员权限。");
    // Share refresh-token rotation with progress sync.
    if (inFlight) await inFlight;
    if (!user || !admin) throw new Error("请重新登录。");
    const stamp=epoch;
    const [data,fresh]=await callRPC(name,args,credential,stamp);
    if(stamp!==epoch) throw new Error("账号已切换。");
    credential=fresh;
    return data;
  }
  return {
    initialState, save, state, start, sync, logout, chooseImport,
    subscribe(fn){ listeners.add(fn); return ()=>listeners.delete(fn); },
    async sendCode(email){ if(!configured || user) throw new Error("请先检查登录状态。"); await api.send(email.trim()); },
    async signIn(email,code){
      if(!configured || user) throw new Error("请先检查登录状态。");
      const stamp=epoch;
      const s=await api.verify(email.trim(),code.trim());
      if(stamp!==epoch) return;
      s.device_revision=revision(s.user.id);
      await establish(s,"login");
    },
    roster:(offset=0)=>protectedRPC("roster",{page_offset:offset}),
    suspend:(id,suspended)=>protectedRPC("set_suspended",{learner_id:id,is_suspended:suspended}),
    dispose(){epoch++;globalThis.removeEventListener?.("storage",storageChanged);clearInterval(interval);clearTimeout(timer);globalThis.removeEventListener?.("online",onOnline);globalThis.removeEventListener?.("focus",onOnline);}
  };
}
