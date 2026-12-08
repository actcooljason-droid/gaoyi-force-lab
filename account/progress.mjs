import {reconcileCourseProgress} from '../curriculum/point-progress.mjs';
// Fields merge independently. A submitted first answer stays atomic (value and verdict together).
const object = value => value !== null && typeof value === "object" && !Array.isArray(value);
const safe = key => !["__proto__", "prototype", "constructor"].includes(key);
export const copy = value => JSON.parse(JSON.stringify(value));
export function emptySnapshot() {
  return { cursor: 0, clock: 0, fields: {}, drafts: {} };
}
export function flatten(state, path = [], result = {}) {
  if (object(state) && path.at(-1) !== "first") {
    for (const [key, value] of Object.entries(state)) {
      if (safe(key) && value !== undefined) flatten(value, [...path, key], result);
    }
  } else if (path.length) result[JSON.stringify(path)] = state;
  return result;
}
export const keepsVersions = path => /draft$/i.test(path.at(-1)) || path.at(-1) === "choice";
const equal = (a, b) => JSON.stringify(a) === JSON.stringify(b);
export function changes(before, after, snapshot) {
  const left = flatten(before), right = flatten(after), patches = [];
  for (const key of new Set([...Object.keys(left), ...Object.keys(right)])) {
    if (equal(left[key], right[key])) continue;
    const p = JSON.parse(key);
    const patch = Object.hasOwn(right, key) ? { p, v: right[key] } : { p, del: true };
    if (keepsVersions(p)) {
      // Editing continues the visible branch. Other devices' unselected drafts remain recoverable.
      const previous = snapshot.fields[key];
      if (previous) patch.parents = { [previous.writer]: previous.at };
    }
    patches.push(patch);
  }
  return patches;
}
function compare(a, b) {
  return a.at - b.at || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0);
}
const isQuizField = (path,field) => path.at(-1)===field &&
  ((path.length===3 && path[0]==="quiz") ||
   (path.length===5 && path[0]==="curriculum" && path[2]==="quiz"));
export function apply(snapshot, event) {
  for (const patch of event.patches) {
    if (!Array.isArray(patch.p) || !patch.p.length || !patch.p.every(k => typeof k === "string" && safe(k))) continue;
    const key = JSON.stringify(patch.p);
    const cell = { id: event.id, at: event.at, writer: event.writer, ...("v" in patch ? { v: patch.v } : { del: true }) };
    const current = snapshot.fields[key];
    if (isQuizField(patch.p,"seen")) {
      // Keep the earliest actual exposure even if a later device also opens the
      // explanation. The visible field itself still follows normal write ordering.
      const previous=current?.firstExposure ?? (current?.v===true ? current : null);
      const first=cell.v===true && (!previous || compare(cell,previous)<0) ? cell : previous;
      const latest=!current || compare(cell,current)>0 ? cell : current;
      snapshot.fields[key]=first ? {...latest,firstExposure:{at:first.at,id:first.id}} : latest;
    } else if (keepsVersions(patch.p)) {
      const branch = snapshot.drafts[key] ??= { heads: {}, retired: {} };
      for (const [writer, time] of Object.entries(patch.parents || {})) {
        if (!safe(writer)) continue;
        branch.retired[writer] = Math.max(branch.retired[writer] || 0, time);
        if (branch.heads[writer]?.at <= time) delete branch.heads[writer];
      }
      if (safe(event.writer) && cell.at > (branch.retired[event.writer] || 0) &&
          (!branch.heads[event.writer] || compare(cell, branch.heads[event.writer]) > 0)) {
        branch.heads[event.writer] = cell;
      }
      const heads = Object.values(branch.heads).sort(compare);
      if (heads.length) snapshot.fields[key] = heads.at(-1);
    } else {
      const earlier = patch.p.at(-1) === "first";
      if (!current || (earlier ? compare(cell, current) < 0 : compare(cell, current) > 0)) snapshot.fields[key] = cell;
    }
  }
  snapshot.clock = Math.max(snapshot.clock, event.at);
  return snapshot;
}
export function materialize(snapshot) {
  const state = {};
  for (const [key, cell] of Object.entries(snapshot.fields)) {
    if (cell.del) continue;
    const path = JSON.parse(key);
    if (!path.length || !path.every(safe)) continue;
    let target = state;
    for (const name of path.slice(0, -1)) {
      if (!object(target[name])) target[name] = {};
      target = target[name];
    }
    const value=copy(cell.v);
    if(isQuizField(path,"first") && value?.afterHint===false) {
      const seen=snapshot.fields[JSON.stringify([...path.slice(0,-1),"seen"])];
      const exposure=seen?.firstExposure ?? (seen?.v===true ? seen : null);
      if(exposure && compare(exposure,cell)<0) value.afterHint=true;
    }
    target[path.at(-1)] = value;
  }
  return reconcileCourseProgress(state);
}
export function alternateDrafts(snapshot) {
  return Object.entries(snapshot.drafts).flatMap(([key, branch]) =>
    Object.values(branch.heads).filter(cell => !cell.del && cell.id !== snapshot.fields[key]?.id &&
      !equal(cell.v, snapshot.fields[key]?.v)).map(cell => ({ path: JSON.parse(key), value: cell.v, at: cell.at })));
}
