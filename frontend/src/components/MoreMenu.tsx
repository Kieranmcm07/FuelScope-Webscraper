import {UpdateBadge,UpdateNotice} from './UpdateIndicator';
import {useState} from 'react';
import {ArrowDownUp, Bell, Calculator, CarFront, ChevronRight, Database, Fuel, Gauge, Info, Navigation, Receipt, Route, Search, Settings, TrendingDown, Compass} from 'lucide-react';
import {readVehicle, type Vehicle} from '../personalData';
import {fuelName} from '../types';

const groups = [
  ['Planning & driving', [
    ['journey', 'Journey Planner', Route],
    ['driving', 'Driving Mode', Navigation],
    ['calculator', 'Fuel calculator', Calculator],
  ]],
  ['My vehicle & finances', [
    ['garage', 'My Garage', CarFront],
    ['tracker', 'Fuel spending & savings', Receipt],
  ]],
  ['Explore & support', [
    ['quiz', 'Fuel Price Quiz', Gauge],
    ['welcome', 'Quick start', Compass],
    ['sources', 'Data & sources', Database],
  ]],
  ['Fuel intelligence', [
    ['ukprices', 'Fuel Market Centre', Fuel],
    ['history', 'Price history', TrendingDown],
    ['compare', 'Compare stations', ArrowDownUp],
    ['filters', 'Station filters', Search],
  ]],
  ['Preferences', [
    ['notifications', 'Notifications', Bell],
    ['settings', 'Settings', Settings],
    ['about', 'About FuelScope', Info],
  ]],
] as const;

const columns = [groups.slice(0,3), groups.slice(3)];

type Destination = typeof groups[number][1][number][0];

export default function MoreMenu({actions}: {actions: Record<Destination, () => void>}) {
  const [vehicle] = useState<Vehicle | null>(readVehicle);
  return <nav className="more-menu" aria-label="More features">
    {import.meta.env.MODE==='android'&&<UpdateNotice/>}
    {vehicle && <button className="more-vehicle" onClick={actions.garage}>
      <CarFront aria-hidden="true"/>
      <span><strong>{vehicle.nickname}</strong><small>{fuelName[vehicle.fuel]} · {vehicle.mpg} UK MPG saved</small></span>
      <span>Garage</span><ChevronRight size={16} aria-hidden="true"/>
    </button>}
    <div className="more-groups">
      {columns.map(column => <div key={column[0][0]}>
        {column.map(([title, items]) => <section key={title}>
          <h2>{title}</h2>
          <div>{items.map(([key, label, Icon]) =>
            <button key={key} data-destination={key} onClick={actions[key]}>
              <Icon size={19} aria-hidden="true"/>
              <span>{label}{import.meta.env.MODE==='android'&&key==='about'&&<UpdateBadge label/>}{key==='tracker' && <small>Personal insights</small>}</span>
              <ChevronRight size={16} aria-hidden="true"/>
            </button>
          )}</div>
        </section>)}
      </div>)}
    </div>
    <p>Free to use. No advertisements, subscriptions or sponsored rankings.</p>
  </nav>;
}
