/* Runs before the page is painted; CSP permits only this locally hosted script. */
(function(){
 var mode='system';try{var raw=JSON.parse(localStorage.getItem('fuelscope-settings')||'null');mode=raw&&raw.appearance||localStorage.getItem('fuelscope-color-mode')||'system';}catch(e){}
 var aliases={purple:'aurora',graphite:'dark',midnight:'dark',emerald:'forest','racing-green':'forest',ember:'sunset',pearl:'light','british-racing':'forest'};mode=aliases[mode]||mode;
 if(['light','dark','amoled','forest','arctic','sunset','aurora','velocity'].indexOf(mode)<0)mode=matchMedia('(prefers-color-scheme: dark)').matches?'dark':'light';
 document.documentElement.dataset.mode=mode;
 document.documentElement.dataset.animations=raw&&raw.animations===false?'off':'on';
 var colors={light:'#fcfdff',dark:'#0d1830',amoled:'#000000',forest:'#10201a',arctic:'#f6fcff',sunset:'#29151f',aurora:'#0d2530',velocity:'#211631'};
 document.documentElement.style.backgroundColor=colors[mode];
 var meta=document.querySelector('meta[name="theme-color"]');if(meta)meta.setAttribute('content',colors[mode]);
})();
