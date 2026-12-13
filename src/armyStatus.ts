import {callsign,roles,type Role} from './battle'
import type {Army} from './realm'
import {rank,nextRank} from './experience'
import {companyUnits,regimentLabel} from './roster'

// Badges reflect experience and base stats, so healing never swaps the portrait.
export function representative<T extends {xp:number,kind:Role,max:number}>(units:T[]){
 let best:T|undefined
 for(const u of units){
   if(!best||u.xp>best.xp||u.xp===best.xp&&(
     roles[u.kind].power>roles[best.kind].power||
     roles[u.kind].power===roles[best.kind].power&&u.max>best.max
   ))best=u
 }
 return best
}

// Saved names and short labels are ordered within each role. Wounds and
// promotion progress use the actual roster positions, including partial units.
export function companyHealth(a:Army){
 const numbers:Partial<Record<Role,number>>={}
 let hp=0,max=0,wounded=0,veterans=0
 const units=companyUnits(a).map((unit,index)=>{
   const {kind,xp}=unit
   const number=numbers[kind]=(numbers[kind]??0)+1
   const code=roles[kind].symbol+number
   const veteran=xp>=50
   const designation=regimentLabel(kind,unit.regiment??index+1)
   const nickname=veteran?(unit.nickname||a.squadNames?.[kind]?.[number-1]||callsign(unit.regiment??index+1)):undefined
   hp+=unit.hp
   max+=unit.max
   if(unit.hp<unit.max)wounded++
   if(veteran)veterans++
   const next=nextRank(xp)
   const promotion=next&&{name:next.name,target:next.xp,remaining:next.xp-xp}
   return {...unit,code,designation,nickname,veteran,rank:rank(xp).name,promotion}
 })
 // Companies do not level as a group. Show the closest promotion on compact cards.
 let closest:typeof units[number]|undefined
 for(const unit of units){
   if(unit.promotion&&unit.promotion.remaining<(closest?.promotion?.remaining??Infinity))closest=unit
 }
 return {hp,max,wounded,veterans,units,closest}
}
