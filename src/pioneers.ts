import type {State} from './game'
import type {SiteKind} from './resourceSites'

export type StewardAssignment={
 task:'explore'|'claim',center:string,radius:number,kind:SiteKind|'any',area:'any'|'frontier'|'controlled'
}
export type Pioneer={tile:string,moves:number,auto?:boolean,steward?:StewardAssignment}

// Company ids are positive. Keep the original Pioneer at unit 0 for existing
// saves and append new Pioneers at -1, -2, ... in recruitment order.
export function pioneers(s:State){
 return [s.scout,...(s.extraPioneers??[])].map((p,index)=>({unit:0-index,p}))
}
export function pioneer(s:State,unit:number):Pioneer|undefined{
 return unit===0?s.scout:s.extraPioneers?.[-unit-1]
}
export function hasPioneer(s:State,id:string){
 return s.scout.tile===id||!!s.extraPioneers?.some(p=>p.tile===id)
}
export function pioneerName(s:State,unit:number){
 return s.extraPioneers?.length?'Pioneer '+(1-unit):'Pioneer'
}
export function scouting(s:State){
 return !['standby','defend','recover'].includes(s.council.marshal.priority)
}
// Old saves with a scouting order keep the original Pioneer assigned.
export function assigned(s:State,unit:number){
 const p=pioneer(s,unit)
 return !!p&&(p.auto??unit===0)
}
export function managed(s:State,unit:number){
 return assigned(s,unit)&&(pioneer(s,unit)?.steward?s.council.steward.mode==='automate':
   scouting(s)&&s.council.marshal.mode==='automate')
}
export function setPioneerAuto(s:State,unit:number,auto:boolean){
 if(!pioneer(s,unit)||s.battle||s.incoming?.length||s.campaign.result)return s
 const n=structuredClone(s)
 pioneer(n,unit)!.auto=auto
 return n
}
