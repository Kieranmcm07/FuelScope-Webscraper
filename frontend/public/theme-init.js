/* Runs before the page is painted; CSP permits only this locally hosted script. */
(function(){
 var mode='system';try{var raw=JSON.parse(localStorage.getItem('fuelscope-settings')||'null');mode=raw&&raw.appearance||localStorage.getItem('fuelscope-color-mode')||'system';}catch(e){}
 var aliases={purple:'aurora',graphite:'dark',midnight:'dark',emerald:'forest','racing-green':'forest',ember:'sunset'};mode=aliases[mode]||mode;
 if(['light','dark','amoled','forest','arctic','sunset','aurora'].indexOf(mode)<0)mode=matchMedia('(prefers-color-scheme: dark)').matches?'dark':'light';
 document.documentElement.dataset.mode=mode;
 document.documentElement.dataset.animations=raw&&raw.animations===false?'off':'on';
 var colors={light:'#fbfcfe',dark:'#19212b',amoled:'#000000',forest:'#15201d',arctic:'#f6fbfd',sunset:'#241e2a',aurora:'#142037'};
 document.documentElement.style.backgroundColor=colors[mode];
 var meta=document.querySelector('meta[name="theme-color"]');if(meta)meta.setAttribute('content',colors[mode]);
})();
