import { lazy, Suspense, useCallback, useEffect, useRef, useState } from 'react';
import { ArrowDownUp, Bookmark, Calculator as CalculatorIcon, ChevronRight, Database, Fuel as FuelIcon, LocateFixed, MapPin, Moon, MoreHorizontal, Search, Sun, TrendingDown, X } from 'lucide-react';
import StationMap from './components/StationMap';
import BottomSheet from './components/BottomSheet';
import Overlay from './components/Overlay';
import RetailerLogo from './components/RetailerLogo';
import StationDetails from './components/StationDetails';
import Calculator from './components/Calculator';
import Sources from './components/Sources';
import { deviceArea, readArea, readColorMode, rememberArea, saveColorMode } from './preferences';
import { api, dateTime, formatPrice, fuelName, licenceUrl, type Fuel, type Location, type Results, type Station, type Status } from './types';
const PriceChart = lazy(() => import('./components/PriceChart'));
type Modal = 'details' | 'history' | 'calculator' | 'sources' | 'more' | null;
const noStations: Station[] = [];
function getSaved(): string[] {
  try { const v: unknown = JSON.parse(localStorage.getItem('fuelscope-favourites') || '[]'); return Array.isArray(v) ? v.filter((s): s is string => typeof s === 'string').slice(0,100) : []; } catch { return []; }
}

export default function App() {
  const [view, setView] = useState<'search' | 'saved'>('search');
  const [modal, setModal] = useState<Modal>(null);
  const [location, setLocation] = useState<Location | null>(readArea);
  const [mode, setMode] = useState(readColorMode);
  const [locating, setLocating] = useState(false);
  const [status, setStatus] = useState<Status>();
  const [connectionError, setConnectionError] = useState('');
  const searchInput = useRef<HTMLInputElement>(null);
  const list = useRef<HTMLDivElement>(null);
  const geoRequest = useRef(0);
  const [query, setQuery] = useState('');
  const [places, setPlaces] = useState<Location[]>([]);
  const [searching, setSearching] = useState(false);
  const [searchError, setSearchError] = useState('');
  const [fuel, setFuel] = useState<Fuel>('E10');
  const [radius, setRadius] = useState(5);
  const [sort, setSort] = useState('price');
  const [data, setData] = useState<Results | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [selected, setSelected] = useState<string | null>(null);
  const [saved, setSaved] = useState<string[]>(getSaved);
  const [storageError, setStorageError] = useState('');
  const [reload, setReload] = useState(0);
  const searchController = useRef<AbortController | null>(null);
  const previousQuery = useRef('');
  const isSaved = view === 'saved';
  const savedFilter = isSaved ? saved.join(',') : null;
  const demo = status?.mode === 'demo';
  const station = data?.stations.find(s => s.id === selected) || null;
  const historyStation = station || data?.stations[0] || null;
  const selectStation = useCallback((id: string) => { setSelected(id); setModal('details'); }, []);

  useEffect(() => {
    document.documentElement.dataset.mode = mode;
    document.querySelector('meta[name="theme-color"]')?.setAttribute('content', mode === 'dark' ? '#111820' : '#ffffff');
  }, [mode]);
  useEffect(() => {
    const ctrl = new AbortController();
    api<Status>('/status', ctrl.signal).then(s => { setStatus(s); setConnectionError(''); }).catch(e => { if (!ctrl.signal.aborted) setConnectionError(e.message); });
    return () => ctrl.abort();
  }, [reload]);
  useEffect(() => {
    if (!location) { setData(null); setLoading(false); previousQuery.current = ''; return; }
    const ctrl = new AbortController();
    const params = new URLSearchParams({ lat: String(location.latitude), lon: String(location.longitude), radius: String(radius), fuel, sort });
    if (savedFilter !== null) params.set('ids', savedFilter);
    const key = params.toString();
    if (previousQuery.current !== key) { setData(null); setLoading(true); previousQuery.current = key; }
    setError('');
    api<Results>('/stations?' + key, ctrl.signal).then(r => {
      setData(r); setStatus(r.status); setSelected(prev => r.stations.some(s => s.id === prev) ? prev : null);
    }).catch(e => { if (!ctrl.signal.aborted) setError(e.message); })
      .finally(() => { if (!ctrl.signal.aborted) setLoading(false); });
    return () => ctrl.abort();
  }, [location, radius, fuel, sort, savedFilter, reload]);
  useEffect(() => { const timer = setInterval(() => { if (!document.hidden) setReload(v => v+1); }, 60000); return () => clearInterval(timer); }, []);
  useEffect(() => () => { searchController.current?.abort(); geoRequest.current++; }, []);
  useEffect(() => {
    const row = list.current?.querySelector<HTMLElement>('[data-selected="true"]');
    if (row && list.current) list.current.scrollTo({ top: row.offsetTop - list.current.offsetTop, behavior: 'instant' });
  }, [selected]);

  function chooseArea(area: Location | null) {
    geoRequest.current++; setLocating(false); setLocation(area); setSearchError(''); setPlaces([]); setQuery(''); setSelected(null);
    if (!rememberArea(area)) setStorageError('Your search area will last for this session only because browser storage is unavailable.');
  }
  function locate() {
    if (!navigator.geolocation) { setSearchError('Location is unavailable in this browser. Search a town or postcode.'); return; }
    const request = ++geoRequest.current;
    setLocating(true); setSearchError('');
    navigator.geolocation.getCurrentPosition(position => {
      if (request !== geoRequest.current) return;
      const area = deviceArea(position.coords.latitude, position.coords.longitude, position.coords.accuracy);
      setLocating(false);
      if (!area) { setSearchError('The reported location is outside UK coverage. Choose a UK town or postcode.'); return; }
      chooseArea(area);
    }, failure => {
      if (request !== geoRequest.current) return;
      setLocating(false);
      setSearchError(failure.code === 1 ? 'Location permission was declined. Search a town or postcode instead.' : 'Your browser could not locate you reliably. Try a town or postcode.');
    }, { enableHighAccuracy: true, timeout: 15000, maximumAge: 60000 });
  }
  function toggleSaved(id: string) {
    const next = saved.includes(id) ? saved.filter(s => s !== id) : [...saved, id].slice(-100);
    setSaved(next);
    try { localStorage.setItem('fuelscope-favourites', JSON.stringify(next)); setStorageError(''); }
    catch { setStorageError('Saved stations will last for this session only because browser storage is unavailable.'); }
  }
  async function search(event: React.FormEvent) {
    event.preventDefault(); if (query.trim().length < 2) return;
    searchController.current?.abort(); const ctrl = new AbortController(); searchController.current = ctrl;
    setSearching(true); setSearchError(''); setPlaces([]);
    try {
      const result = await api<{results: Location[]}>('/search?q='+encodeURIComponent(query.trim()), ctrl.signal);
      if (result.results.length === 1) chooseArea({...result.results[0], source: 'search'});
      else if (!result.results.length) setSearchError('No matching location. Try a full postcode or town name.');
      else setPlaces(result.results);
    } catch(e) { if (!ctrl.signal.aborted) setSearchError((e as Error).message); }
    finally { if (!ctrl.signal.aborted) setSearching(false); }
  }
  function navigate(next: 'search' | 'saved') { setView(next); setModal(null); }
  function changeMode() { const next = mode === 'light' ? 'dark' : 'light'; setMode(next); saveColorMode(next); }
  const sheetTitle = isSaved ? `Saved stations${data ? ` (${data.count})` : ''}` : data ? `${data.count} nearby stations` : 'Nearby stations';
  const modalTitle = { details: 'Station details', history: 'Price history', calculator: 'Fuel calculator', sources: 'Data & sources', more: 'More from FuelScope' };
  const unavailable = !status?.last_success && status && !demo;

  return <div className="app-shell">
    <a className="skip-link" href="#station-results">Skip to station results</a>
    <header className="app-header">
      <a className="brand" href="#" onClick={e => { e.preventDefault(); navigate('search'); }} aria-label="FuelScope search"><span className="brand-icon"><FuelIcon size={21}/></span>FuelScope</a>
      <nav className="desktop-nav" aria-label="Main navigation"><button className={view === 'search' && !modal ? 'active' : ''} onClick={() => navigate('search')}><Search size={17}/> Find fuel</button><button className={isSaved && !modal ? 'active' : ''} onClick={() => navigate('saved')}><Bookmark size={17}/> Saved{saved.length ? ` (${saved.length})` : ''}</button><button onClick={() => setModal('more')} className={modal ? 'active' : ''}><MoreHorizontal size={19}/> More</button></nav>
      <div className="header-tools"><span className="free-note">Free. No ads.</span><button className="icon-button" aria-label={`Switch to ${mode === 'light' ? 'dark' : 'light'} theme`} title={`${mode === 'light' ? 'Dark' : 'Light'} theme`} onClick={changeMode}>{mode === 'light' ? <Moon size={20}/> : <Sun size={20}/>}</button></div>
    </header>
    <main className="search-workspace">
      <section className="search-controls" aria-label="Search and filters">
        <div className="search-line"><form className="search-form" onSubmit={search}><Search size={19}/><input ref={searchInput} aria-label="Town or UK postcode" placeholder={location ? location.name : 'Town or postcode'} value={query} onChange={e => setQuery(e.target.value)} minLength={2} maxLength={120}/><button type="submit" aria-label="Search location" disabled={searching || query.trim().length < 2}>{searching ? '…' : <ChevronRight size={20}/>}</button></form><button className="locate-button icon-button" title="Use my location" aria-label={locating ? 'Finding your location' : 'Use my location'} disabled={locating} onClick={locate}><LocateFixed size={21}/><span>{locating ? 'Locating…' : 'My location'}</span></button></div>
        <div className="filter-line"><div className="fuel-switch" aria-label="Fuel type">{(['E10','E5','B7_STANDARD'] as Fuel[]).map(f => <button key={f} className={fuel === f ? 'active' : ''} aria-pressed={fuel === f} title={fuelName[f]} onClick={() => setFuel(f)}>{f === 'B7_STANDARD' ? 'Diesel' : f}<span>{f === 'E10' ? 'Unleaded' : f === 'E5' ? 'Super' : 'B7'}</span></button>)}</div><label className="filter-select"><span className="sr-only">Search radius</span><select aria-label="Search radius" disabled={isSaved} value={radius} onChange={e => setRadius(Number(e.target.value))}>{[1,3,5,10,25,50].map(r => <option key={r} value={r}>{r} {r === 1 ? 'mile' : 'miles'}</option>)}</select></label></div>
        {places.length > 0 && <div className="search-results"><div className="search-results-title">Choose a location<button className="icon-button" onClick={() => setPlaces([])} aria-label="Close location results"><X size={17}/></button></div>{places.map((p, i) => <button key={i} onClick={() => chooseArea({...p, source: 'search'})}><MapPin size={17}/>{p.name}</button>)}</div>}
        {searchError && <div className="search-error" role="alert">{searchError}<button className="icon-button" aria-label="Dismiss search error" onClick={() => setSearchError('')}><X size={16}/></button></div>}
      </section>
      <StationMap stations={data?.stations || noStations} location={location} radius={radius} selected={selected} onSelect={selectStation} tileUrl={status?.tile_url || 'https://tile.openstreetmap.org/{z}/{x}/{y}.png'} onLocate={locate} locating={locating}/>
      <BottomSheet title={sheetTitle}>
        <div className="results-heading"><div><h1>{isSaved ? 'Saved stations' : 'Nearby stations'}{data && <span className="result-count">{data.count}</span>}</h1><p>{location ? <><MapPin size={12}/>{location.name}{location.source === 'device' && ` · ±${Math.round(location.accuracy || 0).toLocaleString()} m`}<button className="clear-area" onClick={() => chooseArea(null)} aria-label="Clear saved search area" title="Clear area"><X size={12}/></button></> : 'Choose an area to compare fuel prices'}</p></div><label className="sort-label"><ArrowDownUp size={15}/><select aria-label="Sort stations" value={sort} onChange={e => setSort(e.target.value)}><option value="price">Price</option><option value="distance">Distance</option></select></label></div>
        <div className="list-notices" aria-live="polite">
          {demo && <div className="demo-notice"><strong>Demo · fictional prices</strong><span>Not for journey planning.</span></div>}
          {(status?.stale || unavailable) && <div className="data-warning" role="alert">{unavailable ? 'Live prices are not available yet.' : 'Price collection is delayed. These are the last available prices.'} <button onClick={() => setModal('sources')}>Data status</button></div>}
          {storageError && <div className="data-warning">{storageError}<button onClick={() => setStorageError('')}>Dismiss</button></div>}
        </div>
        {data && data.count > 0 && <div className="price-summary"><span>Lowest <strong>{formatPrice(data.cheapest!.price)}p</strong></span><span>Average <strong>{data.average?.toFixed(1)}p</strong></span><span>{fuelName[fuel]}</span></div>}
        <div className="station-list" id="station-results" tabIndex={-1} ref={list} aria-busy={loading}>
          {!location ? <div className="empty welcome"><MapPin size={28}/><h2>Where are you filling up?</h2><p>Search a town or postcode, or use your device location.</p><button className="primary" onClick={locate} disabled={locating}><LocateFixed size={17}/>{locating ? 'Finding your location…' : 'Use my location'}</button><button className="text-button" onClick={() => searchInput.current?.focus()}>Enter a town or postcode</button>{demo && <button className="text-button" onClick={() => chooseArea({name:'Manchester demo area',latitude:53.4808,longitude:-2.2426,source:'demo'})}>Explore fictional demo stations</button>}</div>
          : loading && !data ? <div className="loading-list" role="status" aria-label="Loading stations">{[1,2,3,4].map(n => <div className="skeleton-row" key={n}><span/><div/><span/></div>)}</div>
          : !data && error ? <div className="empty" role="alert"><h2>Couldn’t load stations</h2><p>{error}</p><button className="primary" onClick={() => setReload(n => n+1)}>Try again</button></div>
          : data?.stations.length ? data.stations.map(s => <StationRow key={s.id} station={s} active={s.id === selected} best={s.price === data.cheapest?.price} saved={saved.includes(s.id)} onSelect={() => selectStation(s.id)} onSave={() => toggleSaved(s.id)} demo={!!demo}/>)
          : <div className="empty"><Bookmark size={27}/><h2>{isSaved ? 'Your regular stops, saved here' : 'No matching stations'}</h2><p>{isSaved ? 'Tap a bookmark to save a station. Only saved stations with this fuel appear.' : 'Try a wider radius or another fuel. Closed stations and missing prices are excluded.'}</p>{isSaved && <button className="primary" onClick={() => navigate('search')}>Find fuel</button>}</div>}
          {data && <div className="comparison-notes">{isSaved ? 'Saved stations across the UK. Radius is not applied.' : `Within ${radius} miles of your search area.`} Distances are straight-line.<br/>{data.scope.excluded_closed} closed · {data.scope.excluded_without_price} without a usable {fuelName[fuel].toLowerCase()} price. <button onClick={() => setModal('sources')}>How we compare</button></div>}
        </div>
        <footer className="results-footer"><button className="sync-indicator" onClick={() => setModal('sources')} title={dateTime(status?.last_success || null)}><span className={`sync-dot ${status?.stale || unavailable || connectionError ? 'delayed' : ''}`}/>{demo ? 'Demo data' : status?.last_success ? `Synced ${dateTime(status.last_success)}` : 'Data status'}<ChevronRight size={13}/></button><div>Source: UK Government Fuel Finder · <a href={licenceUrl} target="_blank" rel="noreferrer">OGL v3.0</a></div></footer>
      </BottomSheet>
    </main>
    <nav className="mobile-nav" aria-label="Mobile navigation"><button className={view === 'search' && !modal ? 'active' : ''} onClick={() => navigate('search')}><Search size={22}/>Search</button><button className={isSaved && !modal ? 'active' : ''} onClick={() => navigate('saved')}><Bookmark size={22}/>Saved</button><button onClick={() => setModal('calculator')}><CalculatorIcon size={22}/>Calculator</button><button onClick={() => setModal('more')}><MoreHorizontal size={22}/>More</button></nav>
    {modal && <Overlay title={modalTitle[modal]} onClose={() => setModal(null)}>
      {modal === 'details' && <><StationDetails station={station} saved={!!station && saved.includes(station.id)} onSave={() => station && toggleSaved(station.id)} demo={!!demo}/>{station && <button className="secondary full-button" onClick={() => setModal('history')}><TrendingDown size={18}/> View price history</button>}</>}
      {modal === 'history' && <><label className="station-selector">Station<select aria-label="Station for price history" value={historyStation?.id || ''} onChange={e => setSelected(e.target.value)}>{!data?.stations.length && <option value="">Search for stations first</option>}{data?.stations.map(s => <option key={s.id} value={s.id}>{s.name} · {formatPrice(s.price)}p</option>)}</select></label><Suspense fallback={<div className="empty">Loading chart…</div>}><PriceChart station={historyStation} fuel={fuel} demo={!!demo}/></Suspense></>}
      {modal === 'calculator' && <Calculator data={data}/>}
      {modal === 'sources' && <><Sources demo={!!demo} status={status}/>{(connectionError || error) && <p className="data-warning">Latest browser request: {connectionError || error}</p>}</>}
      {modal === 'more' && <div className="more-menu"><button onClick={() => setModal('history')}><TrendingDown/><span>Price history<small>See collected prices over time</small></span><ChevronRight size={18}/></button><button onClick={() => setModal('calculator')}><CalculatorIcon/><span>Fuel calculator<small>Compare fill-up costs and detours</small></span><ChevronRight size={18}/></button><button onClick={() => setModal('sources')}><Database/><span>Data & sources<small>Freshness, licences and reporting</small></span><ChevronRight size={18}/></button><p>Free to use. No advertisements, subscriptions or sponsored rankings.</p></div>}
    </Overlay>}
  </div>;
}

function StationRow({ station: s, active, best, saved, onSelect, onSave, demo }: { station: Station; active: boolean; best: boolean; saved: boolean; onSelect: () => void; onSave: () => void; demo: boolean }) {
  return <article className={`station-row ${active ? 'selected-row' : ''}`} data-selected={active}>
    <button className="station-select" onClick={onSelect} aria-pressed={active}><RetailerLogo brand={s.brand}/><span className="station-copy"><strong>{s.name}</strong><span>{s.brand} · {s.distance.toFixed(1)} mi</span><small>{demo ? 'Sample' : 'Retailer updated'} {dateTime(s.updated_at)}</small></span><span className="station-price"><strong>{formatPrice(s.price)}</strong><small>p / litre</small>{best && <span className="best-label">Lowest</span>}</span></button>
    <button className={`save-button ${saved ? 'saved' : ''}`} onClick={onSave} aria-label={`${saved ? 'Unsave' : 'Save'} ${s.name}`} aria-pressed={saved}><Bookmark size={18} fill={saved ? 'currentColor' : 'none'}/></button>
  </article>;
}
