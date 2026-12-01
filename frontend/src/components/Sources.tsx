import { Flag, ShieldCheck } from 'lucide-react';
import { dateTime, discrepancyUrl, licenceUrl, type Status } from '../types';

export default function Sources({ demo, status }: { demo: boolean; status: Status | undefined }) {
  return <section className="panel sources">
    <h2><ShieldCheck size={22}/> Where your data comes from</h2>
    <p>FuelScope is an independent application, not affiliated with or endorsed by the UK Government. Current retailer prices, FuelScope calculations and historical observations are labelled separately.</p>
    <a className="discrepancy-link" href={discrepancyUrl} target="_blank" rel="noreferrer"><Flag size={17}/> Report a Discrepancy <span>Official Fuel Finder service</span></a>
    <div className="source-grid">
      <article><span className="section-kicker">FUEL PRICES</span><h3>UK Government Fuel Finder</h3>
        <p>Live mode reads the official Information Recipient API. Prices are shown in pence per litre. Diesel means standard B7 diesel.</p>
        <p>Current mode: <strong>{demo?'Demo: fictional data':status?'Live: government data':'Checking connection'}</strong><br/>
          Last successful sync: {dateTime(status?.last_success || null)}<br/>Next live sync: {dateTime(status?.next_refresh || null)}</p>
        <p>Collection state: {status?.collection_state || (status?.refreshing ? 'collecting prices' : 'unknown')}<br/>Last attempt: {dateTime(status?.last_attempt || null)}</p>
        {status?.error && <p>Latest collection error: {status.error}</p>}
        {status?.warning && <p>{status.warning}</p>}
        {status?.configuration_notice && <p>{status.configuration_notice}</p>}
        <a href="https://www.gov.uk/guidance/access-the-latest-fuel-prices-and-forecourt-data-via-api-or-email" target="_blank" rel="noreferrer">Official access guidance</a>
        <p>Source: UK Government Fuel Finder, Department for Energy Security and Net Zero. Contains public sector information licensed under the <a href={licenceUrl} target="_blank" rel="noreferrer">Open Government Licence v3.0</a>.</p>
        <p>Prices are ranked by price or straight-line distance, with no sponsored placements or retailer preferences. Your fuel, area and saved-station filters define the comparison. Closed sites and missing prices are counted and explained. Older retailer timestamps remain in comparisons.</p>
      </article>
      <article><span className="section-kicker">CONNECT LIVE DATA</span><h3>Your credentials stay on the server</h3>
        <p>Register as an information recipient through the official portal. Add your client ID and secret to the project’s <code>.env</code> file, set <code>FUEL_MODE=live</code>, then restart FuelScope.</p>
        <p>History starts with the first successful collection. No simulated history is added to live prices. Demo and live data are kept in separate databases.</p>
      </article>
      <article><span className="section-kicker">MAPS & LOCATIONS</span><h3>OpenStreetMap & Postcodes.io</h3>
        <p>Map data © OpenStreetMap contributors, under ODbL. Map tiles load only for the area you view. Town and postcode searches use Postcodes.io; major city centres are included locally.</p>
        <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">Map attribution</a>
        <a href="https://postcodes.io/docs/licences/" target="_blank" rel="noreferrer">Location data licences</a>
        <p>OpenFreeMap provides key-free vector styles using OpenMapTiles and OpenStreetMap data. Light, dark and high-contrast options are independent of the interface theme. Standard OpenStreetMap tiles remain an explicit option and automatic fallback. All providers retain visible attribution. Browser caching is respected, with no offline tile downloads or prefetching.</p>
        <a href="https://operations.osmfoundation.org/policies/tiles/" target="_blank" rel="noreferrer">OpenStreetMap tile usage policy</a>
        <p className="small">Contains Ordnance Survey data © Crown copyright and database right 2025. Contains Royal Mail data © Royal Mail copyright and database right 2025. Contains National Statistics data © Crown copyright and database right 2025. Contains NRS data © Crown copyright and database right 2025.</p>
      </article>
      <article><span className="section-kicker">RETAILER IDENTIFICATION</span><h3>Brand assets & credits</h3>
        <p>Retailer names and logos identify the supplied fuel brand only. FuelScope is not affiliated with or endorsed by any retailer. All retailers receive the same marker and listing space, with no paid placements.</p>
        <p>The locally stored Asda, Circle K, Costco, Esso, Gulf, Jet, TotalEnergies, Sainsbury’s, Shell wordmark, Tesco and Texaco SVGs are marked public domain on their Wikimedia Commons source pages. Trademark rights remain with their owners. All 31 supported retailers are normalised from the supplied brand field. Unverified or unavailable logos, including BP, Morrisons, Murco and Applegreen, use readable retailer-name fallbacks. Ambiguous brand strings remain neutral; station names are never used to guess a brand.</p>
        <div className="logo-credits">{[
          ['Co-op','The Co-Operative clover leaf logo.svg'], ['Circle K','Circle K logo 2015.svg'], ['Costco','Costco Wholesale logo 2010-10-26.svg'], ['TotalEnergies','TotalEnergies wordmark (2021-present).svg'], ['Asda','ASDA logo.svg'], ['Esso','Esso textlogo.svg'], ['Gulf','Gulf Oil logo.svg'], ['Jet','Jet logo 2020.svg'],
          ["Sainsbury’s", "Sainsbury's Logo.svg"], ['Shell','Shell 1994 wordmark.svg'], ['Tesco','Tesco 2016 logo.svg'], ['Texaco','Texaco logo.svg'],
        ].map(([brand, file]) => <a key={brand} href={`https://commons.wikimedia.org/wiki/File:${encodeURIComponent(file)}`} target="_blank" rel="noreferrer">{brand}</a>)}</div>
        <p><a href="/assets/brands/credits.json" target="_blank" rel="noreferrer">Asset source, author and licence records</a>. Logos are reproduced without modification; unverified brands remain text-only.</p>
      </article>
      <article><span className="section-kicker">FRESHNESS & PRIVACY</span><h3>Cached responsibly</h3>
        <p>Price collection is scheduled every {status?.refresh_seconds || 300} seconds, measured from the start of each collection. It runs centrally while the backend is online. Forecourt information is cached for an hour. Throttling and outages delay attempts; failed refreshes retain the last valid snapshot.</p>
        <p>“Retailer last updated” comes from the government feed. “Retrieved by FuelScope” records when we fetched that price. A retailer may leave a price unchanged for days. Charts show collected historical observations; averages and savings are FuelScope calculations, not official quotes.</p>
        <p>Favourites, appearance, sound preferences, local price alerts, notification history and manually searched areas stay in this browser. Price alerts are checked only while the app is open; optional verified email alerts can be configured separately in Notifications; push delivery is not enabled. Device location requires your browser’s permission and is session-only; its coordinates are sent to this backend for distance calculations. External searches are sent to Postcodes.io and cached locally for 30 days. Northern Ireland postcode data is for non-commercial use unless separately licensed. All displayed times use UK time.</p>
        <p>For a public website or mobile app, the backend must run continuously. The five-minute target never overrides an API throttle. Always check the forecourt price before filling up.</p>
        <a href="https://www.developer.fuel-finder.service.gov.uk/fuel-finder/dev-guideline" target="_blank" rel="noreferrer">Fuel Finder usage guidelines</a>
      </article>
    </div>
  </section>;
}
