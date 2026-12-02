// Only actual published snapshots for the exact same area/fuel are comparable.
export type AreaRecord={key:string;points:[number,number,number][]};
export function recordArea(previous:AreaRecord|null,key:string,price:number,count:number,stamp:string) {
 const time=Date.parse(stamp),window=30*86400000;
 const valid=previous?.key===key&&Array.isArray(previous.points)?previous.points.filter(p=>Array.isArray(p)&&p.length===3&&p.every(Number.isFinite)):[];
 if(!Number.isFinite(time)||!Number.isFinite(price)||price<=0)return {record:previous,monthlyLow:false};
 if(valid.at(-1)&&valid.at(-1)![0]>=time)return {record:previous,monthlyLow:false};
 const points=valid.filter(p=>p[0]>=time-window-600000&&p[0]<time).sort((a,b)=>a[0]-b[0]);
 const complete=points.length>0&&points[0][0]<=time-window&&count>0&&points.every((p,i)=>p[2]>0&&((points[i+1]?.[0]??time)-p[0]<=600000));
 const monthlyLow=complete&&price<Math.min(...points.filter(p=>p[0]>=time-window).map(p=>p[1]));
 return {record:{key,points:[...points,[time,price,count] as [number,number,number]].slice(-9000)},monthlyLow};
}
