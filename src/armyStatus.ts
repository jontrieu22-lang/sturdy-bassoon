import {callsign,roles,type Role} from './battle'
import type {Army} from './realm'
import {companyUnits,maxHP} from './roster'

// Saved names and short labels are ordered within each role. Wounds and
// promotion progress use the actual roster positions, including partial units.
export function companyHealth(a:Army){
 const numbers:Partial<Record<Role,number>>={}
 let hp=0,max=0,wounded=0,veterans=0
 const units=companyUnits(a).map((unit,index)=>{
   const {kind,start,size}=unit
   const number=numbers[kind]=(numbers[kind]??0)+1
   const code=roles[kind].symbol+number
   const wins=Math.min(...Array.from({length:size},(_,i)=>a.experience?.[start+i]??0))
   const veteran=wins>=2
   const nickname=a.squadNames?.[kind]?.[number-1]||(veteran?callsign(index+1):undefined)
   hp+=unit.hp
   max+=maxHP[kind]
   if(unit.hp<maxHP[kind])wounded++
   if(veteran)veterans++
   return {...unit,code,nickname,max:maxHP[kind],veteran,rank:wins>=4?'Elite':veteran?'Veteran':'Regular'}
 })
 return {hp,max,wounded,veterans,units}
}
