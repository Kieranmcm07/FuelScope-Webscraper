import {candidates,type Geometry,type Site} from './routeGeometry';

self.onmessage=({data}:{data:{route:Geometry;stations:Site[];radius:number}})=>{
  try{self.postMessage({rows:candidates(data.route,data.stations,data.radius)});}
  catch{self.postMessage({error:'Search limit reached. Try a narrower corridor or simpler track.'});}
};
