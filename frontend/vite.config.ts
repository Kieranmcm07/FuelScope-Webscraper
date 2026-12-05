import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
const builtAt=new Date().toISOString();
const revision=/^[a-f0-9]{7,40}$/i.test(process.env.CF_PAGES_COMMIT_SHA??'')?process.env.CF_PAGES_COMMIT_SHA!.slice(0,12):'local';
const release={id:`${revision}-${builtAt.replace(/\D/g,'')}`,builtAt,revision};
export default defineConfig({
 define:{__FUELSCOPE_RELEASE__:JSON.stringify(release)},
 plugins:[react(),{name:'fuelscope-release',generateBundle(){this.emitFile({type:'asset',fileName:'release.json',source:JSON.stringify(release)});}}],
 server:{proxy:{'/api':'http://127.0.0.1:8000'}}
});
