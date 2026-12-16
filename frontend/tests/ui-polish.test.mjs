import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import {scrollSettingsSection,resultRows,exitOnce,PANEL_EXIT_MS} from '../src/uiInteractions.ts';
import {supportsHaptics} from '../src/haptics.ts';

test('Settings navigation scrolls and focuses its section without touching URL/history',()=>{
  const events=[],heading={tabIndex:0,focus:options=>events.push(['focus',options])};
  const root={closest:()=>null,querySelector:selector=>{assert.equal(selector,'#settings-audio');return {scrollIntoView:options=>events.push(['scroll',options]),querySelector:()=>heading};}};
  assert.equal(scrollSettingsSection(root,'audio',false),true);
  assert.deepEqual(events,[['scroll',{behavior:'smooth',block:'start'}],['focus',{preventScroll:true}]]);assert.equal(heading.tabIndex,-1);
  events.length=0;scrollSettingsSection(root,'audio',true);assert.equal(events[0][1].behavior,'instant');
  assert.equal(scrollSettingsSection({querySelector:()=>null},'missing',false),false);
});

test('only the featured station is omitted from rows; tied stations, order and source results stay intact',()=>{
  const rows=[{id:'a',price:140},{id:'b',price:140},{id:'c',price:145}];
  assert.deepEqual(resultRows(rows,'a'),[rows[1],rows[2]]);assert.equal(rows.length,3);
  assert.equal(resultRows(rows,null),rows);assert.deepEqual(resultRows(rows,'missing'),rows);
  assert.deepEqual(resultRows([rows[0]],'a'),[]);
});

test('overlay exits complete once, clear timers on unmount and close immediately with reduced motion',()=>{
  let done=0,next=0;const timers=new Map();const schedule=(fn,ms)=>{assert.equal(ms,PANEL_EXIT_MS);timers.set(++next,fn);return next;};const cancel=id=>timers.delete(id);
  const exit=exitOnce(()=>done++,PANEL_EXIT_MS,schedule,cancel);exit.start();exit.start();assert.equal(timers.size,1);assert.equal(done,0);
  timers.values().next().value();assert.equal(done,1);exit.dispose();assert.equal(timers.size,0);
  const discarded=exitOnce(()=>done++,PANEL_EXIT_MS,schedule,cancel);discarded.start();const stale=timers.values().next().value;discarded.dispose();stale();assert.equal(done,1);
  const immediate=exitOnce(()=>done++,0,schedule,cancel);immediate.start();immediate.start();assert.equal(done,2);
});

test('haptic capability needs actual touch support and vibration, independent of screen width',()=>{
  assert.equal(supportsHaptics({maxTouchPoints:0,vibrate(){}}),false);
  assert.equal(supportsHaptics({maxTouchPoints:5}),false);
  assert.equal(supportsHaptics({maxTouchPoints:1,vibrate(){}}),true);
  assert.equal(supportsHaptics({}),false);
});

test('Settings and milestones render accessible controls; unsupported Touch does not render',async()=>{
  // Server rendering checks markup only, not browser layout or physical devices.
  const {createServer}=await import('vite');
  const server=await createServer({configFile:false,envFile:false,root:fileURLToPath(new URL('..',import.meta.url)),esbuild:{jsx:'automatic'},optimizeDeps:{noDiscovery:true,entries:[]},server:{middlewareMode:true,hmr:false,watch:null}});
  try{
    const {renderToStaticMarkup}=await import('react-dom/server'),{createElement}=await import('react');
    const {default:Settings}=await server.ssrLoadModule('/src/components/SettingsPanel.tsx');
    const {defaults}=await server.ssrLoadModule('/src/settings.ts');
    const html=renderToStaticMarkup(createElement(Settings,{settings:defaults,onChange(){}}));
    assert.doesNotMatch(html,/href="#settings-/);assert.match(html,/type="button" aria-controls="settings-appearance" aria-current="location"/);
    assert.match(html,/data-destination="garage"/);assert.match(html,/data-destination="notifications"/);
    assert.doesNotMatch(html,/id="settings-haptics"|aria-controls="settings-haptics"/);assert.match(html,/id="settings-audio"/);
    assert.doesNotMatch(html,/Animation diagnostics|Audio diagnostics|Test button movement|Test icon movement/);assert.match(html,/Preview sound/);
    const {default:SmartSavings}=await server.ssrLoadModule('/src/components/SmartSavings.tsx');
    const savingsStations=[{id:'near',name:'Near',brand:'Independent',fuel:'E10',price:150,distance:1,latitude:55,longitude:-3,updated_at:null},{id:'cheap',name:'Cheaper',brand:'Independent',fuel:'E10',price:140,distance:3,latitude:55,longitude:-3,updated_at:null}];
    const savingsProps={fuel:'E10',onGarage(){},data:{stations:savingsStations,status:{mode:'demo',last_success:null,stale:true}}};
    const demoSavings=renderToStaticMarkup(createElement(SmartSavings,savingsProps));assert.doesNotMatch(demoSavings,/api=1/);assert.match(demoSavings,/not a measured driving route/);
    const liveSavings=renderToStaticMarkup(createElement(SmartSavings,{...savingsProps,data:{...savingsProps.data,status:{...savingsProps.data.status,mode:'live'}}}));assert.match(liveSavings,/api=1/);
    const {default:Compare}=await server.ssrLoadModule('/src/components/StationComparison.tsx');
    const comparisonData={...savingsProps.data,stations:savingsStations.map(s=>({...s,address:'Test road',postcode:'TEST',amenities:[],prices:[{fuel:'E10',price:s.price}],opening_times:{}}))};
    const comparison=renderToStaticMarkup(createElement(Compare,{data:comparisonData,fuel:'E10',saved:[],onSave(){},onSmart(){}}));
    assert.match(comparison,/75.00/);assert.match(comparison,/70.00/);assert.match(comparison,/5.00/);assert.match(comparison,/not a measured driving route/);assert.match(comparison,/Opening hours not supplied/);assert.doesNotMatch(comparison,/api=1|NaN|undefined/);
    const longName='LongRetailerNameWithoutSpaces'.repeat(6),longAddress='LongAddressWithoutSpaces'.repeat(8);
    const longData={...comparisonData,status:{...comparisonData.status,mode:'live'},stations:comparisonData.stations.map(s=>({...s,name:longName,address:longAddress}))};
    const longComparison=renderToStaticMarkup(createElement(Compare,{data:longData,fuel:'E10',saved:[],onSave(){},onSmart(){}}));
    assert.match(longComparison,/personal-panel comparison-panel/);assert.ok(longComparison.includes(longName));assert.ok(longComparison.includes(longAddress));
    assert.equal((longComparison.match(/>Directions<\/a>/g)??[]).length,2);assert.match(longComparison,/Open Smart Savings calculator/);assert.match(longComparison,/Remove .* from comparison/);
    assert.match(liveSavings,/personal-panel smart-savings-panel/);
    const {default:FilterPanel}=await server.ssrLoadModule('/src/components/StationFilters.tsx');
    const {emptyStationFilters}=await server.ssrLoadModule('/src/stationFilters.ts');
    const filters=renderToStaticMarkup(createElement(FilterPanel,{value:emptyStationFilters,onChange(){},stations:comparisonData.stations,available:false}));
    assert.match(filters,/Reset filters/);assert.match(filters,/National map clusters are not filtered/);assert.match(filters,/Open now/);
    assert.doesNotMatch(html,/Audio diagnostics|Resume attempts/);assert.match(html,/Apply sounds/);
    const {default:Disclosure}=await server.ssrLoadModule('/src/components/Disclosure.tsx');
    const opened=renderToStaticMarkup(createElement(Disclosure,{title:'Open section',defaultOpen:true},'Content'));
    assert.match(opened,/aria-expanded="true"/);assert.match(opened,/aria-hidden="false"/);
    const controlled=renderToStaticMarkup(createElement(Disclosure,{title:'Controlled section',open:false,defaultOpen:true},'Content'));
    assert.match(controlled,/aria-expanded="false"/);assert.match(controlled,/inert=""/);
    const fixed=renderToStaticMarkup(createElement(Disclosure,{title:'Email form',lockedOpen:true},'Content'));
    assert.doesNotMatch(fixed,/<button/);assert.match(fixed,/aria-hidden="false"/);

    const disclosure=renderToStaticMarkup(createElement(Disclosure,{title:'Savings Milestones'},createElement('button',null,'Child action')));
    assert.match(disclosure,/aria-expanded="false"/);assert.match(disclosure,/aria-hidden="true" inert=""/);assert.match(disclosure,/disclosure-chevron/);
    const {default:Planner}=await server.ssrLoadModule('/src/components/JourneyPlanner.tsx');
    const planner=renderToStaticMarkup(createElement(Planner,{fuel:'E10',litres:40,online:true,saved:[],onSave(){}}));
    assert.match(planner,/Departure town or postcode/);
    assert.match(planner,/Destination town or postcode/);
    assert.match(planner,/Use my current location/);
    assert.match(planner,/One-way road miles/);
    assert.match(planner,/Postcodes.io/);
    for(const title of ['Your journey','Clear journey','Your vehicle','Estimated journey cost','Compare fuel stops'])assert.ok(planner.includes(title));
    assert.match(planner,/aria-expanded="false"[^>]*>[^]*?Tank, refill and fuel price/);
    assert.doesNotMatch(planner,/NaN|undefined|maps\/dir|Estimated net saving/);
    const {default:Welcome}=await server.ssrLoadModule('/src/components/Welcome.tsx');
    const welcome=renderToStaticMarkup(createElement(Welcome,{onLocate(){},onSearch(){},onBrowse(){}}));
    assert.match(welcome,/Use my location/);assert.match(welcome,/Search town or postcode/);assert.match(welcome,/Browse the UK map/);
    const {default:Dashboard}=await server.ssrLoadModule('/src/components/UKDashboard.tsx');
    const dashboard=renderToStaticMarkup(createElement(Dashboard,{data:{mode:'live',last_success:null,fuels:{E10:{average:140,count:2}}}}));
    assert.match(dashboard,/Insufficient comparable records/);assert.match(dashboard,/No recorded national averages/);assert.doesNotMatch(dashboard,/NaN|undefined/);
    const trend={difference:-2.5,from:'2026-12-06T12:00:00Z',to:'2026-12-07T12:00:00Z',from_count:100,to_count:100};
    const trendData={mode:'live',last_success:null,fuels:{E10:{average:140,count:100,changes:{'24h':trend}}}};
    assert.doesNotMatch(renderToStaticMarkup(createElement(Dashboard,{data:trendData})),/-2.5p/,'old backend unverified trends must not be presented as comparable');
    trendData.fuels.E10.changes['24h']={...trend,coverage_verified:true};
    const verified=renderToStaticMarkup(createElement(Dashboard,{data:trendData}));assert.match(verified,/-2.5p/);assert.match(verified,/trend-down/);
    const {Comparison,Distribution}=await server.ssrLoadModule('/src/components/MarketBreakdown.tsx');
    const group={name:'Test & Sons',count:2,average:142,median:142,low:46.9,high:237.1,unusual:1};
    const market={retailers:[group],nations:[{...group,name:'Unknown'}],regions:[],first_band:140,bands:[1,0,1],median:142,below_average:1};
    const retailers=renderToStaticMarkup(createElement(Comparison,{market,average:140,retailer:true}));
    assert.match(retailers,/Small sample/);
    assert.match(retailers,/Test &amp; Sons/);
    assert.match(retailers,/\+2\.00p vs UK/);
    const regions=renderToStaticMarkup(createElement(Comparison,{market,average:140,retailer:false}));
    assert.match(regions,/Unknown region · 2 stations/);
    assert.match(regions,/Office for National Statistics/);
    const bands=renderToStaticMarkup(createElement(Distribution,{market,average:142,count:2,unusual:1}));
    assert.match(bands,/50\.0%/);
    assert.match(bands,/Below 140p/);
    const {default:MoreMenu,SectionLinks}=await server.ssrLoadModule('/src/components/MoreMenu.tsx');
    const garageStorage=globalThis.localStorage;
    try {
      const renderMenu=()=>renderToStaticMarkup(createElement(MoreMenu,{actions:{}}));
      globalThis.localStorage={getItem:()=>null};
      const menu=renderMenu();
      assert.doesNotMatch(menu,/more-vehicle/);
      assert.equal((menu.match(/<h2>/g)??[]).length,4);
      assert.deepEqual([...menu.matchAll(/data-destination="(\w+)"/g)].map(m=>m[1]),
        ['garage','journey','driving','calculator','ukprices','notifications','settings','about']);
      const related=['garage','ukprices','about'].map(section=>renderToStaticMarkup(createElement(SectionLinks,{section,open(){}}))).join('');
      assert.deepEqual([...related.matchAll(/data-destination="(\w+)"/g)].map(m=>m[1]),
        ['tracker','history','compare','welcome','sources','quiz']);
      const app=readFileSync(new URL('../src/App.tsx',import.meta.url),'utf8');
      assert.match(app,/setModal\('filters'\).*data-destination="filters"/);
      const vehicle={nickname:'Test & Co',makeModel:'',fuel:'E5',mpg:47,tank:52,refill:30};
      globalThis.localStorage={getItem:key=>key==='fuelscope-vehicle-v1'?JSON.stringify(vehicle):null};
      assert.match(renderMenu(),/Test &amp; Co.*Super unleaded · 47 UK MPG/);
      globalThis.localStorage={getItem:()=>JSON.stringify({version:2,selectedId:'b',vehicles:[
        {...vehicle,id:'a'},{...vehicle,id:'b',nickname:'Family car',fuel:'B7_STANDARD',mpg:51}]})};
      assert.match(renderMenu(),/Family car.*Diesel · 51 UK MPG/);
      assert.doesNotMatch(renderMenu(),/Test &amp; Co/);
      const icons=[...(renderMenu()+related).matchAll(/<button[^>]*><svg[^>]*class="lucide (lucide-[\w-]+)"[^>]*>(.*?)<\/svg>/g)];
      const css=readFileSync(new URL('../src/advanced.css',import.meta.url),'utf8');
      const hover=css.slice(css.indexOf('@media(hover:hover) and (pointer:fine)'),css.indexOf('@keyframes icon-route'));
      assert.equal(icons.length,14); // 8 primary and 6 related tools, Garage includes the vehicle
      for(const [,name] of icons)assert.ok(hover.includes('.'+name),name);
      const shapes=name=>[...icons.find(m=>m[1]===name)[2].matchAll(/<(path|circle)\b/g)].map(m=>m[1]);
      assert.deepEqual(shapes('lucide-arrow-down-up'),['path','path','path','path']);
      assert.deepEqual(shapes('lucide-compass'),['path','circle']);
      assert.match(hover,/lucide-arrow-down-up path:nth-child\(n\+3\).*--arrow-step:-/);
      assert.match(hover,/lucide-compass path.*animation:icon-compass/);
    } finally {globalThis.localStorage=garageStorage;}
    const {default:Overlay}=await server.ssrLoadModule('/src/components/Overlay.tsx');
    const overlay=renderToStaticMarkup(createElement(Overlay,{title:'Settings',onClose(){}},'Content'));
    assert.match(overlay,/<dialog[^>]*aria-labelledby=/);assert.match(overlay,/aria-label="Close panel"/);
    const {default:ClusterChoices}=await server.ssrLoadModule('/src/components/ClusterChoices.tsx');
    const stations=[{id:'test-bp',name:'Test BP',brand:'BP',price:144.9,distance:1.2,latitude:55,longitude:-3},{id:'test-esso',name:'Test Esso',brand:'Esso',price:142.9,distance:null,latitude:55,longitude:-3}];
    const choices=renderToStaticMarkup(createElement(ClusterChoices,{stations,count:2,demo:false,onSelect(){},onClose(){}}));
    assert.match(choices,/Choose a station/);assert.match(choices,/aria-label="Close panel"/);
    assert.match(choices,/1.2 miles straight-line/);assert.match(choices,/142.9/);assert.match(choices,/esso.svg/);assert.match(choices,/aria-label="BP"/);
    assert.ok(choices.indexOf('Test Esso')<choices.indexOf('Test BP'));assert.match(choices,/api=1/);
    const demoChoices=renderToStaticMarkup(createElement(ClusterChoices,{stations,count:2,demo:true,onSelect(){},onClose(){}}));assert.doesNotMatch(demoChoices,/api=1/);

  }finally{await server.close();}
});

test('wide panels are desktop-only and leave narrow overlays and the main shortcuts intact',()=>{
  const css=readFileSync(new URL('../src/styles.css',import.meta.url),'utf8');
  const sizes=css.slice(css.lastIndexOf('@media',css.indexOf('--panel-width')),css.indexOf('.more-menu {'));
  assert.match(sizes,/min-width:768px/);
  for(const panel of ['journey','ukprices','garage','tracker','compare','history','more'])assert.ok(sizes.includes('data-panel="'+panel+'"'));
  assert.doesNotMatch(sizes,/data-panel="settings"/);
  assert.match(css,/\.more-menu button \{[^}]*min-height:44px/);
  const app=readFileSync(new URL('../src/App.tsx',import.meta.url),'utf8');
  assert.match(app,/UKPriceBoard onTrends=\{openMarket\}/);
  assert.match(app,/onRefuel=\{id=>\{setRefuelVehicle\(id\);setModal\('tracker'\)/);
});

test('shared motion respects reduced motion and exit CSS matches the controller duration',()=>{
  const css=readFileSync(new URL('../src/motion.css',import.meta.url),'utf8');
  assert.ok(css.includes(`--exit-time:${PANEL_EXIT_MS}ms`));assert.match(css,/@media\(prefers-reduced-motion:reduce\)/);
  assert.match(css,/\.disclosure\[data-open=true\]>\.disclosure-body\{grid-template-rows:1fr/);
  assert.match(css,/@media\(hover:hover\) and \(pointer:fine\)/);
  // Ambient lighting is intentionally continuous; interaction animations stay finite.
  for(const [,name] of css.matchAll(/animation:([\w-]+)[^;}]*infinite/g))assert.ok(['ambient-flow','energy-travel','energy-settle'].includes(name),`Unexpected looping interaction: ${name}`);
});

test('PWA icons have correct local PNG dimensions and a separate maskable asset',()=>{
  const manifest=JSON.parse(readFileSync(new URL('../public/assets/manifest.webmanifest',import.meta.url),'utf8'));
  assert.equal(manifest.icons.find(i=>i.purpose==='maskable').src,'/assets/app-maskable-512.png');
  for(const [name,size] of [['app-192',192],['app-512',512],['app-maskable-512',512],['apple-touch-icon',180],['favicon-16',16],['favicon-32',32]]){
    const image=readFileSync(new URL(`../public/assets/${name}.png`,import.meta.url));assert.equal(image.subarray(1,4).toString(),'PNG');assert.equal(image.readUInt32BE(16),size);assert.equal(image.readUInt32BE(20),size);
  }
});
