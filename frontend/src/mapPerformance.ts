/** Public-API camera comparison: movement never implies a canvas resize. */
export type Camera={lat:number;lng:number;zoom:number};
export function cameraChanged(a:Camera|undefined,b:Camera){return !a||Math.abs(a.lat-b.lat)>1e-9||Math.abs(a.lng-b.lng)>1e-9||Math.abs(a.zoom-b.zoom)>1e-6;}
export function zoomStep(current:number,target:number,elapsed:number){const next=current+(target-current)*(1-Math.exp(-Math.min(elapsed,40)/45));return Math.abs(next-target)<.003?target:next;}
export function markerKey(group:{id:string;station:{id:string}|null;members:{id:string}[]}){return group.station?'station:'+group.station.id:group.members.length?'cluster:'+group.members.map(s=>s.id).sort().join('|'):'cell:'+group.id;}
/** Known missing decorative images only. Unknown sprites remain observable warnings. */
export function missingMapImage(id:string){
 if(id!=='circle-11'&&id!=='wood-pattern')return null;
 const size=16,data=new Uint8Array(size*size*4);
 if(id==='circle-11')for(let y=0;y<size;y++)for(let x=0;x<size;x++)if((x-7.5)**2+(y-7.5)**2<25)data.set([175,188,202,255],(y*size+x)*4);
 // Wood texture is optional decoration. A transparent pattern keeps the landuse fill.
 return {width:size,height:size,data};
}
