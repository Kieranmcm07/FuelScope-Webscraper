import {android,websiteOrigin} from '../platform';
import {useState} from 'react';
import {Share2} from 'lucide-react';
import {formatPrice,fuelName,priceWarning,type Station} from '../types';
import {stationLink} from '../stationInsights';
import Disclosure from './Disclosure';

function downloadCard(lines:string[]){
  const canvas=document.createElement('canvas');
  canvas.width=1080;canvas.height=600;
  const ctx=canvas.getContext('2d');
  if(!ctx)throw new Error();
  ctx.fillStyle='#091c36';ctx.fillRect(0,0,1080,600);
  ctx.fillStyle='#48bdde';ctx.fillRect(0,0,1080,10);
  const sizes=[38,48,36,84,32,29,26];
  lines.forEach((line,i)=>{
    ctx.font=(i<4?'bold ':'')+sizes[i]+'px Arial, sans-serif';
    ctx.fillStyle=i===0?'#75dafe':i===3?'#ffcf66':'white';
    ctx.fillText(line,48,[76,166,226,346,420,482,550][i],984);
  });
  const a=document.createElement('a');
  const url=canvas.toDataURL('image/png');
  if(android)return android.save({kind:'png',content:url.split(',')[1]});
  a.download='FuelScope-station.png';a.href=url;a.click();
}

export default function StationShare({station:s,collected}:{station:Station;collected?:string|null}){
  const [message,setMessage]=useState('');
  const link=stationLink(websiteOrigin(),s.id,s.fuel);
  const lines=['FuelScope   /   Reported price',s.name,s.brand+' · '+s.postcode,
    fuelName[s.fuel]+'   '+formatPrice(s.price)+'p/l',
    'Collected '+(collected?new Date(collected).toLocaleString('en-GB',{timeZone:'Europe/London'}):'unknown')+' UK time',
    s.price_warning?'Unusual price. Confirm at the forecourt.':'Snapshot only. Prices may have changed.',
    'Source: UK Government Fuel Finder · Open Government Licence v3.0'];
  async function act(action:'copy'|'share'|'card'){
    setMessage('');
    try{
      if(action==='copy'){await navigator.clipboard.writeText(link);setMessage('Link copied.');}
      else if(action==='share'){
        const data={title:'FuelScope',url:link,text:collected?lines.join('\n'):s.name};
        await (android?android.share(data):navigator.share(data));
      }
      else await downloadCard(lines);
    }catch(e){
      if(!(e instanceof DOMException&&e.name==='AbortError'))setMessage('Unable to share automatically. Copy the link below.');
    }
  }
  return <Disclosure title="Share station" icon={<Share2 size={18}/>}>
    <div className="station-share">
      {collected&&<p>{lines[3]} · {lines[4]}. {s.price_warning?priceWarning:lines[5]}</p>}
      <div className="personal-actions">
        <button className="secondary" onClick={()=>act('copy')}>Copy link</button>
        {(android||typeof navigator.share==='function')&&<button className="primary" onClick={()=>act('share')}>Share</button>}
        {collected&&<button className="secondary" onClick={()=>act('card')}>Save price card</button>}
      </div>
      <span role="status">{message}</span>
      <input aria-label="Station link" readOnly value={link} onFocus={e=>e.target.select()}/>
    </div>
  </Disclosure>;
}
