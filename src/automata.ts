import type {Role} from './battle'
import type {State} from './game'
import {maxHP,squadSize} from './roster'

/** Automata keep the existing role's attack, AP, movement and armor; only HP differs. */
export const automata={
 'rivet-jack':{name:'Rivet Jack',role:'line',title:'Scrap infantry',description:'A pneumatic rivet arm, stolen armor and a grafted tendon winch.',frame:[8,73,440,348]},
 'stitcher':{name:'Stitcher',role:'sapper',title:'Field engineer',description:'A four-legged surgical chassis carrying scavenged instruments and armored grafts.',frame:[480,76,490,345]},
 'pallbearer':{name:'Pallbearer',role:'sapper',title:'Armored hauler',description:'A tracked recovery cage shielded by layers of salvaged plating.',frame:[985,75,541,345]},
 'choir-spine':{name:'Choir Spine',role:'line',title:'Signal infantry',description:'Antenna spines and mismatched voices announce the next salvage claim.',frame:[10,475,430,450]},
 'crackjaw':{name:'Crackjaw',role:'rider',title:'Assault chassis',description:'A low demolition frame with a hydraulic jaw and muscle-wrapped pistons.',frame:[390,540,510,390]},
 'the-foreclosed':{name:'The Foreclosed',role:'battery',title:'Artillery rig',description:'A walking workshop with a furnace chest and improvised long-range ordnance.',frame:[900,457,620,472]},
} as const satisfies Record<string,{name:string,role:Role,title:string,description:string,frame:readonly number[]}>
export type Automaton=keyof typeof automata
export const automatonKinds=Object.keys(automata) as Automaton[]
export const isAutomaton=(value:unknown):value is Automaton=>typeof value==='string'&&Object.hasOwn(automata,value)
export const automatonHP=(kind:Automaton)=>Math.max(1,Math.round(maxHP[automata[kind].role]*.7))
export type ForceUnit={role:Role,hp:number,crew:number,automaton?:Automaton}
const specialists:Automaton[]=['stitcher','pallbearer','choir-spine','crackjaw','the-foreclosed']

export function automataRoster(count:number,id:number):ForceUnit[]{
 return Array.from({length:Math.ceil(count/squadSize)},(_,i)=>{
   const automaton=i===0?'rivet-jack':specialists[(Math.abs(id)+i-1)%specialists.length]
   return {automaton,role:automata[automaton].role,hp:automatonHP(automaton),crew:Math.min(squadSize,count-i*squadSize)}
 })
}
function legacyModel(role:Role,index:number):Automaton{
 return role==='rider'?'crackjaw':role==='battery'?'the-foreclosed':role==='sapper'?(index%2?'pallbearer':'stitcher'):(index%2?'choir-spine':'rivet-jack')
}
/** Legacy Automata used human role HP. Scale existing wounds once, never refill them. */
export function upgradeAutomaton<T extends {role?:Role,hp:number,automaton?:Automaton}>(unit:T,index:number):T&{automaton:Automaton}{
 const role=unit.role??'line'
 if(!Object.hasOwn(maxHP,role)||!Number.isInteger(unit.hp)||unit.hp<0)throw Error('Invalid Automata unit')
 if(unit.automaton!==undefined){
   if(!isAutomaton(unit.automaton)||automata[unit.automaton].role!==role||unit.hp>automatonHP(unit.automaton))throw Error('Invalid Automata unit')
   return {...unit,automaton:unit.automaton}
 }
 const automaton=legacyModel(role,index),cap=automatonHP(automaton)
 return {...unit,automaton,hp:Math.min(cap,Math.max(unit.hp?1:0,Math.round(unit.hp*cap/maxHP[role])))}
}
export const forceUnitMax=(u:ForceUnit)=>u.automaton?automatonHP(u.automaton):maxHP[u.role]

export function loadAutomata(s:State){
 const forces=[...s.campaign.forces,...Object.values(s.campaign.camps)]
 for(const f of forces){
   if(f.kind==='Automata'&&f.units)f.units=f.units.map(upgradeAutomaton)
 }
 const b=s.battle
 const contact=b&&forces.find(f=>f.id===b.force)
 if(b&&(b.automata||contact?.kind==='Automata')){
   b.automata=true
   let index=0
   b.squads=b.squads.map(u=>u.enemy?upgradeAutomaton(u,index++):u)
   if(b.enemyUnits)b.enemyUnits=b.enemyUnits.map((u,i)=>upgradeAutomaton(u,index+i))
 }
}
