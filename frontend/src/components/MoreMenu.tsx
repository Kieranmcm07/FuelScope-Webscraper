import {useState} from 'react';
import {ArrowDownUp,Bell,Calculator,CarFront,ChevronRight,Compass,Database,Fuel,Gauge,Info,Navigation,Receipt,Route,Settings,TrendingDown} from 'lucide-react';
import {readVehicle} from '../personalData';
import {fuelName} from '../types';
import {UpdateBadge,UpdateNotice} from './UpdateIndicator';

const columns=[
  [
    ['Personal',[['garage','My Garage',CarFront]]],
    ['Driving tools',[['journey','Journey Planner',Route],['driving','Driving Mode',Navigation],['calculator','Fuel calculator',Calculator]]]
  ],
  [
    ['Explore',[['ukprices','Fuel Market Centre',Fuel],['notifications','Notifications',Bell]]],
    ['FuelScope',[['settings','Settings',Settings],['about','Help & About',Info]]]
  ]
] as const;

type Primary=typeof columns[number][number][1][number][0];
const shortcuts={
  garage:[['tracker','Fuel spending & savings',Receipt]],
  ukprices:[['history','Price history',TrendingDown],['compare','Compare stations',ArrowDownUp]],
  about:[['welcome','Quick start',Compass],['sources','Data & sources',Database],['quiz','Fuel Price Quiz',Gauge]]
} as const;
type Hub=keyof typeof shortcuts;
type Secondary=typeof shortcuts[Hub][number][0];

export function SectionLinks({section,open}:{section:Hub;open:(key:Secondary)=>void}){
  return <nav className="section-links" aria-label="Related tools">
    {shortcuts[section].map(([id,name,Icon])=>
      <button type="button" className="secondary" key={id} data-destination={id} onClick={()=>open(id)}>
        <Icon size={17} aria-hidden="true"/>
        <span>{name}{id==='tracker'&&<small>Personal insights · Refuelling log</small>}</span>
      </button>)}
  </nav>;
}

export default function MoreMenu({actions}:{actions:Record<Primary,()=>void>}){
  const [vehicle]=useState(readVehicle);
  return <nav className="more-menu" aria-label="More features">
    {import.meta.env.MODE==='android'&&<UpdateNotice/>}
    <div className="more-groups">
      {columns.map(column=><div key={column[0][0]}>
        {column.map(([title,items])=><section key={title}>
          <h2>{title}</h2>
          <div>{items.map(([key,label,Icon])=>
            <button key={key} data-destination={key} className={key==='garage'&&vehicle?'more-vehicle':undefined} onClick={actions[key]}>
              <Icon size={19} aria-hidden="true"/>
              <span>{label}{key==='garage'&&vehicle&&<span className="garage-context"> · Spending &amp; insights</span>}
                {key==='garage'&&<small>{vehicle?<>{vehicle.nickname} · {fuelName[vehicle.fuel]} · {vehicle.mpg} UK MPG</>:'Vehicles, spending & insights'}</small>}
                {key==='about'&&import.meta.env.MODE==='android'&&<UpdateBadge label/>}
              </span>
              <ChevronRight size={16} aria-hidden="true"/>
            </button>
          )}</div>
        </section>)}
      </div>)}
    </div>
  </nav>;
}
