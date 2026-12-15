import {factionAt,installations,type Installation} from './provinces'
import {facility,tileById,type State,type Tile} from './game'
import {kinds,enlistFood,equipmentUpkeep,materialCosts,prices,squadSize,wages} from './roster'
import {trainingCost} from './mobilization'
import type {Role} from './battle'

export type Rival={
 rebuildUntil?:number,overlord?:string,allyTarget?:string,siege?:number,
 home:string,gold:number,materials:number,food:number,population:number,located:boolean,pact:number,
 training?:{units:Role[],completed:number}
}
export const initialRival=(home:string):Rival=>({home,gold:100,materials:240,food:240,population:180,located:false,pact:0})

export function loadRival(saved:Rival,home:string){
 const r={...initialRival(home),...saved},t=r.training
 if(r.home!==home||r.rebuildUntil!==undefined&&(!Number.isSafeInteger(r.rebuildUntil)||r.rebuildUntil<1)||![r.gold,r.food,r.materials,r.population,r.pact].every(n=>Number.isSafeInteger(n)&&n>=0)||
    (t!==undefined&&(!t||!Array.isArray(t.units)||!t.units.length||!t.units.every(k=>kinds.includes(k))||
     !Number.isSafeInteger(t.completed)||t.completed<0)))throw Error('Invalid rival economy')
 return r
}

const formations:Role[][]=[['line','rider','sapper','rider'],['line','line','rider','battery'],['sapper','line','battery','sapper'],['rider','line','rider','line'],['battery','line','sapper','line']]
export function legionRoles(i:number,count:number){
 const order=formations[i]??formations[0]
 return Array.from({length:Math.ceil(count/squadSize)},(_,j)=>order[j%order.length])
}
export function deposit(t:Tile,s?:State){
 if(s?.resourceSites[t.id])return s.resourceSites[t.id]
 if(facility(t)==='Foundry')return 'foundry'
 return t.resource
}
export const depositBonus={gold:'+4 gold',foundry:'faster cavalry and artillery',materials:'+15 materials',supplies:'+15 food',data:'+1 training point'}
export function rivalOutput(s:State,r:Rival,baseGold:number){
 const assets={gold:0,foundry:0,materials:0,supplies:0,data:0}
 let blocked=0
 for(const [id,owner] of Object.entries(s.realm.frontier)){
   if(owner!==r.home)continue
   const kind=deposit(tileById(id,s)!,s)
   if(!kind)continue
   if(!r.pact&&s.realm.armies.some(a=>a.tile===id))blocked++
   else assets[kind]++
 }
 const clients=Object.values(s.realm.villages).filter(v=>v.patron===r.home)
 const towns=clients.length+s.campaign.rivals.filter(x=>x.overlord===r.home).length*2
 const sites=(kind:Installation)=>clients.filter(v=>v.installation===kind).length
 const armies=s.campaign.forces.filter(f=>f.owner===r.home&&f.kind==='Legion')
 const units=armies.flatMap(f=>f.units?.map(u=>u.role)??legionRoles(s.campaign.rivals.indexOf(r),f.count))
 const pay=units.reduce((n,k)=>n+wages[k],0)
 const style=s.rivalWars&&factionAt(r.home)?.style
 const points=2+Number(style==='Technologist'&&s.turn>=12)+Number(r.population>=360)+towns+assets.data+sites('relay')
 const fast=assets.foundry>0
 const required=r.training?.units.reduce((n,k)=>n+trainingCost(k,fast),0)??0
 return {points,required,blocked,armies,
   gold:8+baseGold+assets.gold*4+Math.floor(r.population/45)+towns*3+sites('mint')*installations.mint.gold-pay,
   materials:30+(style==='Industrial'?12:0)+assets.materials*15+towns*5+sites('arsenal')*installations.arsenal.materials-equipmentUpkeep(units.length),
   food:12+15*assets.supplies+towns*5-units.length-2*Math.max(0,units.length-3)}
}

// Rival towns use an aggregate budget. A levy and its equipment are paid for exactly once.
export function rivalTurn(s:State,i:number,f:{income:number,size:number,name:string},news:string[]){
 const r=s.campaign.rivals[i],out=rivalOutput(s,r,f.income)
 const broke=r.gold+out.gold<0||r.food+out.food<0||r.materials+out.materials<0
 r.gold=Math.max(0,r.gold+out.gold)
 r.materials=Math.max(0,r.materials+out.materials)
 r.food=Math.max(0,r.food+out.food)
 if(broke&&out.armies.length){
   const lost=out.armies.at(-1)!
   s.campaign.forces=s.campaign.forces.filter(u=>u!==lost)
   news.push(f.name+' could no longer supply a legion and disbanded it.')
   return
 }
 if(r.food>=360){r.food-=120;r.population+=60}
 if(r.rebuildUntil){
   if(s.turn<r.rebuildUntil)return
   delete r.rebuildUntil
 }
 if((r.pact&&!r.allyTarget)||s.turn<(s.rivalWars?4+i%3:10)||out.armies.length>=2)return
 if(!r.training){
   const units=legionRoles(i,s.rivalWars&&s.turn<10?20:f.size+(r.located?5:0))
   const cost=units.reduce((sum,k)=>sum+prices[k],0)
   const ore=units.reduce((sum,k)=>sum+materialCosts[k],0)
   const recruits=squadSize*units.length,food=enlistFood*units.length
   // Save for the march as well as the order, especially when fielding a second legion.
   const shortfall=Math.max(0,units.reduce((sum,k)=>sum+wages[k],0)-out.gold)
   if(r.gold<cost+shortfall*14||r.materials<ore||r.population<recruits||r.food<food)return
   r.gold-=cost;r.materials-=ore;r.population-=recruits;r.food-=food
   r.training={units,completed:0}
   return
 }
 r.training.completed+=out.points
 if(r.training.completed>=out.required)return r.training.units
}
