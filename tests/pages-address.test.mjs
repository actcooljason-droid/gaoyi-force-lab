import test from 'node:test';
import assert from 'node:assert/strict';
import {execFile} from 'node:child_process';
import {promisify} from 'node:util';
import {mkdtemp, readFile, rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {fileURLToPath} from 'node:url';
import {runInNewContext} from 'node:vm';

const run = promisify(execFile);
const builder = fileURLToPath(new URL('../scripts/prepare-pages.mjs', import.meta.url));
const student = 'https://actcooljason-droid.github.io/high-school-physics/';

test('正式地址运行课程，旧书签保留参数和章节并转往同源的新地址', async t => {
  const dir = await mkdtemp(join(tmpdir(), 'physics-pages-address-'));
  t.after(() => rm(dir, {recursive:true, force:true}));
  async function entry(repository) {
    const output = join(dir, repository);
    await run(process.execPath, [builder, output], {
      env:{...process.env,GITHUB_REPOSITORY:'actcooljason-droid/'+repository}
    });
    return readFile(join(output,'index.html'),'utf8');
  }
  const [current, old] = await Promise.all([entry('high-school-physics'),entry('gaoyi-force-lab')]);
  assert.match(current, /src="\.\/app\.mjs"/);
  assert.ok(current.includes(student));
  assert.ok(old.includes(student));
  assert.doesNotMatch(old, /src="\.\/app\.mjs"/);
  const script = old.match(/<script>([\s\S]+?)<\/script>/)?.[1];
  assert.ok(script, '旧站需要自动转到新站');
  for (const suffix of ['', '#slide/model', '#studio/bench', '#sync/2/1', '?from=class%202#text/B3-13-1-K1']) {
    const location = new URL('https://actcooljason-droid.github.io/gaoyi-force-lab/' + suffix);
    let target;
    location.replace = url => { target = String(url); };
    runInNewContext(script,{location,URL});
    assert.equal(target,student+suffix);
  }
});
