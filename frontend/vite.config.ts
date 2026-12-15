import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';
const builtAt=new Date().toISOString();
const revision=/^[a-f0-9]{7,40}$/i.test(process.env.CF_PAGES_COMMIT_SHA??'')?process.env.CF_PAGES_COMMIT_SHA!.slice(0,12):'local';
const release={id:`${revision}-${builtAt.replace(/\D/g,'')}`,builtAt,revision};
export default defineConfig(({mode})=>{
 const publicEnv=loadEnv(mode,process.cwd(),'VITE_');
 if(Object.keys(publicEnv).some(key=>key!=='VITE_API_BASE_URL'))throw new Error('Only VITE_API_BASE_URL is permitted as public frontend configuration. Keep credentials backend-only.');
 const android=mode==='android';
 return {
 build:{outDir:android?'dist-android':'dist'},
 envPrefix:'VITE_API_BASE_URL',
 define:{...(android?{'import.meta.env.VITE_API_BASE_URL':JSON.stringify('https://132.145.21.179')}:{}),__FUELSCOPE_RELEASE__:JSON.stringify(release)},
 plugins:[react(),android&&{
   name:'fuelscope-packaged-origin',
   transformIndexHtml(html){
     // Pages response headers are absent for bundled files. Keep the same asset policy.
     const policy="default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob: https://tile.openstreetmap.org https://tiles.openfreemap.org; connect-src 'self' https:; font-src 'self'; object-src 'none'; base-uri 'self'; form-action 'self'; worker-src 'self'";
     return html.replace('viewport-fit=cover','viewport-fit=contain').replace('<head>',`<head><meta http-equiv="Content-Security-Policy" content="${policy}">`);
   }
 },{name:'fuelscope-release',generateBundle(){this.emitFile({type:'asset',fileName:'release.json',source:JSON.stringify(release)});}}],
 server:{proxy:{'/api':'http://127.0.0.1:8000'}}
 };});
