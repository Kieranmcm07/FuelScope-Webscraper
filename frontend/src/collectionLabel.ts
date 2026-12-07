import type {Status} from './types';
/** Collection state is independent of the visitor's connection and retailer timestamps. */
export function collectionLabel(status:Status|null|undefined,offline=false,connectionError=false){
 if(status?.mode==='demo')return 'Demo data';
 if(offline)return 'Offline · retained prices';
 if(connectionError)return 'Connection lost · retained prices';
 if(!status?.last_success)return 'Prices unavailable';
 if(status.error)return 'Collection failed · retained prices';
 if(status.stale)return 'Collection delayed';
 if(status.refreshing)return 'Collecting · current snapshot shown';
 return 'Collected';
}
