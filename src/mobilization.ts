import {capitalHeld,estate} from './provinces'
import {buildingCount,output} from './development'
import {pioneerMoves,cityPlans,CAPITAL,built,facility,influence,tileById,type State} from './game'
import {connected,forceAt,mergedCompany} from './campaign'
import {remember} from './legacy'
import {civiliansAt,changePopulation} from './manpower'
import {specialized} from './strategy'
import {townAt,townBuildings} from './townCity'
import {numberRecruits,prices,materialCosts,enlistFood,kinds,squadSize} from './roster'
import {hasTechnology} from './research'
import type {Role} from './battle'
import type {Price} from './economy'

export type Batch={
 id:number
 site:string
 trained:number
 partial:number
 recruits:number
 paid:Price
} & ({civilian:true,units:['pioneer'],muster?:never,reinforce?:never}|{civilian?:false,units:Role[],reinforce?:number,muster?:number})
export const pioneerPrice={gold:25,materials:60,supplies:10}
export const pioneerTraining=2
export type Mobilization={queue:Batch[],works:string[]}
export const newMobilization=():Mobilization=>({queue:[],works:[]})
function trainingSite(s:State,id:string){
 const level=s.realm.villages[id]?.level
 return id===CAPITAL||s.realm.cities.includes(id)||level===1||level===2
}
export function centers(s:State){
 return [CAPITAL,...s.realm.cities,...Object.keys(s.realm.villages).filter(id=>trainingSite(s,id)&&s.realm.villages[id].status==='Claimed')]
}
export function siteName(s:State,id:string){return townAt(s,id)?.name??'Ironhaven'}
export function workingSite(s:State,id:string){
 return influence(s,tileById(id,s)!)&&!forceAt(s,id)?.occupation
}
export function industry(s:State){
 const iron=s.extractors.filter(id=>tileById(id,s)?.resource==='materials'&&workingSite(s,id)).length+
   s.claims.filter(id=>s.resourceSites[id]==='materials'&&workingSite(s,id)).length
 const foundries=s.city.online.filter(id=>facility(tileById(id,s)!)==='Foundry'&&workingSite(s,id)).length
 return {iron,foundries}
}
export const worksCost={gold:140,materials:420,supplies:0}
export function worksReason(s:State,id:string){
 if(!centers(s).includes(id))return 'Requires a controlled production center'
 if(id!==CAPITAL&&townAt(s,id)?.level!==2)return 'Upgrade to an industrial town'
 if(s.mobilization.works.includes(id))return 'Already built'
 if(!hasTechnology(s,'mass-production'))return 'Research Mass Production'
 if(id!==CAPITAL&&!connected(s,id))return 'Connect this town by road'
 if(!industry(s).iron)return 'Operate a mine'
 if(s.realm.gold<worksCost.gold||s.stock.materials<worksCost.materials)return 'Insufficient funds'
}
export function buildWorks(s:State,id:string){
 if(s.battle||s.campaign.result||worksReason(s,id))return s
 const n=structuredClone(s)
 n.realm.gold-=worksCost.gold;n.stock.materials-=worksCost.materials
 n.mobilization.works.push(id)
 remember(n,{tile:id,title:siteName(n,id)+' opened a military works',detail:'Two extra training points with a working mine and supply link.'})
 return n
}
export function capacityAt(s:State,site:string){
 const v=townAt(s,site),home=site===CAPITAL
 const held=home||trainingSite(s,site)&&v.status==='Claimed'
 const industrial=v?.level===2
 const linked=home||connected(s,site)
 const {iron,foundries}=industry(s)
 const workshops=v?.city?buildingCount(v.city,townBuildings,1):0
 const works=s.mobilization.works.includes(site)
 const sources={
   Base:home?2:1,
   'Captured capital':v?.captured?2:0,
   'Industry specialization':Number(specialized(s,'industry')&&(home?built(s,1):workshops>0)),
   'Township Charters':Number(!home&&hasTechnology(s,'townships')),
   'AI Administration':Number(!home&&hasTechnology(s,'administration')),
   'Metropolitan Manufacturing':!home&&linked&&hasTechnology(s,'metro')?workshops:0,
   'Riding academy':Number(home&&capitalHeld(s,0)),
   'Old arsenal':!home&&held?estate(v)?.training??0:0,
   Barracks:home?Number(built(s,6))+output(s.city,cityPlans,Math.floor(s.civilians/90)).training:0,
   Population:Number((home||industrial)&&civiliansAt(s,site)>=(home?360:180)),
   Industry:home?Number(s.factory>=3):industrial?workshops:0,
   Road:Number(industrial&&!v.captured&&linked),
   'Military works':works&&linked&&iron?2:0,
   'Autonomous machinery':works&&linked&&iron&&hasTechnology(s,'autonomous')?2:0
 }
 const mechanized=hasTechnology(s,'mechanized')?sources.Barracks+sources['Military works']:0
 const base=Object.values(sources).reduce((a,b)=>a+b,0)+mechanized
 const ai=hasTechnology(s,'ai')?base:0
 const points=held?base+ai:0
 return {points,sources:{...sources,'Mechanized Mass Production':mechanized,'Recovered AI':ai},linked,works,iron,fast:(home||industrial)&&linked&&foundries>0}
}
export const trainingCost=(kind:Role|'pioneer',fast:boolean)=>kind==='pioneer'?pioneerTraining:kind==='walker'?(fast?3:5):kind==='battery'?(fast?2:4):kind==='rider'&&!fast?2:1
// A newly linked foundry can finish the current unit, but never creates spare points.
function needed(b:Batch,fast:boolean){
 return Math.max(0,trainingCost(b.units[b.trained],fast)-b.partial)
}
export function workLeft(b:Batch,fast:boolean){
 return b.units.slice(b.trained+1).reduce((n,k)=>n+trainingCost(k,fast),needed(b,fast))
}
export function schedule(s:State,site:string){
 const {points,fast}=capacityAt(s,site)
 let work=0
 return s.mobilization.queue.filter(b=>b.site===site).map(b=>{
   work+=workLeft(b,fast)
   return {batch:b,turns:points?Math.max(1,Math.ceil(work/points)):Infinity}
 })
}
export function cancelBatch(s:State,id:number){
 const b=s.mobilization.queue.find(b=>b.id===id)
 if(!b||s.battle||s.campaign.result)return s
 const n=structuredClone(s)
 n.mobilization.queue=n.mobilization.queue.filter(x=>x.id!==id)
 n.realm.gold+=b.paid.gold;n.stock.materials+=b.paid.materials;n.stock.supplies+=b.paid.supplies
 changePopulation(n,b.site,b.recruits)
 if(!b.civilian)n.troops+=b.units.length*squadSize-b.recruits
 n.log=[(b.civilian?'Pioneer':'Company '+id)+' cancelled · People and costs returned. Training progress lost.',...n.log].slice(0,30)
 return n
}
export const recruitXP=(s:State)=>hasTechnology(s,'professional')?25:hasTechnology(s,'militia')?10:0
function deploy(s:State,b:Batch){
 if(b.civilian){
   const roster=s.extraPioneers??=[]
   roster.push({tile:b.site,moves:pioneerMoves(s),auto:false})
   return 'Pioneer '+(roster.length+1)+' ready in '+siteName(s,b.site)+' · Manual control'
 }
 const roster=b.units.flatMap(k=>Array<Role>(squadSize).fill(k))
 const xp=recruitXP(s)
 const a={id:b.id,tile:b.site,count:roster.length,roster,spent:0,heavy:false,leader:false,
   ...(xp?{experience:Array(roster.length).fill(xp)}:{})}
 numberRecruits(s,a)
 s.troops+=roster.length
 const target=s.realm.armies.findIndex(u=>u.id===(b.reinforce??b.muster)&&u.tile===b.site&&u.count+a.count<=40)
 if(target>=0){
   s.realm.armies[target]=mergedCompany(s,a,s.realm.armies[target])
   return 'Company '+s.realm.armies[target].id+' reinforced in '+siteName(s,b.site)
 }
 // The previous company may have marched away, filled up or been cancelled.
 if(b.muster)for(const next of s.mobilization.queue){
   if(next.site===b.site&&next.id>b.id&&next.muster===b.muster)next.muster=b.id
 }
 s.realm.armies.push(a)
 return 'Company '+a.id+' ready in '+siteName(s,b.site)
}
// Forecast at full deployment, after all outstanding commitments. Never advance the live clock.
export function projectedDeployment(s:State){
 const n=structuredClone(s)
 for(const b of n.mobilization.queue)if(capacityAt(n,b.site).points)deploy(n,b)
 n.mobilization.queue=[]
 return n
}
export function train(s:State,news:string[]){
 for(const site of new Set(s.mobilization.queue.map(b=>b.site))){
   const {points,fast}=capacityAt(s,site)
   if(!points)continue
   let left=points
   for(const b of s.mobilization.queue){
     if(b.site!==site)continue
     while(b.trained<b.units.length){
       const need=needed(b,fast)
       if(need>left){b.partial+=left;left=0;break}
       left-=need;b.trained++;b.partial=0
     }
     if(b.trained===b.units.length)news.push(deploy(s,b))
     if(!left)break
   }
 }
 s.mobilization.queue=s.mobilization.queue.filter(b=>b.trained<b.units.length)
}
export function validateMobilization(s:State){
 s.mobilization??=newMobilization()
 const {works,queue}=s.mobilization
 const positive=(v:number)=>Number.isSafeInteger(v)&&v>=0
 const ids=new Set(s.realm.armies.map(a=>a.id))
 if(!Array.isArray(works)||works.some(id=>id!==CAPITAL&&townAt(s,id)?.level!==2)||new Set(works).size!==works.length||!Array.isArray(queue))throw Error('Invalid training centers')
 for(const b of queue){
   if(!b||!trainingSite(s,b.site)||!positive(b.id)||!b.id||b.id>=s.realm.serial||ids.has(b.id)||
     !Array.isArray(b.units)||!positive(b.trained)||b.trained>=b.units.length||
     !positive(b.partial)||!positive(b.recruits)||b.recruits>b.units.length*squadSize||
     !b.paid||
     ![b.paid.gold,b.paid.materials,b.paid.supplies].every(positive))throw Error('Invalid training order')
   if(b.civilian){
     if(b.civilian!==true||b.units.length!==1||b.units[0]!=='pioneer'||b.partial>=pioneerTraining||b.recruits!==1||
       b.paid.gold!==pioneerPrice.gold||b.paid.materials!==pioneerPrice.materials||b.paid.supplies!==pioneerPrice.supplies||
       b.muster!==undefined||b.reinforce!==undefined)throw Error('Invalid Pioneer order')
     ids.add(b.id)
     continue
   }
   if(!b.units.every(k=>kinds.includes(k))||(b.site!==CAPITAL&&b.recruits!==b.units.length*squadSize))throw Error('Invalid company')
   const total=b.units.reduce((sum,k)=>sum+prices[k],0)
   if(![total,total*4/5].includes(b.paid.gold)||b.paid.materials!==b.units.reduce((sum,k)=>sum+materialCosts[k],0)||
     b.paid.supplies!==b.units.length*enlistFood||b.partial>=trainingCost(b.units[b.trained],false)||
     (b.muster!==undefined&&(!positive(b.muster)||!b.muster||b.muster>b.id||b.units.length!==1||b.reinforce!==undefined))||
     (b.reinforce!==undefined&&(!positive(b.reinforce)||!b.reinforce||b.reinforce>=b.id)))throw Error('Invalid order costs or progress')
   ids.add(b.id)
 }
}
