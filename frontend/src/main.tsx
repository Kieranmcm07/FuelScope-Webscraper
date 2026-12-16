import React from 'react';
import {recoverPersonalImport} from './personalRecovery';
import ReactDOM from 'react-dom/client';
import App from './App';
import 'leaflet/dist/leaflet.css';
import './styles.css';
import './themes.css';
import './premium.css';
import './mobile.css';
import './personal.css';
import './motion.css';
import './advanced.css';
import './header.css';

class ErrorBoundary extends React.Component<{ children: React.ReactNode }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() { return { failed: true }; }
  render() { return this.state.failed ? <main className="fatal"><h1>Something went wrong</h1><p>Your favourites are still stored in this browser.</p><button onClick={() => window.location.reload()}>Reload FuelScope</button></main> : this.props.children; }
}
let recoveryFailed=false;
try{recoverPersonalImport();}catch{recoveryFailed=true;}
function render(){
  ReactDOM.createRoot(document.getElementById('root')!).render(<React.StrictMode>{recoveryFailed?<main className="fatal"><h1>Personal data recovery needs attention</h1><p>A previous import could not be restored. Free some browser storage, then retry. Do not clear FuelScope site data before saving a copy.</p><button onClick={()=>window.location.reload()}>Retry recovery</button></main>:<ErrorBoundary><App /></ErrorBoundary>}</React.StrictMode>);
}
if(import.meta.env.MODE==='android'){
  void import('./android').then(module=>module.startAndroid()).catch(()=>{
    // Keep manual entry and local records available if the native bridge is unavailable.
  }).finally(render);
}else render();

// Production-only, network-first navigation. The worker never caches fuel API data.
if (import.meta.env.MODE!=='android' && import.meta.env.PROD && 'serviceWorker' in navigator) {
  window.addEventListener('load', () => { void navigator.serviceWorker.register('/sw.js',{updateViaCache:'none'}).catch(() => {}); });
}
