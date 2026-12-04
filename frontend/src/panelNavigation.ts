/** Browser history traversal is asynchronous. Queue the latest intent until popstate. */
export function panelNavigation<T extends string>(effects:{change:(stack:T[],direction:'forward'|'back')=>void;push:(stack:T[])=>void;go:(delta:number)=>void;opened:()=>void}){
 let stack:T[]=[],pending=false,queued:T|null|undefined;
 const open=(panel:T|null)=>{
  if(pending){queued=panel;return;}
  if(panel===null){if(stack.length){pending=true;effects.change([],'back');effects.go(-stack.length);}return;}
  if(stack.at(-1)===panel)return;
  stack=[...stack,panel];effects.push(stack);effects.change(stack,'forward');effects.opened();
 };
 return {open,back(){if(pending||!stack.length)return;pending=true;effects.go(-1);},
  pop(next:T[]){const direction=next.length<stack.length?'back':'forward';stack=next;pending=false;effects.change(stack,direction);const request=queued;queued=undefined;if(request!==undefined)open(request);}
 };
}
