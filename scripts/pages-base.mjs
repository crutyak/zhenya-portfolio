import { readdir, readFile, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
const prefix = (process.env.PAGES_BASE || '').replace(/\/$/, '');
if (prefix) {
  if (!/^\/[a-zA-Z0-9_.-]+$/.test(prefix)) throw Error('Invalid Pages base path');
  async function walk(dir) {
    for (const file of await readdir(dir,{withFileTypes:true})) {
      const p=join(dir,file.name);
      if(file.isDirectory()) await walk(p);
      else if (/\.(?:html|css|js|mjs)$/.test(p)) {
        let s=await readFile(p,'utf8');
        // Adjust manually authored absolute asset paths and links for project Pages.
        s=s.replace(/(^|[\s"'\x60(=:])\/(design|assets|_astro)(?=\/)/g, '$1'+prefix+'/$2');
        s=s.replace(/(^|[\s"'\x60(=:])\/(cases\.html|portfolio-boot\.js|desktop-motion\.js|motion\.js|interactions\.css|site\.css|favicon-(?:32|48|180)\.png)(?=[?\s"'\x60#)]|$)/g,'$1'+prefix+'/$2');
        s=s.replace(/href=(["'])\/(?=\1|#)/g, 'href=$1'+prefix+'/');
        await writeFile(p,s);
      }
    }
  }
  await walk('dist');
}
