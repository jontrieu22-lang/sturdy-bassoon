import {settlement} from './construction'
import {buildingType,floorOf,isCenter,levelAt,ringStart,upgradeCosts} from './development'
import {CAPITAL,allowance,income,type CouncilPlan,type State} from './game'
import {goldRate} from './realm'
import {hasTechnology} from './research'
import {townAt,townBuildings} from './townCity'
import {townNames,townQuote} from './towns'

export function stewardTowns(s:State){
 const villages=Object.entries(s.realm.villages).filter(([,v])=>v.status==='Claimed')
   .map(([id,v])=>({id,name:v.name,type:townNames[v.level??0]}))
 const cities=s.realm.cities.map(id=>({id,name:townAt(s,id).name,type:'Captured city'}))
 return [{id:CAPITAL,name:'Ironhaven',type:'Capital'},...villages,...cities]
}

const free={materials:0,supplies:0,data:0}
const held=(summary:string,reason:string):CouncilPlan=>({role:'steward',status:'held',summary,reason,cost:{...free}})

function localProject(s:State,id:string):CouncilPlan{
 const {priority}=s.council.steward
 const v=townAt(s,id)
 const plan=(action:string,reason:string):CouncilPlan=>({role:'steward',status:'ready',settlement:id,
   summary:v.name+' · '+action,reason,cost:{...free}})
 if(!v.level||priority==='balanced'||priority==='towns'){
   let reason='Road and town development complete.'
   if(v.captured)reason='Captured cities already serve as road hubs. Choose a building priority.'
   else for(const work of ['road','grow'] as const){
     if(work==='road'?(!v.level||v.road):v.level===2)continue
     const q=townQuote(s,id,work,true)
     if(!q){
       reason=work==='road'?(hasTechnology(s,'roads')?'Scout a clear route to a connected town.':'Research Road Networks first.'):'Research Commerce first.'
       continue
     }
     const cost={gold:q.gold,materials:q.materials,supplies:q.supplies,data:0}
     const limit=allowance(s,'steward',cost)
     if(limit){reason=q.title+' needs '+q.gold+' gold, '+q.materials+' materials and '+q.supplies+' food. '+limit;continue}
     return {...plan(q.title,q.benefit),town:work,tile:id,cost}
   }
   if(!v.level||priority==='towns')return held(v.name+' · No town project available',reason)
 }
 const {c,plots,layout,plans,deck}=settlement(s,id)
 if(c.active!==-1)return held(v.name+' · Builders busy','Current construction and queued work stay in place.')
 const types=priority==='gold'?[3]:priority==='supplies'?[0]:priority==='materials'?[1]:
   goldRate(s)<6?[3,1,0,2]:income(s).supplies<20?[0,1,3,2]:[1,0,3,2]
 const open=plots.findIndex((p,i)=>layout[i]===-1&&!isCenter(p))
 const sites=layout.flatMap((key,i)=>key<0||isCenter(plots[i])?[]:
   [{key,plot:plots[i],kind:buildingType(c,key,deck),level:levelAt(c,plans,key)}])
 // Use one of each recipe before upgrading. Leave duplicate plots, special
 // industries, additional floors and paused work to the player.
 const missing=types.find(type=>!sites.some(l=>l.kind===type))
 if(missing!==undefined&&open>=0){
   const plot=plots[open],index=floorOf(plot)===0?missing:ringStart(deck)+missing
   const [name,total,benefit]=townBuildings[missing]
   return {...plan('Build '+name,benefit+' · '+total+' local production.'),local:{index,plot,action:'build'}}
 }
 let reason='No eligible plot or upgrade. Check paused work and available plots.'
 for(const kind of types){
   for(const lot of sites.filter(l=>l.kind===kind&&l.level&&l.level<3).sort((a,b)=>a.level-b.level)){
     if(c.development?.lots[lot.key]?.work!==undefined)continue
     const {gold,materials,production}=upgradeCosts[lot.level-1],cost={gold,materials,supplies:0,data:0}
     const limit=allowance(s,'steward',cost)
     if(limit){reason=limit;continue}
     return {...plan('Upgrade '+townBuildings[kind][0]+' to level '+(lot.level+1),production+' local production.'),
       cost,local:{index:lot.key,plot:lot.plot,action:'upgrade'}}
   }
 }
 return held(v.name+' · Development held',reason)
}

// A named focus is strict, including during occupation. In Any town mode
// only a successful project advances the rotation, never a preview or skip.
export function developmentPlan(s:State,capital:()=>CouncilPlan):CouncilPlan{
 const {focusTown,lastTown,priority}=s.council.steward
 if(priority==='pioneers')return held('No Pioneers assigned','Assign a Pioneer to the Steward to explore or claim sites.')
 const towns=stewardTowns(s)
 if(focusTown&&!towns.some(t=>t.id===focusTown))return held('Town unavailable','Regain control of the selected town or change the town focus.')
 const start=towns.findIndex(t=>t.id===(lastTown??CAPITAL))+1
 let fallback:CouncilPlan|undefined
 for(let i=0;i<towns.length;i++){
   const {id}=towns[(start+i)%towns.length]
   if(focusTown&&focusTown!==id)continue
   if(id===CAPITAL&&priority==='towns')continue
   const project=id===CAPITAL?{...capital(),settlement:CAPITAL}:localProject(s,id)
   if(id===CAPITAL&&towns.length>1)project.summary='Ironhaven · '+project.summary
   if(project.status==='ready')return project
   fallback??=project
 }
 return fallback??held('No town project available',focusTown?'Choose a building priority for Ironhaven.':'Claim a village to begin development.')
}
