import {android} from './platform.ts';
import {createBackup,MAX_BACKUP_BYTES} from './personalBackup.ts';

export async function saveLocalBackup(){
   if(!android)return 'Android storage unavailable.';
   try{
     const content=JSON.stringify(createBackup(),null,2);
     if(new Blob([content]).size>MAX_BACKUP_BYTES){return 'Backup exceeds the 4 MB import limit.';}
     const result=await android.save({kind:'json',content});
     return result.saved?'Backup saved. Keep it private.':'Save cancelled.';
   }catch{return 'Could not save the backup. Please retry.';}
 }
