import coverage from './ukCoverage.json' with {type:'json'};
import {geometry,MAX_POINTS,type Point} from './routeGeometry.ts';

export const MAX_BYTES=2*1024*1024;

// This mask is a coverage check, not a border determination. Allow one adjacent
// occupied tile for roads near coasts and conservative ONS boundary exclusions.
function covered({latitude,longitude}:Point){
  const y=Math.floor(latitude*50)-2450,x=Math.floor(longitude*50);
  for(let row=y-1;row<=y+1;row++){
    const spans=coverage[row]??[];
    for(let i=0;i<spans.length;i+=2)if(x>=spans[i]-1&&x<=spans[i+1]+1)return true;
  }
  return false;
}

export function parseGPX(text:string){
  if(text.length>MAX_BYTES||/<!DOCTYPE|<!ENTITY|<\?xml-stylesheet/i.test(text))throw Error('Use a plain GPX file without DTDs, entities or stylesheets.');
  return readGPXDocument(new DOMParser().parseFromString(text,'application/xml'));
}

export function readGPXDocument(doc:Document){
  const root=doc.documentElement;
  if(root.localName!=='gpx'||(root.hasAttribute('version')&&!['1.0','1.1'].includes(root.getAttribute('version')!))||doc.getElementsByTagName('parsererror').length||
    (root.namespaceURI&&!/^http:\/\/www\.topografix\.com\/GPX\/1\/[01]$/.test(root.namespaceURI)))
    throw Error('Invalid GPX. Export a GPX 1.0 or 1.1 route or track.');
  const children=(parent:Element,name:string)=>Array.from(parent.children).filter(c=>c.localName===name);
  const tracks=children(root,'trk'),routes=children(root,'rte');
  if(tracks.length+routes.length!==1)throw Error('Choose a file containing just one route or track.');
  const segments=tracks.length?children(tracks[0],'trkseg'):routes;
  if(segments.length!==1)throw Error('Separate track segments cannot be joined safely. Export one continuous segment.');
  const nodes=children(segments[0],tracks.length?'trkpt':'rtept');
  if(nodes.length>MAX_POINTS)throw Error('Use at most 10,000 route points.');
  function coordinate(point:Element,key:string){
    const value=point.getAttribute(key)?.trim()??'';
    if(!/^[+-]?(?:\d+(?:\.\d*)?|\.\d+)$/.test(value))throw Error('Missing or invalid GPX coordinates.');
    return Number(value);
  }
  const route=geometry(nodes.map(p=>({latitude:coordinate(p,'lat'),longitude:coordinate(p,'lon')})));
  if(!covered(route.points[0])||!covered(route.points[route.points.length-1]))
    throw Error('Start and finish within UK fuel coverage.');
  if(!route.points.every(covered))route.sparse=true;
  return route;
}

export async function importGPX(file:File){
  if(!/\.gpx$/i.test(file.name)||file.size<1||file.size>MAX_BYTES)throw Error('Choose a .gpx file up to 2 MiB.');
  const text=new TextDecoder('utf-8',{fatal:true}).decode(await file.arrayBuffer());
  return parseGPX(text);
}
