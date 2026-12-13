import {callsign,roles,type Role} from './battle'
import type {Army} from './realm'
import {rank} from './experience'
import {companyUnits} from './roster'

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
   const nickname=unit.nickname||a.squadNames?.[kind]?.[number-1]||(veteran?callsign(index+1):undefined)
   hp+=unit.hp
   max+=unit.max
   if(unit.hp<unit.max)wounded++
   if(veteran)veterans++
   return {...unit,code,nickname,veteran,rank:rank(xp).name}
 })
 return {hp,max,wounded,veterans,units}
}
