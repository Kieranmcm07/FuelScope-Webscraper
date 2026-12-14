import {paidPence, periodRange} from './fuelSpending.ts';
import {refuelSaving, type Refuel} from './personalData.ts';

// Compare the same calendar days, even when the previous month was shorter.
export function calendarInsights(records:Refuel[],today:string,vehicleId='') {
  const [previousStart,previousEnd]=periodRange('previous',today);
  const days=Math.min(Number(today.slice(8)),Number(previousEnd.slice(8)));
  const current=today.slice(0,7), previous=previousStart.slice(0,7);
  let month=0, year=0, recent=0, prior=0, hasRecent=false, hasPrior=false;
  for(const r of records){
    const date=r.completed.slice(0,10);
    if(date>today || (vehicleId && r.vehicleId!==vehicleId))continue;
    const pence=paidPence(r);
    if(date.startsWith(today.slice(0,4)))year+=pence;
    if(date.startsWith(current))month+=pence;
    if(Number(date.slice(8))>days)continue;
    if(date.startsWith(current)){recent+=pence;hasRecent=true;}
    if(date.startsWith(previous)){prior+=pence;hasPrior=true;}
  }
  return {month,year,days,change:hasRecent&&hasPrior?recent-prior:null};
}

function csvField(value:string|number|undefined){
  if(value===undefined)return '';
  if(typeof value==='number')return String(value);
  // Quote all text. Neutralise spreadsheet formulas after leading whitespace/control characters.
  const prefix=/^[\s\p{Cc}\p{Cf}]*[=+@\-＝＋＠－]|^[\t\r\n]/u.test(value)?"'":'';
  return '"'+prefix+value.replaceAll('"','""')+'"';
}

export function refuelCsv(rows:Refuel[]){
  const header=['Date','Vehicle','Fuel','Station','Litres','Price (p/l)','Paid (GBP)','Odometer (miles)',
    'Full tank','Comparison station','Comparison (p/l)','Extra travel (GBP)','Estimated net saving (GBP)','Notes'];
  return '\uFEFF'+[header.join(','),...rows.map(r=>[
    r.completed.slice(0,10),r.vehicleName,r.fuel,r.station,r.litres,r.price,paidPence(r)/100,r.odometer,
    r.fullTank===undefined?'':r.fullTank?'Yes':'No',r.alternative,r.manual?undefined:r.referencePrice,
    r.manual?undefined:r.travelCost,r.manual?undefined:Math.round(refuelSaving(r)*100)/100,r.notes,
  ].map(csvField).join(','))].join('\r\n')+'\r\n';
}

export function downloadRefuels(rows:Refuel[]){
  const url=URL.createObjectURL(new Blob([refuelCsv(rows)],{type:'text/csv;charset=utf-8'}));
  const link=document.createElement('a');
  link.href=url;
  link.download='FuelScope-refuels.csv';
  try{link.click();}finally{setTimeout(()=>URL.revokeObjectURL(url),1000);}
}
