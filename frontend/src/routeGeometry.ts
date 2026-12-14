import type {Station} from './types';

export type Point={latitude:number;longitude:number};
export type Geometry={source:'gpx'|'provider';points:Point[];progress:number[];miles:number;sparse:boolean};
export type Site=Pick<Station,'id'|'latitude'|'longitude'|'price'|'price_warning'|'name'|'brand'|'updated_at'|'postcode'>;
export type Candidate=Site & {offset:number;progress:number;repeated:boolean};
export const MAX_POINTS=10000;
const RAD=Math.PI/180, EARTH=3958.7613;

function miles(a:Point,b:Point){
  const h=Math.sin((b.latitude-a.latitude)*RAD/2)**2+
    Math.cos(a.latitude*RAD)*Math.cos(b.latitude*RAD)*Math.sin((b.longitude-a.longitude)*RAD/2)**2;
  return EARTH*2*Math.asin(Math.sqrt(h));
}

export function geometry(points:Point[]):Geometry{
  if(points.length<2||points.length>MAX_POINTS)throw Error('Use 2 to 10,000 route points.');
  const progress=[0];
  let sparse=false;
  for(let i=0;i<points.length;i++){
    const {latitude,longitude}=points[i];
    if(!(latitude>=49&&latitude<=61&&longitude>=-9&&longitude<=3))throw Error('Coordinates are outside UK fuel coverage.');
    if(!i)continue;
    const length=miles(points[i-1],points[i]);
    if(length>50)throw Error('Gap over 50 miles. Export a more detailed track.');
    if(length>1)sparse=true;
    progress.push(progress[i-1]+length);
  }
  const total=progress[progress.length-1];
  if(total<.01||total>5000)throw Error('Use a track between 0.01 and 5,000 miles.');
  return {source:'gpx',points,progress,miles:total,sparse};
}

// Local tangent-plane projection per segment, never a road or detour length.
// Expand each segment's spatial buckets conservatively even at 61 degrees north.
export function candidates(route:Geometry,sites:Site[],radius:number):Candidate[]{
  if(!(radius>0&&radius<=5)||sites.length>20000||route.points.length>MAX_POINTS)throw Error('Outside search limits.');
  const buckets=new Map<number,Site[]>(),found=new Map<string,Candidate>(),last=new Map<string,number>();
  const bucket=(v:number)=>Math.floor(v*10);
  for(const site of sites){
    const key=bucket(site.latitude)*1000+bucket(site.longitude);
    if(!buckets.has(key))buckets.set(key,[]);
    buckets.get(key)!.push(site);
  }
  let checks=0;
  for(let i=1;i<route.points.length;i++){
    const a=route.points[i-1],b=route.points[i];
    const sy=EARTH*RAD,sx=sy*Math.cos((a.latitude+b.latitude)*RAD/2);
    const dx=(b.longitude-a.longitude)*sx,dy=(b.latitude-a.latitude)*sy;
    const length2=dx*dx+dy*dy;
    if(!length2)continue;
    const left=bucket(Math.min(a.longitude,b.longitude)-radius/sx),right=bucket(Math.max(a.longitude,b.longitude)+radius/sx);
    const top=bucket(Math.max(a.latitude,b.latitude)+radius/sy),bottom=bucket(Math.min(a.latitude,b.latitude)-radius/sy);
    for(let y=bottom;y<=top;y++)for(let x=left;x<=right;x++){
      const nearby=buckets.get(y*1000+x);
      if(!nearby)continue;
      for(const site of nearby){
        if(++checks>4000000)throw Error('Track too dense. Use a smaller corridor or a simplified GPX.');
        const px=(site.longitude-a.longitude)*sx,py=(site.latitude-a.latitude)*sy;
        const t=Math.max(0,Math.min(1,(px*dx+py*dy)/length2));
        const offset=Math.hypot(px-t*dx,py-t*dy);
        if(offset>radius)continue;
        const old=found.get(site.id);
        const progress=route.progress[i-1]+t*(route.progress[i]-route.progress[i-1]);
        // A reversal may revisit the same place on consecutive segments.
        if(old&&(last.get(site.id)!<i-1||Math.abs(old.offset-offset)<1e-6&&progress-old.progress>.01))old.repeated=true;
        last.set(site.id,i);
        if(old&&old.offset<=offset+1e-8)continue;
        found.set(site.id,{...site,offset,progress,repeated:old?.repeated??false});
      }
    }
  }
  return [...found.values()].sort((a,b)=>a.progress-b.progress||a.offset-b.offset);
}
