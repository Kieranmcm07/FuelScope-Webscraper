import {android} from './platform.ts';
import {createBackup,MAX_BACKUP_BYTES} from './personalBackup.ts';

const backupTime='fuelscope-local-export-at';
export function lastBackup(){
  try{
    const date=Number(localStorage.getItem(backupTime));
    if(date>0&&date<=Date.now())return 'Last Android backup saved here: '+new Date(date).toLocaleString('en-GB')+'. Check you still have the file.';
  }catch{/* Storage may be unavailable. */}
  return 'No confirmed backup date for this installation.';
}

export async function saveLocalBackup(){
   if(!android)return 'Android storage unavailable.';
   try{
     const content=JSON.stringify(createBackup(),null,2);
     if(new Blob([content]).size>MAX_BACKUP_BYTES){return 'Backup exceeds the 4 MB import limit.';}
     const result=await android.save({kind:'json',content});
     if(result.saved){
       try{localStorage.setItem(backupTime,String(Date.now()));}catch{/* File was saved independently. */}
     }
     return result.saved?'Backup saved. Keep it private.':'Save cancelled.';
   }catch{return 'Could not save the backup. Please retry.';}
 }
