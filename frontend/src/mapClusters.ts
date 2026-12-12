import type {MapCluster} from './types.ts';
export type MapPoint = { id: string; x: number; y: number; weight?:number };
/** Grid clusters have fixed centres so adjacent markers cannot overlap. No station is omitted. */
export function clusterPoints<T extends MapPoint>(points: T[], width = 104, height = 56, exact=false): { x: number; y: number; points: T[] }[] {
  const cells = new Map<string, { x: number; y: number; points: T[] }>();
  for (const point of points) {
    const col = Math.floor(point.x / width), row = Math.floor(point.y / height), key = `${col}:${row}`;
    const cell = cells.get(key) ?? { x: (col + .5) * width, y: (row + .5) * height, points: [] };
    cell.points.push(point); cells.set(key, cell);
  }
  // Singleton markers keep their exact coordinates; merge neighbouring cells whose icons collide.
  const groups = [...cells.values()].map(c => c.points.length === 1 ? { ...c, x: c.points[0].x, y: c.points[0].y } : exact ? {...c,x:c.points.reduce((n,p)=>n+p.x,0)/c.points.length,y:c.points.reduce((n,p)=>n+p.y,0)/c.points.length} : c);
  let changed = true;
  while (changed) {
    changed = false;
    for (let a = 0; a < groups.length; a++) {
      for (let b = a + 1; b < groups.length; b++) {
        if (Math.abs(groups[a].x - groups[b].x) >= width || Math.abs(groups[a].y - groups[b].y) >= height) continue;
        const first = groups[a], second = groups[b], firstWeight=first.points.reduce((n,p)=>n+(p.weight??1),0),secondWeight=second.points.reduce((n,p)=>n+(p.weight??1),0),count=firstWeight+secondWeight;
        first.x = (first.x * firstWeight + second.x * secondWeight) / count;
        first.y = (first.y * firstWeight + second.y * secondWeight) / count;
        first.points.push(...second.points); groups.splice(b, 1); changed = true; break;
      }
      if (changed) break;
    }
  }
  return groups;
}

/** One dimension contract for both Leaflet icons and collision spacing (including outlines). */
export function markerDimensions(mobile:boolean,single=true){return mobile?{width:single?104:96,height:38,gapX:116,gapY:50}:{width:140,height:48,gapX:152,gapY:70};}
export function nearbyMarkerDimensions(priceOnly:boolean){return {width:priceOnly?76:102,height:36,gapX:priceOnly?86:112,gapY:46};}
export function localMarkerDimensions(single:boolean,compact:boolean,zoom:number){
 const width=single?(compact&&zoom>=12?96:102):(compact?76:90);
 return {width,height:36,gapX:width+10,gapY:46};
}
/** Exact local positions and smaller cluster footprints avoid grid-driven overgrouping. */
export function clusterNearbyPoints<T extends MapPoint>(points:T[],compact:boolean,zoom:number){
 const dimensions=(count:number)=>localMarkerDimensions(count===1,compact,zoom);
 if(points.length>400){const box=dimensions(1);return clusterPoints(points,box.gapX,box.gapY,true);}
 const groups=[...points].sort((a,b)=>a.id.localeCompare(b.id)).map(point=>({x:point.x,y:point.y,points:[point]}));
 let changed=true;
 while(changed){changed=false;
  for(let a=0;a<groups.length&&!changed;a++)for(let b=a+1;b<groups.length;b++){
   const first=groups[a],second=groups[b],one=dimensions(first.points.length),two=dimensions(second.points.length);
   if(Math.abs(first.x-second.x)>=(one.width+two.width)/2+10||Math.abs(first.y-second.y)>=(one.height+two.height)/2+10)continue;
   const count=first.points.length+second.points.length;
   first.x=(first.x*first.points.length+second.x*second.points.length)/count;first.y=(first.y*first.points.length+second.y*second.points.length)/count;
   first.points.push(...second.points);groups.splice(b,1);changed=true;break;
  }
 }
 return groups;
}
/** Focus practical local choices, keeping the cheapest and origin in view; Fit results shows all. */
export function localFocusStations<T extends {id:string;price:number;distance:number|null}>(stations:T[]){
 const closest=[...stations].sort((a,b)=>(a.distance??Infinity)-(b.distance??Infinity)||a.id.localeCompare(b.id)).slice(0,5);
 const cheapest=[...stations].sort((a,b)=>a.price-b.price||a.id.localeCompare(b.id))[0];
 return cheapest&&!closest.some(s=>s.id===cheapest.id)?[...closest,cheapest]:closest;
}
/** Local groups contain every station; show choices immediately. National samples still zoom. */
export function immediateClusterChoices(local:boolean,count:number,members:number){return local&&count>1&&members===count;}
/** Backend groups may contain only a sample of members. Never derive their count or minimum from that sample. */
export function declutterServerClusters(groups:MapCluster[],project:(lat:number,lng:number)=>{x:number;y:number},unproject:(x:number,y:number)=>{lat:number;lng:number},mobile:boolean):MapCluster[]{
 const {gapX,gapY}=markerDimensions(mobile);
 const points=groups.map(group=>({...project(group.latitude,group.longitude),id:group.id,weight:group.count,group}));
 return clusterPoints(points,gapX,gapY).map(cell=>{
  if(cell.points.length===1)return cell.points[0].group;
  const children=cell.points.map(p=>p.group),centre=unproject(cell.x,cell.y),members=new Map(children.flatMap(g=>[...g.members,...(g.station?[g.station]:[])]).map(s=>[s.id,s]));
  const price=Math.min(...children.map(g=>g.price));
  return {id:'display:'+JSON.stringify(children.map(g=>g.id).sort()),count:children.reduce((sum,g)=>sum+g.count,0),price,price_warning:children.some(g=>g.price===price&&g.price_warning),latitude:centre.lat,longitude:centre.lng,station:null,members:[...members.values()],bounds:[[Math.min(...children.map(g=>g.bounds[0][0])),Math.min(...children.map(g=>g.bounds[0][1]))],[Math.max(...children.map(g=>g.bounds[1][0])),Math.max(...children.map(g=>g.bounds[1][1]))]]};
 });
}
