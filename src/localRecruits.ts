import {blockaded} from './campaign'
import {newTown} from './townCity'
import {distance,tileById,type State} from './game'
import type {Village} from './realm'
import {rotation,squadSize,type Role} from './battle'
import {numberRecruits,replacementFood,materialCosts,prices} from './roster'

export const improvements={
 yard:{name:'Drill yard',benefit:'+1 recruit per turn',cost:30},
 depot:{name:'Supply depot',benefit:'−1 gold per recruit',cost:25}
}
export type Improvement=keyof typeof improvements

// Village placement order is preserved in old campaign saves.
const legacy:Role[]=["line","rider","battery"]
export function specialty(s:State,id:string){
 return s.realm.villages[id].specialty??legacy[Object.keys(s.realm.villages).indexOf(id)%legacy.length]
}
export const localMaterials=(k:Role)=>materialCosts[k]/squadSize
export function localPrice(v:Village,k:Role){
 return prices[k]/squadSize-Number(!!v.depot)-Number(v.specialization===4)
}
export function improve(s:State,id:string,key:Improvement){
 const v=s.realm.villages[id],cost=improvements[key].cost
 if(s.battle||v?.status!=='Claimed'||v[key]||s.realm.gold<cost)return s
 const n=structuredClone(s)
 n.realm.villages[id][key]=true
 n.realm.gold-=cost
 return n
}
export function recruitPool(s:State,v:Village){
 if(v.status!=='Claimed')return Infinity
 return v.level?(v.city?.population??60):s.civilians
}
export function reinforce(s:State,id:string,company:number,count:number){
 const v=s.realm.villages[id],a=s.realm.armies.find(u=>u.id===company)
 if(s.battle||blockaded(s,id)||(v?.status!=='Claimed'&&!v?.trade)||!a||(a.tile!==id&&!(v.trade&&distance(tileById(id,s)!,tileById(a.tile,s)!)===1))||!Number.isInteger(count)||count<1||count>recruitPool(s,v)||count>(v.recruits??5))return s
 const kind=specialty(s,id),cost=count*localPrice(v,kind)
 const materials=count*localMaterials(kind)
 if(s.realm.gold<cost||s.stock.materials<materials||s.stock.supplies<count*replacementFood)return s
 const n=structuredClone(s),unit=n.realm.armies.find(u=>u.id===company)!
 const roster=unit.roster??Array.from({length:a.count},(_,i)=>rotation[Math.floor(i/squadSize)%rotation.length])
 const at=roster.lastIndexOf(kind)
 unit.wounds?.splice(at<0?roster.length:at+1,0,...Array(count).fill(0))
 unit.honors?.splice(at<0?roster.length:at+1,0,...Array(count).fill(null))
 unit.experience?.splice(at<0?roster.length:at+1,0,...Array(count).fill(0))
 roster.splice(at<0?roster.length:at+1,0,...Array<Role>(count).fill(kind))
 unit.roster=roster
 unit.count+=count
 numberRecruits(n,unit)
 if(v.status==='Claimed'){
   if(v.level)(n.realm.villages[id].city??=newTown()).population-=count
   else n.civilians-=count
 }
 n.troops+=count
 n.realm.gold-=cost
 n.stock.materials-=materials
 n.stock.supplies-=count*replacementFood
 n.realm.villages[id].recruits=(v.recruits??5)-count
 return n
}
