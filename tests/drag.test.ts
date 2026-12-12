import {expect,it,vi} from 'vitest'
import {CAPITAL,initialState,tileById} from '../src/game'
import {destinations,dropUnit,unitDrag} from '../src/drag'

it('separates companies on the same hex and enforces their movement budgets',()=>{
 const s=initialState(42)
 for(const id of [1,2])s.realm.armies.push({tile:CAPITAL,id,spent:0,count:10,leader:false,heavy:true})
 expect(destinations(s,2).size).toBe(6)
 const n=dropUnit(s,2,'26,25')
 expect(n.realm.armies.map(a=>a.tile)).toEqual([CAPITAL,'26,25'])
 expect(n.scout.tile).toBe(CAPITAL)
 const end=dropUnit(n,2,'27,25')
 expect(destinations(end,2).size).toBe(0)
 expect(dropUnit(end,2,'26,25')).toBe(end)
 expect(dropUnit(s,0,'0,0')).toBe(s)
})

it('captures a Pioneer drag, ignores an invalid release and cancels on Escape',()=>{
 const s=initialState(42),onDrop=vi.fn(),onInspect=vi.fn()
 const element=()=>Object.assign(new EventTarget(),{classList:{add(){},remove(){}},style:{},append(){},remove(){}})
 const board=Object.assign(element(),{setPointerCapture(){},hasPointerCapture(){return true},releasePointerCapture(){},closest:(name:string)=>name==='main'?board:{dataset:{unit:'0',tile:CAPITAL}}})
 const win=new EventTarget()
 vi.stubGlobal('window',win)
 vi.stubGlobal('document',{body:element(),createElement:element})
 const pointer=(type:string,x:number)=>board.dispatchEvent(Object.assign(new Event(type),{clientX:x,clientY:0,isPrimary:true,pointerId:1,button:0}))
 const cleanup=unitDrag(board as unknown as HTMLElement,()=>({state:s,onDrop,onInspect,army:0,disabled:false}),id=>{
   const t=tileById(id,s)!
   return {x:(t.q-25)*100,y:(t.r-25)*100,rx:49,ry:49}
 })
 try{
   pointer('pointerdown',0);pointer('pointerup',0)
   expect(onInspect).toHaveBeenCalledWith(CAPITAL,0)
   pointer('pointerdown',0);pointer('pointermove',100);pointer('pointerup',900)
   pointer('pointerdown',0);pointer('pointermove',100)
   win.dispatchEvent(Object.assign(new Event('keydown'),{key:'Escape'}))
   pointer('pointerup',100)
   expect(onDrop).not.toHaveBeenCalled()
   pointer('pointerdown',0);pointer('pointermove',100);pointer('pointerup',100)
   expect(onDrop).toHaveBeenCalledTimes(1)
   expect(onDrop.mock.calls[0][0].scout).toEqual({tile:'26,25',moves:3})
 }finally{cleanup();vi.unstubAllGlobals()}
})
