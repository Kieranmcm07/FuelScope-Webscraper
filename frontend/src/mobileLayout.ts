export const mobileQuery='(max-width: 767px), (max-width: 1023px) and (max-height: 500px) and (pointer: coarse)';
export const sheetPositions=['collapsed','half','expanded'] as const;
export type SheetPosition=typeof sheetPositions[number];
export function readSheetPosition(store:Pick<Storage,'getItem'>):SheetPosition{try{const value=store.getItem('fuelscope-mobile-sheet');return sheetPositions.includes(value as SheetPosition)?value as SheetPosition:'collapsed';}catch{return 'collapsed';}}
export function sheetGeometry(workspace:number,controls:number,previewHeight=0){
 const available=Math.max(0,workspace),expanded=Math.max(0,available-Math.min(controls+32,available*.6));
 const collapsed=Math.min(64+Math.max(0,previewHeight),expanded),half=Math.min(expanded,Math.max(collapsed+32,available*.53));
 return {collapsed,half,expanded};
}
export function nearestSheet(height:number,geometry:ReturnType<typeof sheetGeometry>):SheetPosition{return sheetPositions.reduce((a,b)=>Math.abs(geometry[b]-height)<Math.abs(geometry[a]-height)?b:a);}
export function stepSheet(position:SheetPosition,direction:1|-1):SheetPosition{return sheetPositions[Math.max(0,Math.min(2,sheetPositions.indexOf(position)+direction))];}
export function keyboardVisible(layoutHeight:number,visualHeight:number,editing:boolean,scale:number){return editing&&scale===1&&layoutHeight-visualHeight>120;}

/** Read only on explicit camera actions, never on sheet drags or polling. */
export function mapInsets(height:number,controlsBottom:number,sheetTop:number){
 const top=Math.max(12,Math.min(controlsBottom+12,height*.4));
 const bottom=Math.max(12,Math.min(height-sheetTop+12,Math.max(12,height-top-64)));
 return {top,bottom};
}

/** Overlay-only measurements: never resize or reposition the underlying map. */
export function mobileMapLayout(workspace:number,controlsBottom:number,sheetHeight:number){
 const sheetTop=workspace-sheetHeight-10,controlsTop=controlsBottom+24;
 const room=Math.max(0,sheetTop-controlsTop-8);return {sheetTop,controlsTop,attributionTop:controlsBottom+3,room,mode:room>=188?'full':room>=92?'normal':room>=44?'compact':'none'};
}
