const key='fuelscope-welcome-seen';
/** Returning visitors and verification links keep their existing entry flow. */
export function offerWelcome(store:Pick<Storage,'getItem'|'setItem'>,query=''){
 try{
  if(query||store.getItem(key))return false;
  const returning=['fuelscope-settings','fuelscope-favourites','fuelscope-filters'].some(k=>store.getItem(k)!==null);
  store.setItem(key,'1');return !returning;
 }catch{return false;} // Don't repeat an automatic guide when storage is blocked.
}
