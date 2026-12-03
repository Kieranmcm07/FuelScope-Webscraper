import {useState} from 'react';
import './CreatorLink.css';

export default function CreatorLink(){
 const [paused,setPaused]=useState(false);
 return <div className="creator-strip" data-paused={paused}><a className="creator-link" href="https://github.com/Kieranmcm07" target="_blank" rel="noopener noreferrer" aria-label="Made by Kieranmcm07. Visit my GitHub (opens in a new tab)" title="Made by Kieranmcm07 - GitHub">
  <svg className="creator-car" viewBox="0 0 64 32" width="88" height="40" fill="none" aria-hidden="true">
   <path className="creator-road" d="M3 28h10m9 0h10m9 0h10m9 0h10" stroke="currentColor" strokeWidth="1.5" opacity=".35"/>
   <g className="creator-body"><path d="m8 19 5-2 9-9h18l11 9 8 2v5H7z" fill="currentColor" fillOpacity=".17" stroke="currentColor" strokeWidth="1.7" strokeLinejoin="round"/>
   <path d="m19 16 6-6h12l8 6H19Zm14-6v6" stroke="currentColor" strokeWidth="1.4" strokeLinejoin="round"/>
   <path d="M51 19h5M10 20h3" stroke="currentColor" strokeWidth="2" strokeLinecap="round"/>
   <circle cx="18" cy="23" r="4" fill="var(--surface)" stroke="currentColor" strokeWidth="2"/><circle cx="48" cy="23" r="4" fill="var(--surface)" stroke="currentColor" strokeWidth="2"/>
   <circle cx="18" cy="23" r="1" fill="currentColor"/><circle cx="48" cy="23" r="1" fill="currentColor"/></g>
  </svg>
  <span className="creator-copy"><small>Made by <span> / GitHub</span></small><strong aria-hidden="true">{'Kieranmcm07'.split('').map((letter,index)=><span key={index} style={{animationDelay:`${index*.055}s`}}>{letter}</span>)}</strong></span>
 </a><button className="creator-pause" onClick={()=>setPaused(v=>!v)} aria-label={paused?'Play creator animation':'Pause creator animation'} aria-pressed={paused} title={paused?'Play animation':'Pause animation'}><svg viewBox="0 0 20 20" width="14" height="14" fill="currentColor" aria-hidden="true">{paused?<path d="m6 3 11 7-11 7z"/>:<path d="M5 4h3v12H5zm7 0h3v12h-3z"/>}</svg></button></div>;
}
