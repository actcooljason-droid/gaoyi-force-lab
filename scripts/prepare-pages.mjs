import { cp, mkdir, readdir, writeFile } from 'node:fs/promises';
import { extname, join, resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { execFileSync } from 'node:child_process';

const root = fileURLToPath(new URL('../',import.meta.url));
const output = resolve(process.argv[2] || 'site');
if (output === resolve(root) || root.startsWith(output + '/')) throw new Error('请为发布文件指定独立目录');
await mkdir(output,{recursive:true});
const webExtensions = new Set(['.mjs','.css','.html','.webp','.png','.jpg','.jpeg','.svg','.json','.woff2','.avif']);
const sources = ['account','assessment','book-figures','curriculum','figures','models','studio'];
async function copyWebDirectory(relative) {
  for (const entry of await readdir(join(root,relative),{withFileTypes:true})) {
    const name=join(relative,entry.name);
    if (entry.isDirectory()) {
      if (!entry.name.startsWith('.') && entry.name!=='__pycache__') await copyWebDirectory(name);
    } else if (entry.isFile() && webExtensions.has(extname(name)) && name!=='account/configure.mjs') {
      await mkdir(dirname(join(output,name)),{recursive:true});
      await cp(join(root,name),join(output,name));
    }
  }
}
for (const name of await readdir(root)) {
  if (name==='index.html' || name.endsWith('.mjs') || name.endsWith('.css')) await cp(join(root,name),join(output,name));
}
await Promise.all(sources.map(copyWebDirectory));
// Keep previously shared course bookmarks and asset URLs working on the original Pages site.
if (process.env.GITHUB_REPOSITORY?.toLowerCase() === 'actcooljason-droid/gaoyi-force-lab') {
  await cp(join(root,'scripts/legacy-entry.html'),join(output,'index.html'));
}
execFileSync(process.execPath,[join(root,'account/configure.mjs'),join(output,'account/config.mjs')]);
const revision=execFileSync('git',['-C',root,'rev-parse','HEAD'],{encoding:'utf8'}).trim();
await writeFile(join(output,'release.json'),JSON.stringify({revision})+'\n');
