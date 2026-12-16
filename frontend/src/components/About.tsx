import Disclosure from './Disclosure';
import {lazy,Suspense,useEffect,useState} from 'react';
import {android,installation} from '../platform';
import {release} from '../release';
import RefuellingScene from './RefuellingScene';
import { discrepancyUrl, licenceUrl } from '../types';
const SoftwareUpdates=import.meta.env.MODE==='android'?lazy(()=>import('./SoftwareUpdates')):null;
const repo='https://github.com/Kieranmcm07/FuelScope-Webscraper';
function Installation(){
  const [installed,setInstalled]=useState(()=>typeof window==='undefined'||!!android||
    !!window.matchMedia?.('(display-mode: standalone)').matches||
    !!(navigator as Navigator & {standalone?:boolean}).standalone);
  useEffect(()=>{
    if(installed)return;
    const done=()=>setInstalled(true);
    window.addEventListener('appinstalled',done);
    return ()=>window.removeEventListener('appinstalled',done);
  },[installed]);
  if(android)return <><h3>Android app storage</h3><p>This app has separate storage from Chrome and your installed web app. To move your records, prepare a private backup in the original app and import it under Settings → Personal data here. Save a copy before uninstalling.</p></>;
  if(installed)return null;
  const ipad=navigator.platform==='MacIntel'&&navigator.maxTouchPoints>1;
  return <><h3>Install FuelScope</h3><p>{installation(ipad?'iPad':navigator.userAgent,installed)}</p></>;
}

export default function About() {
  return <section className="sources about-panel"><RefuellingScene/><h2>FuelScope</h2><p>Find nearby fuel prices without advertisements, paid placements, subscriptions or compulsory accounts. Every retailer is compared on the same terms.</p>
    {android&&SoftwareUpdates&&<Suspense fallback={<p>Reading installed version…</p>}><SoftwareUpdates/></Suspense>}
    <Installation/>
    <h3>Made by Kieranmcm07</h3><p><a href="https://github.com/Kieranmcm07" target="_blank" rel="noreferrer">Developer on GitHub</a> · <a href={repo} target="_blank" rel="noreferrer">Project repository</a></p><p><a href={`${repo}/issues/new`} target="_blank" rel="noreferrer">Send feedback or report a bug</a>. GitHub issues are public; please do not include credentials or precise personal locations.</p>
    <Disclosure title="Project history">
    <p><time dateTime="2026-12-01T03:48:00Z">1 December 2026, 03:48 GMT</time> · The first Cloudflare deployment focused on UK fuel prices.</p>
    <p>AI-assisted development added My Garage, price alerts, station history, spending insights, the Fuel Market Centre, price heatmap and Journey Planner.</p>
    <p><time dateTime="2026-12-14T01:54:00Z">14 December 2026, 01:54 GMT</time> · Stage 9.1 refined menu interactions and keyboard focus.</p>
    </Disclosure>
    <p className="about-build">Running build <bdi>{release.id}</bdi></p>
    <h3>Official data, independent service</h3><p>Source: UK Government Fuel Finder, Department for Energy Security and Net Zero. Contains public sector information licensed under the <a href={licenceUrl} target="_blank" rel="noreferrer">Open Government Licence v3.0</a>. FuelScope is not affiliated with or endorsed by the UK Government or any fuel retailer.</p><p><a href={discrepancyUrl} target="_blank" rel="noreferrer">Report a Discrepancy</a> through the official Fuel Finder service. FuelScope checks for updates every five minutes. During delays the last successful collection can remain visible. Confirm prices at the forecourt. Price timestamps are supplied by retailers and estimated savings exclude travel unless stated otherwise.</p>
    <h3>Your privacy</h3><p>No advertising trackers or analytics are included. Favourites, preferences, vehicle profiles, manual refuel estimates, quiz results, price-alert thresholds and recent notifications are stored locally on this device. Vehicle and refuel data are not sent to FuelScope servers. Delete your vehicle under Settings → Personal data and edit or delete individual visits in Savings Tracker. You can remove alerts and clear activity in Notifications. Clearing site data removes these local preferences.</p><p>Opening Driving Mode requests a one-time device location. Other location searches start when you choose them. Device fixes stay in session memory. There is no background tracking. Search coordinates are sent to the configured FuelScope backend for comparisons. Manual searches are remembered locally; external town and postcode queries are sent to Postcodes.io. Map providers receive tile requests, your IP address and the viewed map area. Your Garage, spending and GPX files stay on this device. Journey endpoint searches send coordinates to FuelScope. Route matching runs locally. Opening a map preview requests tiles for the viewed area. Directions send the selected points to Google Maps only when you choose to open them.</p><p>FuelScope stores price history and caches place searches. There are no user accounts. A hosting provider may retain network logs; deployment guidance calls for limited retention and avoiding location-query logging. Optional email alerts store your address, selected station or fixed area, consent, delivery state and recorded observations on the backend. Brevo processes delivery when enabled. Each email includes a subscription deletion link. Unverified requests expire after 48 hours; observations and delivery records are retained for up to 35 days. No email is sent until server delivery is configured; price alerts require email verification. Push delivery is not enabled.</p>
  </section>;
}
