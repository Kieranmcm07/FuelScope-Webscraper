import {readStationLink} from './stationInsights';
import {priceWarning} from './types';
import Disclosure from './components/Disclosure';
import {usableDeviceFix,changedDeviceFix,type DeviceFix} from './deviceFix';
import {readDrivingPreferences,saveDrivingPreferences,drivingQuery,sameDrivingArea} from './drivingMode';
import {readStationFilters,saveStationFilters,cleanStationFilters,filteredResults,filterCount} from './stationFilters';
import {collectionLabel} from './collectionLabel';
import {installAmbientVisibility} from './ambientMotion';
import {release,claimReleaseUpdate} from './release';
import { lazy, memo, Suspense, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { ArrowDownUp, Bookmark, Calculator as CalculatorIcon, ChevronRight, Database, Fuel as FuelIcon, LocateFixed, MapPin, MoreHorizontal, Search, TrendingDown, X, Settings, Bell, Info, Navigation, Mail, CarFront, Receipt, Gauge, Route } from 'lucide-react';
import {installTouchFeedback} from './touchFeedback';
import {usePanelNavigation} from './usePanelNavigation';
import Toast from './components/Toast';
import {subscribeRefresh,reuseRecords,olderSnapshot,compatibleViewport} from './refresh';
import EmailAction from './components/EmailAction';
const EmailAlerts=lazy(()=>import('./components/EmailAlerts'));
import {acceptsResult,activateComparison,comparisonScope,commitComparison,transitionComparison,claimPriceEvent,newerSnapshot,type Comparison,type Activation} from './comparisons';
import StationMap from './components/StationMap';
import {directionsUrl,cheapestEligible} from './recommendations';
import {readFilters,stationRequest,ukViewport,type Filters} from './searchState';
import BottomSheet from './components/BottomSheet';
import ToolbarDrive from './components/ToolbarDrive';
import CreatorLink from './components/CreatorLink';
import {beginRange,finishRange,numberStepFeedback} from './formFeedback';
import {resultRows} from './uiInteractions';
import {haptic} from './haptics';
import {useMobileViewport} from './useMobileViewport';
import Overlay from './components/Overlay';
import RetailerLogo from './components/RetailerLogo';
const StationDetails=lazy(()=>import('./components/StationDetails'));
const Calculator=lazy(()=>import('./components/Calculator'));
const StationFiltersPanel=lazy(()=>import('./components/StationFilters'));
const StationComparison=lazy(()=>import('./components/StationComparison'));
const JourneyPlanner=lazy(()=>import('./components/JourneyPlanner'));
const DrivingMode=lazy(()=>import('./components/DrivingMode'));
const MyGarage=lazy(()=>import('./components/MyGarage'));
const SavingsTracker=lazy(()=>import('./components/SavingsTracker'));
const FuelQuiz=lazy(()=>import('./components/FuelQuiz'));
const Sources=lazy(()=>import('./components/Sources'));
import UKPriceBoard from './components/UKPriceBoard';
import Welcome from './components/Welcome';
import {offerWelcome} from './welcome';
import CheapestNearby from './components/CheapestNearby';
const SettingsPanel=lazy(()=>import('./components/SettingsPanel'));
const About=lazy(()=>import('./components/About'));
const NotificationsPanel=lazy(()=>import('./components/NotificationsPanel'));
const AlertEditor=lazy(()=>import('./components/NotificationsPanel').then(m=>({default:m.AlertEditor})));
import { readSettings, saveSettings, effectiveAppearance, type UserSettings } from './settings';
import { configureSound, installAudioLifecycle, unlockSound, playSound, interactionSound } from './sounds';
import { alertTransition, readAlerts, readNotices, consolidateNotices, type Notice, type NoticeKind, type PriceAlert } from './notifications';
import { deviceArea, readArea, rememberArea } from './preferences';
import { api, dateTime, formatPrice, fuelName, licenceUrl, type Fuel, type Location, type Results, type Station, type Status, type Viewport } from './types';
const PriceChart = lazy(() => import('./components/PriceChart'));
type Modal = 'welcome' | 'details' | 'history' | 'calculator' | 'sources' | 'more' | 'settings' | 'notifications' | 'about' | 'ukprices' | 'email' | 'garage' | 'tracker' | 'quiz' | 'filters' | 'compare' | 'journey' | 'driving' | null;
const noStations: Station[] = [];
function getSaved(): string[] {
  try { const v: unknown = JSON.parse(localStorage.getItem('fuelscope-favourites') || '[]'); return Array.isArray(v) ? v.filter((s): s is string => typeof s === 'string').slice(0,100) : []; } catch { return []; }
}

export default function App() {
  useMobileViewport();
  const [stationFilters,setStationFilters]=useState(readStationFilters);
  const changeStationFilters=(value:typeof stationFilters)=>{const next=cleanStationFilters(value);setStationFilters(next);saveStationFilters(next);};
  useEffect(()=>installAudioLifecycle(),[]);
  useEffect(()=>installAmbientVisibility(),[]);
  useEffect(()=>{const root=document.querySelector<HTMLElement>('.app-shell');if(root)return installTouchFeedback(root);},[]);
  const [calculatorSmart,setCalculatorSmart]=useState(false);
  const [refuelVehicle,setRefuelVehicle]=useState<string|null>(null);
  const [searchRequest,setSearchRequest]=useState(0);
  const [view, setView] = useState<'search' | 'saved'>('search');
  const panels=usePanelNavigation<Exclude<Modal,null>>();
  const modal=panels.panel,setModal=panels.open;
  const openMarket=useCallback(()=>setModal('ukprices'),[setModal]);
  const welcomeChecked=useRef(false),focusSearch=useRef(false);
  useEffect(()=>{if(welcomeChecked.current)return;welcomeChecked.current=true;try{if(offerWelcome(localStorage,window.location.search))setModal('welcome');}catch{/* Browsing remains available without storage. */}},[setModal]);
  useEffect(()=>{if(modal||!focusSearch.current)return;focusSearch.current=false;const frame=requestAnimationFrame(()=>searchInput.current?.focus());return()=>cancelAnimationFrame(frame);},[modal]);
  const [location, setLocation] = useState<Location | null>(readArea);
  const [settings, setSettings] = useState(readSettings);
  const [systemDark,setSystemDark] = useState(()=>matchMedia('(prefers-color-scheme: dark)').matches);
  const mode=effectiveAppearance(settings.appearance,systemDark);
  const mapStyle=settings.mapStyle==='auto'?((mode==='light'||mode==='arctic')?'light':mode==='amoled'?'amoled':'dark'):settings.mapStyle;
  const cartoKey='';
  const [notices,setNoticeState]=useState<Notice[]>(readNotices);
  const noticeRef=useRef(notices);noticeRef.current=notices;
  const setNotices=useCallback((update:Notice[]|((old:Notice[])=>Notice[]))=>{let old=noticeRef.current;try{localStorage.getItem('fuelscope-notifications');old=readNotices();}catch{/* Memory-only activity. */}const next=consolidateNotices(typeof update==='function'?update(old):update);try{localStorage.setItem('fuelscope-notifications',JSON.stringify(next));}catch{/* Memory-only activity. */}noticeRef.current=next;setNoticeState(next);},[]);
  const [localAlerts,setLocalAlerts]=useState(()=>{
    try{const flags=JSON.parse(localStorage.getItem('fuelscope-local-alerts')||'{}');return {area:flags.area!==false,saved:flags.saved!==false};}
    catch{return {area:true,saved:true};}
  });
  const localFlags=useRef(localAlerts);localFlags.current=localAlerts;
  function toggleLocal(key:'area'|'saved'){
    const next={...localAlerts,[key]:!localAlerts[key]};
    setLocalAlerts(next);
    try{localStorage.setItem('fuelscope-local-alerts',JSON.stringify(next));}catch{setStorageError('Alert preferences will last for this session only.');}
  }
  const [alerts,setAlerts]=useState<PriceAlert[]>(readAlerts);
  const alertRef=useRef(alerts); alertRef.current=alerts;
  const [toast,setToast]=useState<Notice|null>(null);
  const [fillLitres,setFillLitres]=useState(settings.litres);
  const lastNotice=useRef({key:'',time:0});
  const notify=useCallback((title:string,message:string,sound=false,kind:NoticeKind='info',details:Partial<Notice>={})=>{
    const key=title+message;if(lastNotice.current.key===key&&Date.now()-lastNotice.current.time<5000)return;lastNotice.current={key,time:Date.now()};
    const notice:Notice={id:crypto.randomUUID(),title,message,created:new Date().toISOString(),read:false,kind,category:'app',...details};
    setNotices(prev=>[notice,...prev].slice(0,50));setToast(notice);if(sound)playSound(kind==='error'?'error':kind==='success'?'confirmation':kind==='warning'?'warning':'notification');
  },[]);
  const [locating, setLocating] = useState(false);
  const [drivingFresh,setDrivingFresh]=useState(false);
  const [drivingPreferences,setDrivingPreferences]=useState(readDrivingPreferences);
  const updateDrivingPreferences=(p:typeof drivingPreferences)=>{setDrivingPreferences(p);saveDrivingPreferences(p);};
  const [status, setStatus] = useState<Status>();
  const [connectionError, setConnectionError] = useState('');
  const [online,setOnline]=useState(navigator.onLine);
  const searchInput = useRef<HTMLInputElement>(null);
  const list = useRef<HTMLDivElement>(null);
  const geoRequest = useRef(0);
  const deviceFix=useRef<DeviceFix|null>(null),geoBusy=useRef<number|null>(null);
  const [query, setQuery] = useState('');
  const [places, setPlaces] = useState<Location[]>([]);
  const [searching, setSearching] = useState(false);
  const [searchError, setSearchError] = useState('');
  const [initialFilters]=useState(readFilters);
  const [incoming]=useState(()=>window.location.hash.startsWith('#email-')?null:readStationLink(window.location.search));
  const [fuel, setFuel] = useState<Fuel>(incoming?.fuel??initialFilters.fuel);
  const [lookup,setLookup]=useState<{id:string;fuel:Fuel;message:string;collected?:string|null}|null>(null);
  const [radius, setRadius] = useState(initialFilters.radius);
  const [sort, setSort] = useState<Filters['sort']>(initialFilters.sort);
  const [viewport,setViewport]=useState<Viewport>(ukViewport);
  const [emailTarget,setEmailTarget]=useState<Station|null>(null);
  const openEmail=useCallback((target:Station)=>{setEmailTarget(target);setModal('email');},[setModal]);
  const [markerStation,setMarkerStation]=useState<Station|null>(null);
  const geoDenied=useRef(false);
  const [response,setResponse]=useState<{key:string;result:Results}|null>(null);
  const requestSequence=useRef(0);
  const responseRef=useRef(response);responseRef.current=response;
  const deviceComparisons=useRef<Record<string,Comparison>>({});
  const comparisonSeen=useRef(new Map<string,number>());
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [selected, setSelected] = useState<string | null>(null);
  const [saved, setSaved] = useState<string[]>(getSaved);
  const [savedOptions,setSavedOptions]=useState<Station[]>([]);
  const [storageError, setStorageError] = useState('');
  const [reload, setReload] = useState(0);
  const searchController = useRef<AbortController | null>(null);
  const comparisonActivation = useRef<Activation|undefined>(undefined);
  const isSaved = view === 'saved';
  const actions=useRef({toggleSaved,openEmail,selectStation:(id:string)=>{setSelected(id);setModal('details');}});actions.current={toggleSaved,openEmail,selectStation:(id:string)=>{setSelected(id);setModal('details');}};
  const mapCallbacks=useRef({locate,reset:()=>chooseArea(null)});mapCallbacks.current={locate,reset:()=>chooseArea(null)};
  const mapLocate=useCallback(()=>{void mapCallbacks.current.locate();},[]),mapReset=useCallback(()=>mapCallbacks.current.reset(),[]);
  const rowSave=useCallback((id:string)=>actions.current.toggleSaved(id),[]),rowSelect=useCallback((id:string)=>actions.current.selectStation(id),[]),rowEmail=useCallback((s:Station)=>actions.current.openEmail(responseRef.current?.result.stations.find(next=>next.id===s.id&&next.fuel===s.fuel)??s),[]);
  const savedFilter = isSaved ? saved.join(',') : null;
  const demo = status?.mode === 'demo';
  const requestKey=modal==='driving'?drivingQuery(stationRequest(location,{fuel,radius:drivingPreferences.radius,sort:drivingPreferences.sort==='distance'?'distance':'price'},savedFilter,viewport),response):stationRequest(location,{fuel,radius,sort},savedFilter,viewport);
  const activeRequest=useRef(requestKey);activeRequest.current=requestKey;
  const rawData=response&&(compatibleViewport(response.key,requestKey)||modal==='driving'&&sameDrivingArea(response.key,requestKey))?response.result:null;
  const filtersAvailable=(!!location||isSaved)&&!rawData?.listing_limited;
  const activeFilters=filterCount(stationFilters);
  // Keep time-sensitive opening checks current without rebuilding the filtered
  // map for every status-only update. Never memoise snapshot metadata here.
  const filtersEnabled=filtersAvailable&&activeFilters>0;
  const filtered=useMemo(()=>{
    if(!filtersEnabled||!rawData)return null;
    const result=filteredResults(rawData,stationFilters,saved)!;
    return {stations:result.stations,count:result.count,average:result.average,cheapest:result.cheapest,clusters:undefined};
  },[filtersEnabled,rawData?.stations,stationFilters,stationFilters.savedOnly?saved:null,stationFilters.openNow?reload:0]);
  const data=useMemo(()=>rawData&&filtered?{...rawData,...filtered}:rawData,[rawData,filtered]);
  const movingView=!!rawData&&response?.key!==requestKey;
  const station = data?.stations.find(s => s.id === selected && s.fuel===fuel) || (markerStation?.id===selected&&markerStation.fuel===fuel?markerStation:null);
  const historyStation = station || data?.stations[0] || null;
  useEffect(()=>{if(!modal)setSelected(null);},[modal]);
  const selectStation = useCallback((id: string, record?:Station) => { setSelected(id); if(record)setMarkerStation(record);setModal('details'); }, [setModal]);
  useEffect(()=>{try{localStorage.setItem('fuelscope-filters',JSON.stringify({fuel,radius,sort}));}catch{/* Session filters still work. */}},[fuel,radius,sort]);

  useEffect(()=>{const update=()=>{setOnline(navigator.onLine);};window.addEventListener('online',update);window.addEventListener('offline',update);return()=>{window.removeEventListener('online',update);window.removeEventListener('offline',update);};},[]);
  useEffect(()=>{const media=matchMedia('(prefers-color-scheme: dark)');const change=()=>setSystemDark(media.matches);media.addEventListener('change',change);return()=>media.removeEventListener('change',change);},[]);
  useEffect(()=>{document.documentElement.dataset.animations=settings.animations?'on':'off';document.dispatchEvent(new Event('fuelscope-motion-change'));},[settings.animations]);
  useEffect(()=>{configureSound(settings.sound,settings.volume,settings.startupSound,settings.interactionSounds,settings.notificationSounds);},[settings.sound,settings.volume,settings.startupSound,settings.interactionSounds,settings.notificationSounds]);
  useEffect(()=>{const sync=(event:StorageEvent)=>{if(event.key==='fuelscope-alerts')setAlerts(readAlerts());if(event.key==='fuelscope-notifications')setNoticeState(readNotices());if(event.key==='fuelscope-favourites')setSaved(getSaved());};addEventListener('storage',sync);return()=>removeEventListener('storage',sync);},[]);
  useEffect(()=>{try{localStorage.setItem('fuelscope-alerts',JSON.stringify(alerts));}catch{/* In-memory alerts still work. */}},[alerts]);

  const alertKey=alerts.map(a=>`${a.id}:${a.threshold}:${a.paused}`).join('|'), savedKey=saved.join(',');
  useEffect(()=>{if(modal!=='notifications')return;const ctrl=new AbortController();
    if(!saved.length){setSavedOptions([]);return;}
    void Promise.allSettled((['E10','E5','B7_STANDARD'] as Fuel[]).map(f=>api<Results>('/stations?'+new URLSearchParams({fuel:f,ids:saved.join(',')}),ctrl.signal))).then(results=>{if(ctrl.signal.aborted)return;const all=new Map<string,Station>();for(const result of results)if(result.status==='fulfilled')for(const station of result.value.stations)all.set(station.id,station);setSavedOptions([...all.values()].sort((a,b)=>a.name.localeCompare(b.name)));});return()=>ctrl.abort();
  },[modal,savedKey,reload]);
  useEffect(()=>{
    if(status?.mode!=='live'||(!alertKey&&!savedKey)||document.hidden)return;
    const controller=new AbortController();
    async function checkAlerts(){
      let source=alertRef.current;try{if(localStorage.getItem('fuelscope-alerts'))source=readAlerts();}catch{/* In-memory rules remain usable. */}
      const currentRules=source.filter(a=>!a.paused&&saved.includes(a.stationId)), updates=new Map<string,PriceAlert>(), messages:{text:string;stationId:string;brand:string;fuel:Fuel;eventId:string;drop?:boolean;target?:boolean}[]=[];
      let watchChanged=false;let watched:Record<string,{price:number;stamp:number}>={};try{watched=JSON.parse(localStorage.getItem('fuelscope-watched-prices-v2')||'{}');}catch{/* First observation. */}
      for(const f of (saved.length?['E10','E5','B7_STANDARD'] as Fuel[]:[...new Set(currentRules.map(a=>a.fuel))])){
        const rules=currentRules.filter(a=>a.fuel===f);
        const params=new URLSearchParams({fuel:f,sort:'price',ids:saved.join(',')});
        try {
          const result=await api<Results>('/stations?'+params,controller.signal);
          if(controller.signal.aborted)return;
          if(result.status.mode!=='live'||result.status.stale||!result.status.last_success)continue;
          for(const rule of rules){const found=result.stations.find(s=>s.id===rule.stationId);if(!found||!newerSnapshot(watched[`${found.id}:${f}`],result.status.last_success))continue;
            const baseline=watched[`${found.id}:${f}`];
            const next=alertTransition(rule,found.price);updates.set(rule.id,next.rule);
            if(baseline&&next.notify)messages.push({text:`${found.name}: ${formatPrice(found.price)}p/l ${fuelName[f]}. Retailer updated ${dateTime(found.updated_at)}.${found.price_warning?' '+priceWarning:''}`,stationId:found.id,brand:found.brand,fuel:f,eventId:JSON.stringify(['station',found.id,f,result.status.last_success]),target:true});
          }
          for(const found of result.stations){const key=`${found.id}:${f}`,old=watched[key];if(!newerSnapshot(old,result.status.last_success))continue;if(localFlags.current.saved&&old&&old.price!==found.price&&!messages.some(m=>m.stationId===found.id&&m.fuel===f))messages.push({text:`${found.name}: ${formatPrice(old.price)} to ${formatPrice(found.price)}p/l ${fuelName[f]}. Retailer updated ${dateTime(found.updated_at)}.${found.price_warning?' '+priceWarning:''}`,stationId:found.id,brand:found.brand,fuel:f,eventId:JSON.stringify(['station',found.id,f,result.status.last_success]),drop:found.price<old.price});watched[key]={price:found.price,stamp:Date.parse(result.status.last_success)};watchChanged=true;}
        }catch{/* A failed poll never creates a price alert. */}
      }
      if(!controller.signal.aborted&&watchChanged){try{localStorage.setItem('fuelscope-watched-prices-v2',JSON.stringify(Object.fromEntries(Object.entries(watched).filter(([key])=>saved.some(id=>key.startsWith(id+':'))))));}catch{return;/* Never notify against a baseline we could not persist. */}const merged=source.map(a=>updates.get(a.id)??a);try{localStorage.setItem('fuelscope-alerts',JSON.stringify(merged));}catch{/* Session-only rules. */}alertRef.current=merged;setAlerts(merged);for(const message of messages){if(!claimPriceEvent(localStorage,message.eventId))continue;notify(message.target?'Target price reached':message.drop?'Saved station price drop':'Saved station price update',message.text,false,'info',{category:'prices',stationId:message.stationId,brand:message.brand,fuel:message.fuel,eventId:message.eventId});playSound(message.drop?'drop':'notification');}}
    }
    if(navigator.locks)void navigator.locks.request('fuelscope-notification-state',{ifAvailable:true},async lock=>{if(lock)await checkAlerts();}).catch(()=>{});return()=>controller.abort();
  },[reload,alertKey,savedKey,status?.mode,notify]);
  const serviceNotice=useRef({state:'',count:0,announced:false});
  useEffect(()=>{if(status?.mode!=='live'||!status.last_success||!navigator.locks)return;const tag=status.stale?'delayed':'current',prev=serviceNotice.current;prev.count=prev.state===tag?prev.count+1:1;prev.state=tag;if(prev.count<2)return;
    void navigator.locks.request('fuelscope-notification-state',()=>{try{const old=localStorage.getItem('fuelscope-service-state-v2');if(old===tag)return;localStorage.setItem('fuelscope-service-state-v2',tag);if(tag==='delayed')notify('Price collection delayed','Previous valid prices remain available. See Data & sources for collection details.',false,'warning',{category:'service',action:'sources'});else if(old==='delayed'){notify('Collection recovered','A fresh FuelScope snapshot is available.',false,'success',{category:'service',action:'sources'});playSound('recovery');}}catch{/* Do not repeat service alerts without persistence. */}});
  },[status?.stale,reload,notify]);
  useEffect(()=>{if(document.hidden)return;const ctrl=new AbortController();void fetch('/release.json',{signal:ctrl.signal,cache:'no-store'}).then(r=>r.ok?r.json():null).then(r=>{if(ctrl.signal.aborted)return;try{if(claimReleaseUpdate(r,release,localStorage)){notify('FuelScope update available','Refresh the page when convenient to load the latest interface.',false,'info',{category:'app',action:'reload'});playSound('update');}}catch{/* Optional update information. */}}).catch(()=>{});return()=>ctrl.abort();},[reload,notify]);
  function updateSettings(next:UserSettings){setSettings(next);setFillLitres(next.litres);if(!saveSettings(next))setStorageError('Settings will last for this session only because browser storage is unavailable.');}
  function addAlert(rule:PriceAlert){setAlerts(prev=>{const existing=prev.find(a=>a.id===rule.id);return [...prev.filter(a=>a.id!==rule.id),existing?.threshold===rule.threshold?{...existing,paused:rule.paused??existing.paused}:rule].slice(-30);});notify('Price alert set',`${rule.stationName}: below ${rule.threshold}p/l ${fuelName[rule.fuel]}. Checks while FuelScope is open.`,false,'success');playSound('confirmation');}
  useLayoutEffect(() => {
    document.documentElement.dataset.mode = mode;
    const colour=getComputedStyle(document.documentElement).getPropertyValue('--surface').trim();
    document.documentElement.style.backgroundColor=colour;
    document.querySelector('meta[name="theme-color"]')?.setAttribute('content',colour);
  }, [mode]);
  useEffect(() => {
    const ctrl = new AbortController();
    const key=requestKey,sequence=++requestSequence.current;
    const activation=activateComparison(comparisonActivation.current,key+'|'+location?.source);
    comparisonActivation.current=activation;
    const quiet=!activation.accepted;
    if(quiet)setLoading(true);
    setError('');
    api<Results>(key, ctrl.signal).then(r => {
      if(ctrl.signal.aborted||sequence!==requestSequence.current||!acceptsResult(key,activeRequest.current,fuel,r))return;
      setConnectionError('');
      const previous=responseRef.current&&compatibleViewport(responseRef.current.key,key)?responseRef.current.result:undefined;
      if(olderSnapshot(previous?.status.last_success,r.status.last_success))return;
      const result={...r,stations:reuseRecords(previous?.stations,r.stations),clusters:r.clusters?reuseRecords(previous?.clusters,r.clusters):undefined};
      responseRef.current={key,result};setResponse(responseRef.current);setStatus(old=>olderSnapshot(old?.last_success,r.status.last_success)?old:r.status);
      if(location&&!isSaved&&modal!=='driving'&&navigator.locks)void navigator.locks.request('fuelscope-notification-state',()=>{
        if(ctrl.signal.aborted||activeRequest.current!==key||document.hidden)return;
        const scope=comparisonScope(location,radius,fuel),stamp=Date.parse(r.status.last_success||'');
        if(r.status.mode!=='live'||r.status.stale||!Number.isFinite(stamp))return;
        if((comparisonSeen.current.get(scope)??-Infinity)>=stamp){activation.accepted=true;return;}
        comparisonSeen.current.set(scope,stamp);
        let event:null|{id:string;monthly:boolean}=null;
        if(location.source==='device'){
          const change=transitionComparison(deviceComparisons.current[scope],scope,r,quiet);
          if(change){deviceComparisons.current[scope]=change.next;if(change.event){const id=JSON.stringify(['device',fuel,r.cheapest?.id,change.next.stamp,change.next.price]);if(claimPriceEvent(localStorage,id))event={id,monthly:false};}}
        }else event=commitComparison(localStorage,scope,r,quiet);
        if(r.status.mode==='live'&&!r.status.stale&&r.status.last_success)activation.accepted=true;
        if(localFlags.current.area&&event&&r.cheapest){notify(event.monthly?'New recorded 30-day area low':'New cheapest price in your search area',`${r.cheapest.name}: ${formatPrice(r.cheapest.price)}p/l ${fuelName[fuel]}. ${r.cheapest.price_warning?priceWarning+' ':''}${event.monthly?'Lower than all recorded eligible minima in this area over 30 days.':'A newer collection contains a lower price for the same search area and fuel.'}`,false,'success',{category:'prices',stationId:r.cheapest.id,brand:r.cheapest.brand,fuel,eventId:event.id});playSound('drop');}
      }).catch(()=>{/* Storage or coordination unavailable: suppress alerts. */}); /* Preserve selection; a separate cached lookup refreshes off-list details. */
    }).catch(e => {
      if(ctrl.signal.aborted||sequence!==requestSequence.current)return;
      setError(e.message);
      // Successful result payloads already carry collector status.
      if(navigator.onLine)void api<Status>('/status',ctrl.signal).then(s=>{
        if(ctrl.signal.aborted||sequence!==requestSequence.current)return;
        setStatus(old=>olderSnapshot(old?.last_success,s.last_success)?old:s);
        setConnectionError('');
      }).catch(error=>{if(!ctrl.signal.aborted&&sequence===requestSequence.current)setConnectionError(error.message);});
    })
      .finally(() => { if (!ctrl.signal.aborted&&sequence===requestSequence.current) setLoading(false); });
    return () => ctrl.abort();
  }, [requestKey,location?.source,reload,notify]);
  useEffect(()=>subscribeRefresh(()=>setReload(v=>v+1)),[]);
  // Resolve station links through the same cancellable lookup as map selections.
  useEffect(()=>{
    if(!incoming)return;
    let active=true;
    queueMicrotask(()=>{if(active)selectStation(incoming.id);});
    return()=>{active=false;};
  },[incoming,selectStation]);
  const inResults=data?.stations.find(s=>s.id===selected&&s.fuel===fuel);
  const localSelection=!!inResults;
  useEffect(()=>{
    if(!selected||localSelection)return;
    const ctrl=new AbortController();
    const pending={id:selected,fuel};
    setLookup({...pending,message:'Loading station…'});
    void api<Results>('/stations?'+new URLSearchParams({ids:selected,fuel}),ctrl.signal).then(r=>{
      if(ctrl.signal.aborted)return;
      const found=r.stations.find(s=>s.id===selected&&s.fuel===fuel);
      setMarkerStation(found??null);
      setLookup({...pending,message:found?'':'No eligible price for this station and fuel.',collected:r.status.last_success});
    }).catch(()=>{if(!ctrl.signal.aborted)setLookup({...pending,message:'Station data unavailable. Please try again later.'});});
    return()=>ctrl.abort();
  },[selected,fuel,reload,localSelection]);
  useEffect(()=>{if(inResults)setMarkerStation(inResults);},[inResults]);
  const detailLookup=lookup?.id===selected&&lookup?.fuel===fuel?lookup:null;

  useEffect(() => () => { searchController.current?.abort(); geoRequest.current++; }, []);
  useEffect(() => {
    const row = list.current?.querySelector<HTMLElement>('[data-selected="true"]');
    if(row&&list.current){const scroll=document.documentElement.dataset.mobile==='true'?list.current.closest<HTMLElement>('.sheet-body')??list.current:list.current;scroll.scrollTo({top:scroll.scrollTop+row.getBoundingClientRect().top-scroll.getBoundingClientRect().top,behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'instant':'smooth'});}
  }, [selected]);

  function chooseArea(area: Location | null) {
    if(modal==='driving')setDrivingFresh(true);
    if(area){setView('search');setSearchRequest(n=>n+1);}
    geoRequest.current++; if(document.documentElement.dataset.mobile==='true')searchInput.current?.blur(); setLocating(false); setLocation(area); setSearchError(''); setPlaces([]); setQuery(''); setSelected(null);
    if (!rememberArea(area)) setStorageError('Your search area will last for this session only because browser storage is unavailable.');
  }
  async function locate() {
    if(geoBusy.current===geoRequest.current)return;
    const request = ++geoRequest.current;geoBusy.current=request;
    setLocating(true); setSearchError('');
    try{const permission=await navigator.permissions?.query({name:'geolocation'});if(permission){geoDenied.current=permission.state==='denied';}}catch{/* Older browsers use the session denial guard. */}
    if(request!==geoRequest.current)return;
    if(geoDenied.current){geoBusy.current=null;setLocating(false);setSearchError('Location is blocked. You can browse the UK or search manually. Change browser permissions to enable location.');return;}
    if (!navigator.geolocation) { geoBusy.current=null;setLocating(false); setSearchError('Location is unavailable in this browser. Search a town or postcode.'); return; }
    const cached=deviceFix.current;
    if(modal==='driving'&&usableDeviceFix(cached)){setLocation(cached!.area);setDrivingFresh(false);setSearchError('Using a device fix from the last 30 seconds while checking your position.');}
    const accept=(position:GeolocationPosition,high:boolean)=>{
      if(request!==geoRequest.current)return;
      if(!high&&(!Number.isFinite(position.coords.accuracy)||position.coords.accuracy>2000)){getFix(true);return;}

      if (request !== geoRequest.current) return;
      const area = deviceArea(position.coords.latitude, position.coords.longitude, position.coords.accuracy);
      geoBusy.current=null;setLocating(false);
      if (!area) { setSearchError('The reported location is outside UK coverage. Choose a UK town or postcode.'); return; }
      if(!Number.isFinite(position.coords.accuracy)||position.coords.accuracy>2000){setSearchError('Location accuracy is low. Search by town or postcode instead.');return;}
      deviceFix.current={area,time:Date.now()};
      geoBusy.current=null;
      if(changedDeviceFix(usableDeviceFix(cached)?cached!.area:location,area)||!cached){chooseArea(area);}else{setDrivingFresh(true);setSearchError('');}
      playSound('location');
    };
    const failure=(failure:GeolocationPositionError,high:boolean)=>{
      if(request!==geoRequest.current)return;
      if(failure.code!==1&&!high){getFix(true);return;}
      if (request !== geoRequest.current) return;
      geoBusy.current=null;setLocating(false);
      if(failure.code===1)geoDenied.current=true;
      setSearchError(failure.code === 1 ? 'Location permission was declined. Search a town or postcode instead.' : 'Your browser could not locate you reliably. Try a town or postcode.');
    };
    const getFix=(high:boolean)=>navigator.geolocation.getCurrentPosition(p=>accept(p,high),e=>failure(e,high),{enableHighAccuracy:high,timeout:high?10000:5000,maximumAge:0});
    getFix(false);
  }
  useEffect(()=>{if(modal!=='driving')return;setDrivingFresh(false);let active=true;queueMicrotask(()=>{if(active)void mapCallbacks.current.locate();});return()=>{active=false;geoRequest.current++;setLocating(false);searchController.current?.abort();setSearching(false);};},[modal]);
  function toggleSaved(id: string) {
    const next = saved.includes(id) ? saved.filter(s => s !== id) : [...saved, id].slice(-100);
    setSaved(next);
    if(saved.includes(id))setAlerts(prev=>prev.filter(a=>a.stationId!==id));
    notify(saved.includes(id)?'Station removed':'Station saved',saved.includes(id)?'Removed from saved stations and local price alerts. Email rules are separate; use their unsubscribe link.':'Find it in Saved. Open station details to add a price alert.');
    playSound(saved.includes(id)?'remove':'save');if(!saved.includes(id))haptic();
    try { localStorage.setItem('fuelscope-favourites', JSON.stringify(next)); setStorageError(''); }
    catch { setStorageError('Saved stations will last for this session only because browser storage is unavailable.'); }
  }
  async function search(event: React.FormEvent) {
    event.preventDefault(); if (query.trim().length < 2) return;
    geoRequest.current++;setLocating(false);
    searchController.current?.abort(); const ctrl = new AbortController(); searchController.current = ctrl;
    setSearching(true); setSearchError(''); setPlaces([]);
    try {
      const result = await api<{results: Location[]}>('/search?q='+encodeURIComponent(query.trim()), ctrl.signal);
      if(ctrl.signal.aborted)return;
      if(result.results.length)playSound('search');
      if (result.results.length === 1) chooseArea({...result.results[0], source: 'search'});
      else if (!result.results.length) setSearchError('No matching location. Try a full postcode or town name.');
      else setPlaces(result.results);
    } catch(e) { if (!ctrl.signal.aborted) {setSearchError((e as Error).message);playSound('error');} }
    finally { if (!ctrl.signal.aborted) setSearching(false); }
  }
  function navigate(next: 'search' | 'saved') { setView(next); setModal(null); }
  const recommendation=useMemo(()=>cheapestEligible(data?.stations??[])?.station??null,[data?.stations]);
  const featuredId=location&&!isSaved?recommendation?.id??null:null;
  const stationRows=useMemo(()=>data?.stations.length?
    resultRows(data.stations,featuredId).map(s => <StationRow key={s.id} station={s} active={s.id === selected} best={s.price === data.cheapest?.price} saved={saved.includes(s.id)} onSelect={rowSelect} onSave={rowSave} onEmail={rowEmail} demo={!!demo}/>):null,
    [data?.stations,data?.cheapest?.price,featuredId,selected,saved,rowSelect,rowSave,rowEmail,demo]);
  const sheetTitle = isSaved ? `Saved stations${data ? ` (${data.count})` : ''}` : data ? `${data.count} ${location?'nearby stations':'stations in map view'}` : location?'Nearby stations':'Explore UK stations';
  const modalTitle = { welcome:'Welcome to FuelScope', details: 'Station details', history: 'Price history', calculator: 'Fuel calculator', sources: 'Data & sources', more: 'More', settings:'Settings',notifications:'Alerts Centre',about:'About FuelScope',journey:'Journey Planner',ukprices:'Fuel Market Centre',email:'Email price alerts',garage:'My Garage',tracker:'Fuel spending & savings',quiz:'Fuel Price Quiz',filters:'Station filters',compare:'Compare stations',driving:'Driving Mode' };
  const unavailable = !status?.last_success && status && !demo;
  const staleSnapshot=status?.stale || (!!status?.last_success && Date.now()-new Date(status.last_success).getTime()>15*60*1000 && !demo);

  return <div className="app-shell" onPointerDownCapture={e=>{unlockSound();beginRange(e.target);}} onPointerUp={e=>finishRange(e.target)} onKeyDownCapture={e=>{unlockSound();if(!e.repeat)beginRange(e.target);}} onKeyUp={e=>{finishRange(e.target);numberStepFeedback(e.target,e.key);}} onClick={e=>interactionSound(e.target,e.nativeEvent)} onChange={e=>interactionSound(e.target,e.nativeEvent,'change')}>
    <a className="skip-link" href="#station-results">Skip to station results</a>
    <header className="app-header">
      <a className="brand" href="#" onClick={e => { e.preventDefault(); navigate('search'); }} aria-label="FuelScope search"><span className="brand-icon"><FuelIcon size={21}/></span>FuelScope</a>
      <nav className="desktop-nav" aria-label="Main navigation"><button className={view === 'search' && !modal ? 'active' : ''} onClick={() => navigate('search')}><Search size={17}/> Find fuel</button><button className={modal==='driving'?'active':''} onClick={()=>{setView('search');setModal('driving');}}><CarFront size={22}/>Driving</button><button className={isSaved && !modal ? 'active' : ''} onClick={() => navigate('saved')}><Bookmark size={17}/> Saved{saved.length ? ` (${saved.length})` : ''}</button><button onClick={() => setModal('more')} className={modal&&modal!=='driving' ? 'active' : ''}><MoreHorizontal size={19}/> More</button></nav>
      <div className="header-tools"><button className="icon-button notification-button" aria-label={`Notifications${notices.some(n=>!n.read)?', unread activity':''}`} title="Notifications" onClick={()=>setModal('notifications')}><Bell size={20}/>{notices.some(n=>!n.read)&&<span className="notification-count">{notices.filter(n=>!n.read).length}</span>}</button><button className="icon-button" aria-label="Settings" title="Settings" onClick={()=>setModal('settings')}><Settings size={20}/></button><CreatorLink/></div>
    </header>
    <main className="search-workspace">
      <section className="search-controls" aria-label="Search and filters">
        <div className="search-line"><form className="search-form" onSubmit={search}><Search size={19}/><input ref={searchInput} type="search" enterKeyHint="search" autoComplete="off" autoCapitalize="characters" spellCheck={false} aria-label="Town or UK postcode" placeholder={location ? location.name : 'Town or postcode'} value={query} onChange={e => setQuery(e.target.value)} minLength={2} maxLength={120}/><button data-sound="none" type="submit" aria-label="Search location" disabled={searching || query.trim().length < 2}>{searching ? '…' : <ChevronRight size={20}/>}</button></form><button data-sound="none" className="locate-button icon-button" title="Use my location" aria-label={locating ? 'Finding your location' : 'Use my location'} disabled={locating} onClick={locate}><LocateFixed size={21}/><span>{locating ? 'Locating…' : 'My location'}</span></button></div>
        <div className="filter-line"><div className="fuel-switch" aria-label="Fuel type">{(['E10','E5','B7_STANDARD'] as Fuel[]).map(f => <button key={f} className={fuel === f ? 'active' : ''} aria-pressed={fuel === f} title={fuelName[f]} data-sound="fuel" onClick={() => {if(f!==fuel)setFuel(f);}}>{f === 'B7_STANDARD' ? 'Diesel' : f}<span>{f === 'E10' ? 'Unleaded' : f === 'E5' ? 'Super' : 'B7'}</span></button>)}</div><label className="filter-select"><span className="sr-only">Search radius</span><select aria-label="Search radius" disabled={isSaved} value={radius} onChange={e => setRadius(Number(e.target.value))}>{[1,3,5,10,25,50].map(r => <option key={r} value={r}>{r} {r === 1 ? 'mile' : 'miles'}</option>)}</select></label></div>
        <ToolbarDrive/>
        {places.length > 0 && <div className="search-results"><div className="search-results-title">Choose a location<button className="icon-button" onClick={() => setPlaces([])} aria-label="Close location results"><X size={17}/></button></div>{places.map((p, i) => <button key={i} onClick={() => chooseArea({...p, source: 'search'})}><MapPin size={17}/>{p.name}</button>)}</div>}
        {searchError && <div className="search-message"><Toast key={searchError} notice={{id:searchError,title:'Location search',message:searchError,created:'',read:true,kind:'warning'}} onDismiss={()=>setSearchError('')} inline compact/></div>}
      </section>
      <StationMap fuel={fuel} viewport={viewport} resultsReady={!!data&&!movingView} demo={!!demo} stations={data?.stations || noStations} location={location} radius={radius} selected={selected} onSelect={selectStation} tileUrl={status?.tile_url || 'https://tile.openstreetmap.org/{z}/{x}/{y}.png'} onLocate={mapLocate} locating={locating} clusters={!location&&!isSaved?data?.clusters:undefined} onViewport={setViewport} onResetUK={mapReset} mapStyle={mapStyle} cartoKey={cartoKey}/>
      <BottomSheet searchRequest={searchRequest} warning={!online?'Offline / last loaded prices':unavailable?'Prices unavailable':staleSnapshot?'Collection delayed':undefined} revealKey={isSaved?'saved':location?`${location.latitude},${location.longitude}`:'search'} title={sheetTitle} lowest={data?.cheapest?.price} demo={!!demo}>
        <div className="results-heading"><div><h1>{isSaved ? 'Saved stations' : location?'Nearby stations':'Explore UK stations'}{data && <span className="result-count">{data.count}</span>}</h1><p>{location ? <><MapPin size={12}/>{location.name}{location.source === 'device' && ` · ±${Math.round(location.accuracy || 0).toLocaleString()} m`}<button className="clear-area" onClick={() => chooseArea(null)} aria-label="Clear saved search area" title="Clear area"><X size={12}/></button></> : 'Browse the map or search a town or postcode'}</p></div><label className="sort-label"><ArrowDownUp size={15}/><select aria-label="Sort stations" value={location?sort:'price'} onChange={e => setSort(e.target.value as Filters['sort'])}><option value="price">Price</option><option value="distance" disabled={!location}>Distance</option></select></label></div>
        <div className="result-tools"><button className="text-button" onClick={()=>setModal('filters')}>Filters{activeFilters?` (${activeFilters})`:''}</button>{activeFilters>0&&<span>{filtersAvailable?`${data?.count??0} of ${rawData?.count??0} stations match`:'Apply after a location search'}</span>}<button className="text-button" onClick={()=>setModal('compare')}>Compare stations</button></div>
        <div className="list-notices" aria-live="polite">
          {demo && <div className="demo-notice"><strong>Demo · fictional prices</strong><span>Not for journey planning.</span></div>}
          {!online && <div className="data-warning" role="alert">Offline. Previously loaded prices may have changed. Reconnect to refresh.</div>}
          {(staleSnapshot || unavailable) && <div className="data-warning" role="alert">{unavailable ? 'Live prices are not available yet.' : 'Price collection is delayed. These are the last available prices.'} <button onClick={() => setModal('sources')}>Data status</button></div>}
          {storageError && <div className="data-warning">{storageError}<button onClick={() => setStorageError('')}>Dismiss</button></div>}
        </div>
        {data && data.count > 0 && <div className="price-summary"><span>Lowest <strong>{formatPrice(data.cheapest!.price)}p{data.cheapest?.price_warning?" ⚠":""}</strong></span><span>{activeFilters&&filtersAvailable?'Filtered average':'Average'} <strong>{data.average?.toFixed(1)}p</strong></span><span>{fuelName[fuel]}</span></div>}
        <div className="station-list" id="station-results" tabIndex={-1} ref={list} aria-busy={loading||movingView}>{movingView&&<div className="viewport-updating" role="status">Updating this map area...</div>}
          {!location&&!isSaved&&modal!=='ukprices'&&<UKPriceBoard onTrends={openMarket}/>}
          {data && location && !isSaved && <CheapestNearby filtered={activeFilters>0&&filtersAvailable} data={data} fuel={fuel} litres={fillLitres} onLitres={n=>{setFillLitres(n);if(n>=1&&n<=200){const next={...settings,litres:n};setSettings(next);saveSettings(next);}}} saved={saved} onSave={toggleSaved} onSelect={selectStation} onEmail={openEmail}/>}
          {!data && !error ? <div className="loading-list" role="status" aria-label="Loading stations">{[1,2,3,4].map(n => <div className="skeleton-row" key={n}><span/><div/><span/></div>)}</div>
          : (!data && error) || (data?.status.mode==='live'&&!data.status.last_success) ? <div className="empty" role="alert"><h2>Fuel prices are unavailable</h2><p>FuelScope cannot load a valid price snapshot right now. This does not mean there are no stations in your area. Please try again shortly.</p><button className="primary" onClick={() => setReload(n => n+1)}>Try again</button></div>
          : data?.stations.length ? stationRows
          : <div className="empty"><Bookmark size={27}/><h2>{isSaved ? 'No saved stations' : 'No matching stations in this view'}</h2><p>{isSaved ? 'Use the bookmark button to save a station.' : activeFilters&&filtersAvailable?'No stations match your filters. Adjust or reset Filters above.':location?'Try a wider radius or another fuel.':'Zoom out or move the map. Closed stations and missing prices are excluded.'}</p>{isSaved && <button className="primary" onClick={() => navigate('search')}>Find fuel</button>}</div>}
          {data?.listing_limited && <p className="comparison-notes">Showing the 80 lowest-priced results in this map view. Zoom in to explore all stations.</p>}
          {data && <div className="comparison-notes">{isSaved ? 'Saved stations across the UK. Radius is not applied.' : location?`Within ${radius} miles of your search area.`:'Results within the visible map area.'} {location?'Distances are straight-line.':'No location or distances assumed.'}<br/>{data.scope.excluded_closed} closed · {data.scope.excluded_without_price} without a usable {fuelName[fuel].toLowerCase()} price. <button onClick={() => setModal('sources')}>How we compare</button></div>}
        </div>
        <footer className="results-footer"><button className="sync-indicator" onClick={() => setModal('sources')} title={dateTime(status?.last_success || null)}><span className={`sync-dot ${staleSnapshot || unavailable || connectionError || status?.error ? 'delayed' : ''}`}/>{collectionLabel(status,!online,!!connectionError)}{status?.last_success&&!demo&&<span> / {dateTime(status.last_success)}</span>}<ChevronRight size={13}/></button><div>Source: UK Government Fuel Finder · <a href={licenceUrl} target="_blank" rel="noreferrer">OGL v3.0</a></div></footer>
      </BottomSheet>
    </main>
    <EmailAction/><nav className="mobile-nav" aria-label="Mobile navigation"><button className={view === 'search' && !modal ? 'active' : ''} onClick={() => navigate('search')}><Search size={22}/>Find fuel</button><button className={modal==='driving'?'active':''} onClick={()=>{setView('search');setModal('driving');}}><CarFront size={22}/>Driving</button><button className={isSaved && !modal ? 'active' : ''} onClick={() => navigate('saved')}><Bookmark size={22}/>Saved</button><button className={modal&&modal!=='driving'?'active':''} onClick={() => setModal('more')}><MoreHorizontal size={22}/>More</button></nav>
    {toast&&!modal&&<Toast key={toast.id} notice={toast} onDismiss={()=>setToast(null)} onRetry={()=>{setReload(n=>n+1);searchInput.current?.focus();}}/>}
    {modal && <Overlay title={modalTitle[modal]} onClose={() => setModal(null)} onBack={panels.canBack?panels.back:undefined} direction={panels.direction}>
      {toast&&<Toast key={toast.id} notice={toast} onDismiss={()=>setToast(null)} inline/>}
      <Suspense fallback={<div className="panel-loading" role="status">Loading panel...</div>}>{modal === 'settings' && <SettingsPanel settings={settings} onChange={updateSettings}/>}
      {modal === 'about' && <About/>}
      {modal === 'driving' && <DrivingMode updating={movingView} preferences={drivingPreferences} onPreferences={updateDrivingPreferences} locating={locating} fallback={!drivingFresh} locationError={searchError} onLocate={()=>void locate()} manualLocation={<Disclosure title="Choose a town or postcode instead"><form className="driving-location-form" onSubmit={search}><label className="personal-label">Town or postcode<input value={query} onChange={e=>setQuery(e.target.value)} minLength={2} maxLength={200} required autoComplete="postal-code"/></label><button className="secondary" disabled={searching}>{searching?'Searching?':'Find location'}</button></form><div className="personal-actions">{places.map((p,i)=><button className="secondary" key={i} onClick={()=>chooseArea({...p,source:'search'})}>{p.name}</button>)}</div></Disclosure>} data={data} fuel={fuel} onFuel={setFuel} area={location?`${location.name}${location.source==='device'?` (approx. ?${Math.round(location.accuracy??0)} m)`:''}`:null} filtered={!!activeFilters&&filtersAvailable} offline={!online} connectionError={!!connectionError||!!error} litres={settings.litres} onExit={()=>{setView('search');setModal(null);}}/>}
      {modal === 'garage' && <MyGarage data={data} fuel={fuel} onRefuel={id=>{setRefuelVehicle(id);setModal('tracker');}} onCalculator={()=>setModal('calculator')} onFuel={setFuel}/>}
      {modal === 'tracker' && <SavingsTracker initialVehicleId={refuelVehicle} onCalculator={()=>{setCalculatorSmart(true);setModal('calculator');}}/>}
      {modal === 'quiz' && <FuelQuiz initialFuel={fuel}/>}
      {modal === 'welcome'&&<Welcome onLocate={()=>{setModal(null);void locate();}} onSearch={()=>{focusSearch.current=true;setModal(null);}} onBrowse={()=>setModal(null)}/>}
      {modal === 'journey' && <JourneyPlanner status={status} mapStyle={mapStyle} fuel={fuel} litres={fillLitres} online={online} saved={saved} onSave={toggleSaved}/>}
      {modal === 'ukprices' && <UKPriceBoard dashboard/>}
      {modal === 'email' && emailTarget && <EmailAlerts stations={[emailTarget]} area={location} initialStation={emailTarget} initialFuel={emailTarget.fuel} initialRadius={radius} expanded/>}
      {modal === 'notifications' && <NotificationsPanel enabled={localAlerts} toggleLocal={toggleLocal} savedCount={saved.length} onReadOne={id=>setNotices(prev=>prev.map(n=>n.id===id?{...n,read:true}:n))} area={location} onDismiss={id=>setNotices(prev=>prev.filter(n=>n.id!==id))} onOpen={n=>{setNotices(prev=>prev.map(p=>p.id===n.id?{...p,read:true}:p));if(n.action==='reload'){window.location.reload();return;}if(n.action==='sources'){setModal('sources');return;}if(n.stationId){const f=n.fuel||fuel;setFuel(f);void api<Results>('/stations?'+new URLSearchParams({ids:n.stationId,fuel:f})).then(r=>{if(r.stations[0])selectStation(r.stations[0].id,r.stations[0]);else notify('Station unavailable','No eligible price is currently available for that station.');}).catch(()=>notify('Station unavailable','Please try again later.',true,'error'));}}} notices={notices} alerts={alerts} stations={savedOptions} demo={!!demo} onSave={addAlert} onClear={()=>setNotices([])} onRead={()=>setNotices(prev=>prev.map(n=>({...n,read:true})))}  onPause={id=>setAlerts(prev=>prev.map(a=>a.id===id?{...a,paused:!a.paused}:a))} onRemove={id=>setAlerts(prev=>prev.filter(a=>a.id!==id))}/>}
      {modal === 'details' && <>{!station&&selected?<p role="status" className="empty">{detailLookup?.message||'Loading station…'}</p>:<StationDetails key={station?.id} collected={inResults?data?.status.last_success:detailLookup?.collected} average={location&&!isSaved&&inResults&&!rawData?.listing_limited?rawData?.average:null} station={station} saved={!!station && saved.includes(station.id)} onSave={() => station && toggleSaved(station.id)} demo={!!demo}/>}{station && saved.includes(station.id) && !demo && <AlertEditor station={station} fuel={fuel} onAdd={addAlert}/>}{station&&!demo&&<button className="secondary full-button" onClick={()=>openEmail(station)}><Mail size={17}/>Email alerts for this station</button>}<p className="detail-alert-hint">{station && !saved.includes(station.id) && !demo ? 'Save this station to set a local price alert.' : ''}</p>{station && <button className="secondary full-button" onClick={() => setModal('history')}><TrendingDown size={18}/> View price history</button>}</>}
      {modal === 'history' && <><label className="station-selector">Station<select aria-label="Station for price history" value={historyStation?.id || ''} onChange={e => setSelected(e.target.value)}>{!data?.stations.length && <option value="">Search for stations first</option>}{data?.stations.map(s => <option key={s.id} value={s.id}>{s.name} · {formatPrice(s.price)}p</option>)}</select></label><Suspense fallback={<div className="empty">Loading chart…</div>}><PriceChart station={historyStation} fuel={fuel} demo={!!demo}/></Suspense></>}
      {modal === 'calculator' && <Calculator initialSmart={calculatorSmart} data={data} fuel={fuel} onGarage={()=>setModal('garage')}/>}
      {modal === 'sources' && <><Sources demo={!!demo} status={status}/>{(connectionError || error) && <p className="data-warning">Latest browser request: {connectionError || error}</p>}</>}
      {modal === 'filters'&&<StationFiltersPanel value={stationFilters} onChange={changeStationFilters} stations={rawData?.stations??[]} available={filtersAvailable}/>}
      {modal === 'compare'&&<StationComparison key={fuel} data={data} fuel={fuel} saved={saved} onSave={toggleSaved} onSmart={()=>{setCalculatorSmart(true);setModal('calculator');}}/>}
      {modal === 'more' && <div className="more-menu"><button onClick={()=>setModal('journey')}><Route/><span>Journey Planner<small>Estimate journey costs and compare fuel at both ends</small></span><ChevronRight size={18}/></button><button onClick={()=>{setView('search');setModal('driving');}}><Navigation/><span>Driving Mode<small>Plan a nearby fuel stop while parked</small></span><ChevronRight size={18}/></button><button onClick={()=>setModal('filters')}><Search/><span>Station filters<small>Retailers, prices and reported facilities</small></span><ChevronRight size={18}/></button><button onClick={()=>setModal('compare')}><ArrowDownUp/><span>Compare stations<small>Two or three stations, including travel estimates</small></span><ChevronRight size={18}/></button><button onClick={()=>setModal('welcome')}><Search/><span>Quick start<small>Find nearby fuel in three steps</small></span><ChevronRight size={18}/></button><button onClick={()=>setModal('garage')}><CarFront/><span>My Garage<small>Your vehicle and calculator defaults</small></span><ChevronRight size={18}/></button><button onClick={()=>{setRefuelVehicle(null);setModal('tracker');}}><Receipt/><span>Fuel spending & savings<small>Refuel log, budgets and estimated savings</small></span><ChevronRight size={18}/></button><button onClick={()=>setModal('quiz')}><Gauge/><span>Fuel Price Quiz<small>A daily guess at the UK average</small></span><ChevronRight size={18}/></button><button onClick={openMarket}><FuelIcon/><span>Fuel Market Centre<small>UK fuel prices, trends, regions and retailers</small></span><ChevronRight size={18}/></button><button onClick={()=>setModal('settings')}><Settings/><span>Settings<small>Appearance, maps and sounds</small></span><ChevronRight size={18}/></button><button onClick={()=>setModal('notifications')}><Bell/><span>Notifications<small>Saved-station price alerts and activity</small></span><ChevronRight size={18}/></button><button onClick={()=>setModal('about')}><Info/><span>About FuelScope<small>Privacy, feedback and the project</small></span><ChevronRight size={18}/></button><button onClick={() => setModal('history')}><TrendingDown/><span>Price history<small>See collected prices over time</small></span><ChevronRight size={18}/></button><button onClick={() => setModal('calculator')}><CalculatorIcon/><span>Fuel calculator<small>Quick estimates and Smart Savings</small></span><ChevronRight size={18}/></button><button onClick={() => setModal('sources')}><Database/><span>Data & sources<small>Freshness, licences and reporting</small></span><ChevronRight size={18}/></button><p>Free to use. No advertisements, subscriptions or sponsored rankings.</p></div>}
    </Suspense></Overlay>}
  </div>;
}

const StationRow=memo(function StationRow({ station: s, active, best, saved, onSelect, onSave, onEmail, demo }: { station: Station; active: boolean; best: boolean; saved: boolean; onSelect: (id:string) => void; onSave: (id:string) => void; onEmail:(s:Station)=>void; demo: boolean }) {
  return <article className={`station-row ${active ? 'selected-row' : ''}`} data-selected={active}>
    <button data-sound="station" className="station-select" onClick={()=>onSelect(s.id)} aria-pressed={active}><RetailerLogo brand={s.brand}/><span className="station-copy"><strong>{s.name}</strong>{s.price_warning&&<small className="quality-note">{priceWarning}</small>}<span>{s.brand} · {s.distance===null?s.postcode:`${s.distance.toFixed(1)} mi`}</span><small>{demo ? 'Sample' : 'Retailer updated'} {dateTime(s.updated_at)}</small></span><span className="station-price"><strong key={s.price} className="price-value">{formatPrice(s.price)}</strong><small>p / litre</small>{best && <span className="best-label">Lowest</span>}</span></button>
    <button className={`save-button ${saved ? 'saved' : ''}`} onClick={()=>onSave(s.id)} aria-label={`${saved ? 'Unsave' : 'Save'} ${s.name}`} aria-pressed={saved}><Bookmark size={18} fill={saved ? 'currentColor' : 'none'}/></button>
    {!demo&&saved&&<button className="row-email icon-button" onClick={()=>onEmail(s)} aria-label={`Email alerts for ${s.name}`} title="Email price alerts"><Mail size={15}/></button>}
    {!demo&&<a className="row-directions icon-button" href={directionsUrl(s.latitude,s.longitude)} target="_blank" rel="noreferrer" title="Google Maps directions" aria-label={`Driving directions to ${s.name}`}><Navigation size={16}/></a>}
  </article>;
});
