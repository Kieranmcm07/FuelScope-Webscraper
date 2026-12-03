/* Runs before the page is painted; CSP permits only this locally hosted script. */
(function(){
 var mode='system';try{var raw=JSON.parse(localStorage.getItem('fuelscope-settings')||'null');mode=raw&&raw.appearance||localStorage.getItem('fuelscope-color-mode')||'system';}catch(e){}
 var aliases={purple:'aurora',graphite:'dark',midnight:'dark',emerald:'forest','racing-green':'forest',ember:'sunset'};mode=aliases[mode]||mode;
 if(['light','dark','amoled','forest','arctic','sunset','aurora'].indexOf(mode)<0)mode=matchMedia('(prefers-color-scheme: dark)').matches?'dark':'light';
 document.documentElement.dataset.mode=mode;
 var colors={light:'#fafbf9',dark:'#1b1f22',amoled:'#000000',forest:'#14231d',arctic:'#f4f8fa',sunset:'#22211e',aurora:'#1c2430'};
 document.documentElement.style.backgroundColor=colors[mode];
 var meta=document.querySelector('meta[name="theme-color"]');if(meta)meta.setAttribute('content',colors[mode]);
})();
