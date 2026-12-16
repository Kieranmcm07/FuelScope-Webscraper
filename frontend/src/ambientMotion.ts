/** One document listener; ambient layers never drive React renders or map updates. */
export function installAmbientVisibility(doc:Pick<Document,'hidden'|'documentElement'|'addEventListener'|'removeEventListener'>=document){
 const update=()=>{doc.documentElement.dataset.pageVisible=doc.hidden?'false':'true';};
 update();doc.addEventListener('visibilitychange',update);
 return()=>{doc.removeEventListener('visibilitychange',update);delete doc.documentElement.dataset.pageVisible;};
}
