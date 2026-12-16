import {playSound} from '../sounds';
import {haptic} from '../haptics';
import {android} from '../platform';
﻿import {useConfirm} from './useConfirm';
import {lazy,Suspense,useEffect,useMemo,useState} from 'react';
import Disclosure from './Disclosure';
import {Award,Receipt} from 'lucide-react';
import {dateTime,fuelName,money} from '../types';
import {milestones,personalKeys,putRefuel,readRefuels,readGarage,readLocal,refuelSaving,savingsSummary,ukDay,writeLocal,type Refuel} from '../personalData';
import {budgetStatus,paidPence,periodRange,recordedEconomy,spendingSummary,validDay} from '../fuelSpending';
import FuelRecordForm from './FuelRecordForm';
import {calendarInsights,downloadRefuels,refuelCsv} from '../spendingInsights';
import './insights.css';

const SpendingChart=lazy(()=>import('./SpendingChart'));

export default function SavingsTracker({onCalculator,initialVehicleId}:{onCalculator:()=>void;initialVehicleId?:string|null}){
 const confirmation=useConfirm(),[records,setRecords]=useState(readRefuels),[garage]=useState(readGarage),[editing,setEditing]=useState(!!initialVehicleId),[edit,setEdit]=useState<Refuel|null>(null),[message,setMessage]=useState('');
 const [visible,setVisible]=useState(50);
 const [period,setPeriod]=useState('month'),[vehicleId,setVehicleId]=useState(''),[start,setStart]=useState(ukDay().slice(0,7)+'-01'),[end,setEnd]=useState(ukDay());
 const [budget,setBudget]=useState(()=>String((readLocal(personalKeys.budget,(v):v is number=>typeof v==='number'&&Number.isInteger(v)&&v>=0&&v<=10000000)??0)/100)),[savedBudget,setSavedBudget]=useState(Math.round(Number(budget)*100));
 useEffect(()=>{const sync=(e:StorageEvent)=>{if(e.key===personalKeys.refuels)setRecords(readRefuels());};window.addEventListener('storage',sync);return()=>window.removeEventListener('storage',sync);},[]);
 const today=ukDay(),range=period==='custom'?[start,end]:periodRange(period,today),rangeValid=validDay(range[0])&&validDay(range[1])&&range[0]<=range[1]&&range[1]<=today;
 useEffect(()=>setVisible(50),[period,vehicleId,start,end]);
 const stats=useMemo(()=>spendingSummary(records,range[0],range[1],vehicleId),[records,range[0],range[1],vehicleId]);
 const summary=savingsSummary(records,today.slice(0,7)),next=milestones.find(m=>!summary.achieved.includes(m.name)),economy=useMemo(()=>recordedEconomy(stats.records),[stats.records]);
 const calendar=useMemo(()=>calendarInsights(records,today,vehicleId),[records,today,vehicleId]);
 const measuredMiles=economy.reduce((sum,p)=>sum+p.miles,0);
 const measuredCost=economy.reduce((sum,p)=>sum+p.pence,0);
 const budgetInfo=budgetStatus(records,today,savedBudget);
 const names=new Map(garage.vehicles.map(v=>[v.id,v.nickname]));for(const r of records)if(r.vehicleId&&!names.has(r.vehicleId))names.set(r.vehicleId,(r.vehicleName??'Removed vehicle')+' (retained records)');
 function persist(nextRecords:Refuel[]){if(!writeLocal(personalKeys.refuels,nextRecords)){setMessage('Your browser could not save the changes. Existing records were kept.');return false;}setRecords(nextRecords);setMessage('Changes saved on this device.');return true;}
 function save(record:Refuel){const result=putRefuel(readRefuels(),record);if(result.error){haptic('warning');playSound('warning');setMessage(result.error);return false;}const saved=persist(result.records);haptic(saved?'confirmation':'warning');playSound(saved?'confirmation':'error');return saved;}
 return <section className="personal-panel insights">{confirmation.dialog}<p>Insights use your local records. Savings are estimates against the alternatives you chose.</p>
 <div className="personal-actions"><button className="primary" onClick={()=>{setEdit(null);setEditing(true);setMessage('');}}><Receipt size={17}/>Record refuel</button><button className="secondary" onClick={onCalculator}>Compare & record savings</button></div>
 {editing&&<FuelRecordForm key={edit?.id??'new'} record={edit} initialVehicleId={initialVehicleId} onSave={save} onCancel={()=>{setEditing(false);setEdit(null);}}/>}
 {message&&<p role="status">{message}</p>}
 <div className="personal-fields"><label>Period<select value={period} onChange={e=>setPeriod(e.target.value)}><option value="week">This week</option><option value="month">This month</option><option value="previous">Previous month</option><option value="quarter">Last three calendar months</option><option value="year">This year</option><option value="lastYear">Last year</option><option value="all">All time</option><option value="custom">Custom dates</option></select></label><label>Vehicle<select value={vehicleId} onChange={e=>setVehicleId(e.target.value)}><option value="">All vehicles, including unassigned</option>{[...names].map(([id,name])=><option key={id} value={id}>{name}</option>)}</select></label>{period==='custom'&&<><label>From<input type="date" value={start} max={end} onChange={e=>setStart(e.target.value)}/></label><label>To<input type="date" value={end} min={start} max={today} onChange={e=>setEnd(e.target.value)}/></label></>}</div>
 <section className="insights-calendar" aria-label="Current spending for selected vehicles">
   <dl>
     <div><dt>This month to date</dt><dd>{money(calendar.month/100)}</dd></div>
     <div><dt>This year to date</dt><dd>{money(calendar.year/100)}</dd></div>
   </dl>
   <p className="small">{calendar.change===null?'Record visits in both months to compare spending.':
     (calendar.change===0?'Same recorded spend':money(Math.abs(calendar.change)/100)+(calendar.change>0?' more':' less'))+
     ' than last month over the first '+calendar.days+(calendar.days===1?' day.':' days.')}</p>
 </section>
 {!rangeValid?<p role="alert">Choose a valid date range ending today or earlier.</p>:<>
   <div className="insights-heading">
     <h2>Selected period</h2>
     <button className="secondary" disabled={!stats.count} onClick={()=>{
       if(!android)return downloadRefuels(stats.records);
       void android.save({kind:'csv',content:refuelCsv(stats.records)}).then(result=>setMessage(result.saved?'CSV saved.':'Save cancelled.'),()=>setMessage('Unable to save CSV. Please try again.'));
     }}>Export CSV ({stats.count})</button>
   </div>
   {stats.count===0?<p role="status">No refuels for this selection. Try another period or vehicle, or record a visit above.</p>:<>
     <dl className="personal-metrics insights-grid" aria-live="polite">
       <div><dt>Recorded spending</dt><dd>{money(stats.pence/100)}</dd></div>
       <div><dt>Fuel purchased</dt><dd>{stats.litres.toFixed(2)} litres</dd></div>
       <div><dt>Refuels</dt><dd>{stats.count}</dd></div>
       <div><dt>Weighted price paid</dt><dd>{stats.weightedPrice?.toFixed(2)}p/l</dd></div>
       <div><dt>Average refill</dt><dd>{money(stats.averageCost!)}</dd></div>
       <div><dt>Average gap between visits</dt><dd>{stats.averageGap===null?'Need two visits':stats.averageGap.toFixed(1)+' days'}</dd></div>
       <div><dt>Low / high (p/l)</dt><dd>{stats.lowest?.toFixed(2)} / {stats.highest?.toFixed(2)}</dd></div>
       <div><dt>Estimated net savings</dt><dd>{stats.compared?money(stats.savings):'No comparison'}</dd></div>
     </dl>
     <p className="small">Receipt totals take priority. Weighted price = total spend ÷ litres.
       {stats.compared>0 && <> Across {stats.compared} compared visits, estimated pump savings were {money(stats.pump)} before {money(stats.travel)} in extra travel costs.</>}
     </p>
     <Suspense fallback={<p role="status">Loading spending chart…</p>}><SpendingChart records={stats.records} economy={economy}/></Suspense>
   </>}
 </>}
 <div className="insights-budget">
   {savedBudget>0&&<>
     <div className="insights-heading"><strong>This month · all vehicles</strong><span>{money(budgetInfo.spent/100)} of {money(savedBudget/100)}</span></div>
     <progress aria-label="Monthly budget used" max={savedBudget} value={Math.min(savedBudget,budgetInfo.spent)}/>
     <p>{budgetInfo.percentage.toFixed(0)}% used · {budgetInfo.remaining===0?'Budget reached':money(Math.abs(budgetInfo.remaining)/100)+(budgetInfo.remaining<0?' over budget':' remaining')}</p>
   </>}
   {budgetInfo.projection!==null&&<p className="small">Estimated month-end spend for all vehicles is {money(budgetInfo.projection/100)} at this month’s daily rate. Missing visits and future driving can change it.</p>}
 <Disclosure title="Monthly fuel budget"><form onSubmit={e=>{e.preventDefault();const n=Number(budget);if(!Number.isFinite(n)||n<0||n>100000){setMessage('Enter a monthly budget from £0 to £100,000.');return;}const pence=Math.round(n*100);if(writeLocal(personalKeys.budget,pence)){setSavedBudget(pence);setMessage(pence?'Monthly budget saved.':'Budget disabled.');}else setMessage('Could not save this budget.');}}><label className="personal-label">Budget for all vehicles (£, 0 disables)<input type="number" min="0" max="100000" step="0.01" value={budget} onChange={e=>setBudget(e.target.value)}/></label><button className="secondary">Save budget</button></form>
     {budgetInfo.projection===null&&<p className="small">Not enough recorded coverage for a month-end estimate.</p>}
   </Disclosure>
 </div>
 {rangeValid&&<Disclosure title="Recorded fuel economy">
   <p>Uses complete full-tank intervals within the selected period for each vehicle, including partial fills. Record every fill and both full-tank odometer readings. Same-day sequences, decreasing mileages and implausible results are excluded.</p>
   {economy.length?<><p><strong>{(measuredCost/measuredMiles).toFixed(2)}p per mile</strong> across {measuredMiles.toLocaleString('en-GB')} measured miles. Costs use refills after each starting tank through the next full tank.</p>
     <div className="refuel-history">{economy.slice(-20).reverse().map(p=><p key={p.id}>{p.completed.slice(0,10)} · {names.get(p.vehicleId)} · <strong>{p.mpg.toFixed(1)} UK MPG</strong> ({p.miles.toFixed(1)} miles / {p.litres.toFixed(2)} litres)</p>)}</div>
   </>:<p>Insufficient full-tank records for this selection. Vehicle MPG in My Garage remains your estimate.</p>}
 </Disclosure>}
 <Disclosure title="Savings Milestones" icon={<Award size={18}/>}><div className="savings-milestones">{milestones.map(m=><span key={m.name} className={summary.achieved.includes(m.name)?'earned':''}><Award size={16}/>{m.name}<small>{m.amount?money(m.amount):'First recorded visit'}</small></span>)}</div>{next&&next.amount>0&&<label className="savings-gauge">Progress to {next.name}<progress value={Math.max(0,summary.total)} max={next.amount}/></label>}<p>All-time net estimated savings: {money(summary.total)}. Biggest: {money(summary.biggest)}. Uncompared purchases do not invent savings.</p></Disclosure>
 {rangeValid&&stats.count>0&&<><h3>Refuel history</h3><div className="refuel-history">{stats.records.slice(0,visible).map(r=><article key={r.id}><div className="refuel-title"><div><strong>{r.station||'Station not recorded'}</strong><small>{r.completed.slice(0,10)} · {r.vehicleName??'Unassigned vehicle'} · {fuelName[r.fuel]}</small></div><strong>{money(paidPence(r)/100)}<small>{r.litres.toFixed(2)} litres</small></strong></div><p>{r.price.toFixed(2)}p/l{r.odometer!==undefined?` · ${r.odometer.toLocaleString('en-GB')} miles`:''}{r.fullTank?' · Full tank':''}</p>{!r.manual&&<Disclosure title={<>{money(refuelSaving(r))} estimated net saving against {r.alternative}</>}><p>Alternative: {r.referencePrice}p/l. Extra travel fuel cost: {money(r.travelCost)}.</p><p>FuelScope collected: {dateTime(r.collected)}<br/>Station updated: {dateTime(r.retailerUpdated)}<br/>Alternative updated: {dateTime(r.referenceUpdated)}</p></Disclosure>}{r.notes&&<p>{r.notes}</p>}<div className="personal-actions"><button className="text-button" onClick={()=>{setEdit(r);setEditing(true);}}>Edit</button><button className="text-button" onClick={()=>confirmation.ask('Delete this refuel? Spending, economy and milestones will be recalculated.',()=>{if(persist(readRefuels().filter(p=>p.id!==r.id))&&edit?.id===r.id){setEditing(false);setEdit(null);}})}>Delete</button></div></article>)}{stats.records.length>visible&&<button className="secondary" onClick={()=>setVisible(n=>n+50)}>Show more refuels ({stats.records.length-visible} remaining)</button>}</div></>}
 </section>;
}
