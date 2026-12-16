import {hasLegend} from './experience'
import type {Battle,Squad} from './battle'
import {cells,columns} from './battleMap'

export const formations=['Line','Wedge','Spread'] as const
export function deploymentWidth(b:Battle,unit?:Squad){
 const base=(u?:Squad)=>u?.perks?.includes('Vanguard')?5:3
 if(!unit||unit.enemy)return base(unit)
 const leaders=b.squads.filter(u=>hasLegend(u,'Master Tactician'))
 // The extra deployment slots follow the final positions, so placing a unit
 // back in its own lanes frees its slot before the battle starts.
 const used=b.squads.filter(u=>!u.enemy&&!u.towerMax&&u.id!==unit.id&&u.pos%columns>=base(u)).length
 return leaders.length*3>used&&leaders.some(u=>u.id!==unit.id)?5:base(unit)
}
export function canPlace(b:Battle,pos:number,unit?:Squad){
 return !!b.deploying&&!unit?.towerMax&&Number.isInteger(pos)&&pos>=0&&pos<cells&&pos%columns<deploymentWidth(b,unit)&&!b.walls.includes(pos)&&!b.squads.some(u=>u.pos===pos&&(u.enemy||u.towerMax))
}
export function place(b:Battle,id:number,pos:number){
 const unit=b.squads.find(u=>!u.enemy&&u.id===id)
 if(!unit||unit.towerMax||unit.pos===pos)return b
 const other=b.squads.find(u=>u.pos===pos)
 if(other?.enemy||other?.towerMax)return b
 const next={...b,squads:b.squads.map(u=>u.id===id?{...u,pos}:u.pos===pos?{...u,pos:unit.pos}:u)}
 if(!canPlace(next,pos,unit)||other&&!canPlace(next,unit.pos,other))return b
 return next
}
export function formation(b:Battle,shape:typeof formations[number]){
 if(!b.deploying)return b
 const n=structuredClone(b)
 const units=n.squads.filter(u=>!u.enemy&&!u.towerMax)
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
 if(!b.deploying)return b
 return {...b,deploying:false,squads:b.squads.map(u=>u.perks?.includes('Vanguard')?{...u,commandMove:true}:u)}
}
