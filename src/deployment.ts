import type {Battle,Squad} from './battle'
import {cells,columns} from './battleMap'

export const formations=['Line','Wedge','Spread'] as const
export function canPlace(b:Battle,pos:number,unit?:Squad){
 return !!b.deploying&&Number.isInteger(pos)&&pos>=0&&pos<cells&&pos%columns<(unit?.perks?.includes('Vanguard')?4:3)&&!b.walls.includes(pos)&&!b.squads.some(u=>u.pos===pos&&u.enemy)
}
export function place(b:Battle,id:number,pos:number){
 const unit=b.squads.find(u=>!u.enemy&&u.id===id)
 if(!unit||!canPlace(b,pos,unit)||unit.pos===pos)return b
 const other=b.squads.find(u=>u.pos===pos)
 if(other&&!canPlace(b,unit.pos,other))return b
 return {...b,squads:b.squads.map(u=>u.id===id?{...u,pos}:u.pos===pos?{...u,pos:unit.pos}:u)}
}
export function formation(b:Battle,shape:typeof formations[number]){
 if(!b.deploying)return b
 const n=structuredClone(b)
 const units=n.squads.filter(u=>!u.enemy)
 const rows=shape==='Spread'?[1,9,3,7,5,0,10,4,6,2]:[5,4,6,3,7,2,8,1,9,0]
 units.forEach((u,i)=>{
   const row=rows[i]
   const col=shape==='Wedge'?Math.max(0,2-Math.abs(row-5)):1
   // Column B is always clear of walls in newly generated battles.
   u.pos=row*columns+col
   if(!canPlace(b,u.pos))u.pos=row*columns+1
 })
 return n
}
export function startCombat(b:Battle):Battle{
 return b.deploying?{...b,deploying:false}:b
}
