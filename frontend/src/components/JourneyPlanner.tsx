import {useState} from 'react';
import {ArrowRight,ArrowLeftRight,Route} from 'lucide-react';
import {formatPrice,fuelName,money,licenceUrl,discrepancyUrl,type Fuel,type Location} from '../types';
import {readGarage} from '../personalData';
import {compareStops,defaultsFor,estimateTrip,inputNumber,mapsJourney,stopScope} from '../journey';
import JourneyPlace from './JourneyPlace';
import JourneyStops,{useStops} from './JourneyStops';
import Disclosure from './Disclosure';
import './journey.css';

type Props={fuel:Fuel;litres:number;saved:string[];onSave:(id:string)=>void;online:boolean};

export default function JourneyPlanner({fuel,litres,saved,onSave,online}:Props){
  const [garage]=useState(readGarage);
  const vehicle=(id:string|null)=>defaultsFor(garage.vehicles.find(v=>v.id===id),fuel,litres);
  const [car,setCar]=useState(()=>vehicle(garage.selectedId));
  const [start,setStart]=useState<Location|null>(null),[end,setEnd]=useState<Location|null>(null);
  const [roundTrip,setRound]=useState(false),[miles,setMiles]=useState(''),[radius,setRadius]=useState(3);
  const [manual,setManual]=useState(''),[extra,setExtra]=useState('');
  const [reversed,setReversed]=useState(false),[revision,setRevision]=useState(0);
  const [waypoint,setWaypoint]=useState('');
  const same=!!start&&!!end&&start.latitude===end.latitude&&start.longitude===end.longitude;
  // Keep each request attached to its place when swapping. No refetch or cross-assignment.
  const destination=same?null:end;
  const first=useStops(reversed?destination:start,car.fuel,radius,online);
  const second=useStops(reversed?start:destination,car.fuel,radius,online);
  const from=reversed?second:first,to=reversed?first:second;
  const a=from.station,b=to.station;
  const mpg=inputNumber(car.mpg,1,200),distance=inputNumber(miles,.01,roundTrip?5000:10000);
  const tank=inputNumber(car.tank,1,200),remaining=tank===null?null:inputNumber(car.remaining,0,tank);
  const amount=inputNumber(car.refill,1,tank??200);
  const autoPrice=from.valid&&a&&!a.price_warning?a.price:null;
  const price=manual===''?autoPrice:inputNumber(manual,.001,999.999);
  const trip=distance!==null&&mpg!==null?estimateTrip(distance,roundTrip,mpg,price,tank,remaining):null;
  const sameSnapshot=from.valid&&to.valid&&from.data?.status.last_success===to.data?.status.last_success;
  const extraMiles=inputNumber(extra,0,1000);
  const comparison=sameSnapshot&&amount!==null?compareStops(a,b,amount,mpg??0,extraMiles):null;
  const saving=comparison?.savings;
  const startStop=from.valid&&a&&!a.price_warning?a:null;
  const endStop=to.valid&&b&&!b.price_warning&&trip?.reachesDestination!==false?b:null;
  const scope=stopScope(from.key,to.key,roundTrip,a,b)+'|'+!!startStop+'|'+!!endStop;
  const [lastScope,setLastScope]=useState(scope);
  // Reset before rendering a changed pair, including automatic replacements on refresh.
  if(scope!==lastScope){
    setLastScope(scope);setExtra('');setWaypoint('');
  }
  const stop=waypoint===startStop?.id?startStop:waypoint===endStop?.id?endStop:null;
  const stopChanged=()=>{setWaypoint('');setExtra('');};
  function resetStops(){
    stopChanged();first.choose('');second.choose('');
  }
  function changeCar(next:typeof car){
    setCar(next);setManual('');resetStops();
  }
  function changePlace(departure:boolean,value:Location|null){
    if(departure){setStart(value);setManual('');}else setEnd(value);
    stopChanged();
  }
  function changeType(next:boolean){
    if(next!==roundTrip){setRound(next);resetStops();}
  }
  function swap(){
    setStart(end);setEnd(start);setReversed(!reversed);
    setRevision(n=>n+1);setManual('');resetStops();
  }
  function clear(){
    setStart(null);setEnd(null);setReversed(false);setRevision(n=>n+1);
    setMiles('');setRound(false);setRadius(3);changeCar(vehicle(garage.selectedId));
  }
  return <section className="personal-panel journey">
    <header><div className="journey-actions"><h2><Route size={20}/>Your journey</h2>
      <button className="text-button" onClick={clear}>Clear journey</button></div>
      <p>Plan while parked. Compare prices near each end of your journey using your own road mileage.</p></header>
    <div className="journey-places">
      <JourneyPlace key={revision+"-start"} departure value={start} onChange={place=>changePlace(true,place)}/>
      <JourneyPlace key={revision+"-end"} value={end} onChange={place=>changePlace(false,place)}/>
      {start&&end&&!same&&<button className="secondary journey-swap" onClick={swap}><ArrowLeftRight size={17}/>Swap departure and destination</button>}
      {same&&<p role="alert">Choose a different destination or a more specific postcode.</p>}
      <small>Journey inputs stay in this panel. FuelScope receives selected coordinates for station searches. Towns and postcodes may go to Postcodes.io on a cache miss. FuelScope caches place lookups for 30 days.</small>
    </div>
    <div className="personal-tabs" role="group" aria-label="Journey type">
      <button aria-pressed={!roundTrip} onClick={()=>changeType(false)}>One way</button>
      <button aria-pressed={roundTrip} onClick={()=>changeType(true)}>Return</button>
    </div>
    <div className="personal-fields">
      <label>One-way road miles<input type="number" inputMode="decimal" min=".01" step="any" max={roundTrip?5000:10000} placeholder="Enter miles" value={miles} onChange={e=>setMiles(e.target.value)}/>
        {miles&&distance===null&&<small role="alert">Enter 0.01–{roundTrip?5000:10000} miles.</small>}</label>
      <label>Search radius<select value={radius} onChange={e=>{stopChanged();setRadius(Number(e.target.value));}}>
        {[1,3,5,10].map(n=><option key={n} value={n}>{n} mile{n===1?'':'s'}</option>)}</select></label>
    </div>
    <small>Enter the driving distance from your route planner. {roundTrip?'Return doubles these miles, assuming the same distance back.':'One way counts only the outward leg.'} Check the mileage again after swapping.</small>
    <div className="journey-actions"><h2>Your vehicle</h2>
      {car.vehicle&&<button className="text-button" onClick={()=>changeCar(vehicle(car.vehicle))}>Restore My Garage defaults</button>}
    </div>
    <div className="personal-fields">
      {garage.vehicles.length>0&&<label className="personal-wide">Vehicle<select value={car.vehicle} onChange={e=>changeCar(vehicle(e.target.value))}>
        <option value="">Enter manually</option>{garage.vehicles.map(v=><option key={v.id} value={v.id}>{v.nickname} · {fuelName[v.fuel]}</option>)}
      </select></label>}
      <label>Fuel<select value={car.fuel} onChange={e=>changeCar({...car,fuel:e.target.value as Fuel})}>
        {(['E10','E5','B7_STANDARD'] as const).map(f=><option key={f} value={f}>{fuelName[f]} ({f==='B7_STANDARD'?'B7':f})</option>)}</select></label>
      <label>Economy · UK MPG<input type="number" inputMode="decimal" min="1" max="200" step="any" value={car.mpg} onChange={e=>setCar({...car,mpg:e.target.value})}/>
        {car.mpg&&mpg===null&&<small role="alert">Enter 1–200 UK MPG.</small>}</label>
    </div>
    <Disclosure title="Tank, refill and fuel price">
    <div className="personal-fields">
      <label>Refill · litres<input type="number" inputMode="decimal" min="1" max={tank??200} step="any" value={car.refill} onChange={e=>setCar({...car,refill:e.target.value})}/>
        {!amount&&<small role="alert">Enter 1–{tank??200} litres.</small>}</label>
      <label>Fuel price · p/l<input type="number" inputMode="decimal" min=".001" max="999.999" step="any" placeholder={autoPrice===null?'Optional':formatPrice(autoPrice)} value={manual} onChange={e=>setManual(e.target.value)}/>
        {manual&&price===null&&<small role="alert">Enter a price above 0 and below 1000p.</small>}</label>
      <label>Tank · litres<input type="number" min="1" max="200" inputMode="decimal" step="any" placeholder="Optional" value={car.tank} onChange={e=>setCar({...car,tank:e.target.value})}/>
        {car.tank&&!tank&&<small role="alert">Enter 1–200 litres.</small>}</label>
      <label>Fuel now · litres<input type="number" min="0" max={tank??200} inputMode="decimal" step="any" placeholder="For range" value={car.remaining} onChange={e=>setCar({...car,remaining:e.target.value})}/>
        {car.remaining&&remaining===null&&<small role="alert">{tank?'Enter 0–'+tank+' litres.':'Enter tank capacity first.'}</small>}</label>
    </div>
    </Disclosure>
    <div className="journey-overview" aria-live="polite">
      <h2>Estimated journey cost</h2>
      {start&&end&&!same&&<h3>{start.name} <ArrowRight size={16} aria-label="to"/> {end.name}{roundTrip?' · return':''}</h3>}
      {trip?<><strong>{trip.miles.toLocaleString('en-GB')} road miles · {roundTrip?'return':'one way'}</strong>
        <div className="personal-metrics"><span>Fuel needed<strong>{trip.needed.toFixed(2)} L</strong></span>
          <span>Journey cost<strong>{trip.journeyCost===null?'—':money(trip.journeyCost)}</strong></span></div>
        <small>{price===null?'Choose a departure station with current prices or enter your own price.':
          'At '+formatPrice(price)+'p/l · '+(manual?'manual price':'selected departure price')+'.'} Excludes extra detours.</small>
        {trip.range!==null&&tank&&remaining!==null?<>
          <label>Estimated starting range · {Math.floor(trip.range)} mi
            <meter min={0} max={tank} value={remaining}>{remaining} litres</meter></label>
          {!trip.reachesDestination?<p className="quality-note"><strong>Refuel before setting off.</strong> Your estimated range may not cover the outward journey.</p>:
          trip.remaining===null?<p className="quality-note"><strong>Refuel before the return leg.</strong> Your estimated range falls short of the full journey.</p>:
          <p>After the journey without refuelling · {trip.remaining.toFixed(1)} L left, about {Math.floor(trip.remainingRange!)} mi.</p>}
          <small>Allow a reserve. Conditions and diversions can reduce range.</small>
        </>:<small>Range unknown. Add tank capacity and fuel now under Tank, refill and fuel price.</small>}
      </>:<p>Enter one-way road miles and UK MPG to see fuel use and cost.</p>}
    </div>

    <h2>Compare fuel stops</h2>
    {!start&&!end?<p>Choose a departure or destination to see nearby stations.</p>:<>
      <strong>{fuelName[car.fuel]} · {amount?amount+' litre refill':'Check your refill amount'}</strong>
      <small>Within {radius} {radius===1?'mile':'miles'} of each point, measured in a straight line. These stations may be off your route. Check opening hours and prices before travelling.</small>
      {start&&<JourneyStops key={from.key} label="Near departure" stop={from} onPick={stopChanged} litres={amount} saved={saved} onSave={onSave}/>}
      {end&&!same&&<JourneyStops key={to.key} label="Near destination" stop={to} onPick={stopChanged} litres={amount} saved={saved} onSave={onSave}/>}
    </>}
    {a&&b&&<div className="journey-comparison">
      <h3>Fill-up comparison</h3>
      {comparison&&amount&&<div className="personal-metrics">
        <span>Departure<strong>{money(amount*a.price/100)}</strong></span>
        <span>Destination<strong>{money(amount*b.price/100)}</strong></span>
      </div>}
      {!comparison?<p>{!sameSnapshot?'Comparison needs two fresh prices from the same collection.':a.id===b.id?'Both searches selected the same station. Choose another to compare.':
        !amount?'Enter a valid refill amount.':'Select two prices without unusual reports to estimate savings.'}</p>:
      !comparison.cheaper?<p>Both stations report the same pump price.</p>:<>
        <p>For {amount} litres, the {comparison.cheaper==='start'?'departure':'destination'} price is <strong>{money(comparison.gross)} lower</strong> before travel.</p>
        {comparison.cheaper==='end'&&trip?.reachesDestination!==true&&<p className="quality-note">Do not rely on reaching the destination for fuel. Check your range and refuel sooner if needed.</p>}
        {remaining!==null&&tank&&amount&&amount>tank-remaining&&<small>Your tank cannot take this amount at departure. Compare a smaller refill for a realistic estimate.</small>}
        <Disclosure title="Include a detour">
        <label className="personal-label">Extra road miles to use the cheaper station
          <input type="number" step="any" min="0" max="1000" inputMode="decimal" placeholder="Total extra miles" value={extra} onChange={e=>setExtra(e.target.value)}/></label>
        {saving?<><strong>{saving.net<0?'Estimated extra cost':'Estimated net saving'} · {money(Math.abs(saving.net))}</strong>
          <small>Extra fuel {saving.travelLitres.toFixed(2)} L · {money(saving.travelCost)} at the higher comparison price. Excludes time and wear.</small>
          {comparison.cheaper==='end'&&trip?.range!=null&&distance!==null&&trip.range<=distance+saving.miles&&<small>Range may not cover this detour. Plan an earlier stop.</small>}
        </>:<small>{extra&&!mpg?'Enter valid UK MPG.':'Enter 0–1,000 extra miles compared with the other station, including any return.'}</small>}
        </Disclosure>
      </>}
    </div>}
    {start&&end&&!same&&<div className="journey-navigation">
      <h2>Open in Google Maps</h2>
      <p>{start.name} → {stop&&stop.name+' → '}{end.name}{roundTrip&&' → '+start.name}</p>
      {(startStop||endStop)&&<label className="personal-label">Optional outward fuel stop
        <select value={stop?.id??''} onChange={e=>setWaypoint(e.target.value)}>
          <option value="">No fuel stop</option>
          {startStop&&<option value={startStop.id}>Departure · {startStop.name}</option>}
          {endStop&&endStop.id!==startStop?.id&&<option value={endStop.id}>Destination · {endStop.name}</option>}
        </select></label>}
      <button className="primary" onClick={()=>window.open(mapsJourney(start,end,roundTrip,stop??undefined),'_blank','noopener,noreferrer')}><Route size={18}/>Open journey in Google Maps</button>
      <small>Opening Maps shares both locations and any chosen stop with Google. Some devices may ignore waypoints. Check the stop, mileage{roundTrip?' and return leg':''} before starting.</small>
    </div>}
    <Disclosure title="About these estimates"><p>Uses 4.54609 litres per UK gallon. Your refill amount compares purchases only. FuelScope does not calculate a road route or predict fuel availability. Estimates use your mileage and economy. Changing these inputs does not update My Garage.</p></Disclosure>
    {(start||end)&&<small>Source: UK Government Fuel Finder · <a href={licenceUrl} target="_blank" rel="noreferrer">OGL v3.0</a> · <a href={discrepancyUrl} target="_blank" rel="noreferrer">Report a Discrepancy</a></small>}
  </section>;
}
