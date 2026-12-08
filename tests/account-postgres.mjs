// PGLITE_MODULE can point to a temporary installation. This test never contacts a Supabase project.
import assert from "node:assert/strict";
import {readFile} from "node:fs/promises";
import {randomUUID} from "node:crypto";
const {PGlite}=await import(process.env.PGLITE_MODULE || "@electric-sql/pglite");
const db=new PGlite();
try {
  await db.exec(`create role anon; create role authenticated; create schema auth;
    create table auth.users(id uuid primary key,email text,banned_until timestamptz);
    create function auth.uid() returns uuid language sql stable as
    $$ select nullif(current_setting('request.jwt.claim.sub', true),'')::uuid $$;`);
  await db.exec(await readFile(new URL("../supabase/migrations/202612080001_physics_force_lab.sql",import.meta.url),"utf8"));
  const a=randomUUID(),b=randomUUID(),admin=randomUUID(),outsider=randomUUID(),writer=randomUUID();
  for (const id of [a,b,admin,outsider]) await db.query("insert into auth.users values ($1,$2,null)",[id,id.slice(0,4)+"@example.invalid"]);
  await db.query("insert into physics_force.administrators values($1)",[admin]);
  const as=async id=>{
    await db.exec("reset role");
    await db.query("select set_config('request.jwt.claim.sub',$1,false)",[id || ""]);
    await db.exec("set role "+(id?"authenticated":"anon"));
  };
  const call=async(sql,params=[])=>(await db.query(sql,params)).rows[0]?.value;
  const sync=async(events=[],cursor=0)=>call("select public.physics_force_sync($1::jsonb,$2) as value",[JSON.stringify(events),cursor]);
  const roster=()=>call("select public.physics_force_roster() as value");
  const suspend=(id,on)=>call("select public.physics_force_set_suspended($1,$2) as value",[id,on]);
  const event={id:randomUUID(),writer,at:Date.now(),patches:[
    {p:["last"],v:"force"},{p:["quiz","force/0","first"],v:{value:"1",correct:false}},
    {p:["quiz","force/0","correct"],v:false},
    {p:["curriculum","curriculum:B1-1-1-K1","quiz","Q1","choice"],v:1},
    {p:["curriculum","curriculum:B1-1-1-K1","quiz","Q1","wrong"],v:true}
  ]};
  await as(null);
  await assert.rejects(()=>sync(),/permission denied/);
  await as(a);
  const first=await sync([event]);
  assert.equal(first.events.length,1);
  assert.equal((await sync([event],first.events[0].seq)).events.length,0);
  await assert.rejects(()=>sync([{...event,at:1}]),/physics_event_id_conflict/);
  await assert.rejects(()=>sync([{...event,id:randomUUID(),patches:[{p:["__proto__"],v:3}]}]),/physics_invalid_field/);
  await assert.rejects(()=>roster(),/physics_admin_required/);
  await assert.rejects(()=>suspend(b,true),/physics_admin_required/);
  await assert.rejects(()=>db.query("select * from physics_force.events"),/permission denied/);
  await as(b);
  assert.equal((await sync()).events.length,0);
  await as(admin);
  assert.equal((await sync()).admin,true);
  const members=await roster();
  assert.equal(members.length,3);
  assert.equal(members.some(m=>m.id===outsider),false);
  assert.deepEqual(members.find(m=>m.id===a).weak,["B1-1-1-K1","force"]);
  assert.equal(members.find(m=>m.id===a).answered,2);
  await suspend(a,true);
  await as(a);
  await assert.rejects(()=>sync(),/physics_suspended/);
  await as(b);
  await sync();
  await as(admin); await suspend(a,false);
  await as(a); assert.deepEqual((await sync()).events[0].event,event);
  await db.exec("reset role");
  assert.equal(await call("select count(*)::int as value from auth.users where banned_until is not null"),0);
  console.log("PostgreSQL migration, anonymous denial, idempotency, owner isolation, physics roster, scoped suspension and restoration passed.");
} finally { await db.close(); }
