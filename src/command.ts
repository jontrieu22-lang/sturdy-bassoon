import {beginBattle,damageSummary,resolveBattle} from './battle'
import {attackForecast} from './autoAttack'
import {armyDuty} from './assignments'
import {onMap} from './worldSize'
import {CAPITAL,distance,tileById,rivalOwner,type State,type CouncilPlan} from './game'
import {projectedDeployment} from './mobilization'
import {assemble,quote} from './assembly'
import {armyRoutes,moveUnit} from './movement'
import {forceStrength,visibleForce,type Force} from './campaign'
import {canRecover,goldRate,speed,strength,type Army} from './realm'
import {lossLabel} from './roster'

export type Order={company:number,recruit:true}|{company:number,recruit?:false,destination:string,contact?:number}
const reinforcement={line:1,rider:0,battery:0}
function distanceTo(s:State,from:string,to:string){
 return distance(tileById(from,s)!,tileById(to,s)!)
}
// Only use surveyed routes. Count the unseen neighbors of every step, never
// the contents of a hidden hex. Cross known ground when the border is farther away.
function surveyRoute(s:State,a:Army,routes:ReturnType<typeof armyRoutes>){
 const known=new Set(s.explored)
 const danger=s.campaign.forces.filter(f=>visibleForce(s,f.tile))
 const fog=(id:string)=>{
   const {q,r}=tileById(id,s)!
   const adjacent:string[]=[]
   for(const [dq,dr] of [[1,0],[0,1],[-1,1],[-1,0],[0,-1],[1,-1]]){
     const x=q+dq,y=r+dr,key=x+','+y
     if(onMap(s,x,y)&&!known.has(key))adjacent.push(key)
   }
   return adjacent
 }
 const safe=(id:string)=>!rivalOwner(s,tileById(id,s)!)&&!danger.some(f=>distanceTo(s,id,f.tile)<=1)
 const paths=[...routes].filter(([id,r])=>r.path.every(safe)&&!s.realm.armies.some(u=>u.tile===id))
 const discoveries=paths.map(([tile,r])=>({tile,fresh:new Set(r.path.flatMap(fog)).size,cost:r.cost}))
   .sort((x,y)=>y.fresh-x.fresh||x.cost-y.cost)
 if(discoveries[0]?.fresh)return discoveries[0].tile
 const border=s.explored.filter(id=>fog(id).length&&safe(id))
   .sort((x,y)=>distanceTo(s,x,a.tile)-distanceTo(s,y,a.tile))[0]
 if(!border)return
 const distanceLeft=(id:string)=>distanceTo(s,id,border)
 return paths.filter(([id])=>distanceLeft(id)<distanceLeft(a.tile))
   .sort(([x],[y])=>distanceLeft(x)-distanceLeft(y))[0]?.[0]
}
function threats(s:State,a:Army){
 const nearby=(f:Force)=>distanceTo(s,f.tile,a.tile)
 return s.campaign.forces.filter(f=>
   f.origin!==f.goal&&!s.campaign.rivals.find(r=>r.home===f.owner)?.pact&&
   !s.realm.villages[f.tile]&&!tileById(f.tile,s)!.name&&visibleForce(s,f.tile)?.id===f.id&&
   (nearby(f)<=Math.max(4,speed(s,a))||distanceTo(s,CAPITAL,f.tile)<=3)
 ).sort((x,y)=>Number(x.kind==='Scout')-Number(y.kind==='Scout')||nearby(x)-nearby(y))
}
export function commandPlan(s:State,a:Army):CouncilPlan{
 const duty=armyDuty(s,a)
 const held=(summary:string,reason:string):CouncilPlan=>({role:'marshal',status:'held',summary:'Company '+a.id+' · '+summary,reason,cost:{materials:0,supplies:0,data:0}})
 if(!duty)return held('Manual control','Assign this company in Council.')
 if(a.spent||s.battle||s.campaign.result)return held('Manual command','No new orders for this company.')
 const company=a.id,label='Company '+company
 const ready=(order:Order,summary:string,reason:string,gold=0,materials=0,supplies=0):CouncilPlan=>({
   role:'marshal',status:'ready',command:order,summary:label+' · '+summary,reason,
   cost:{materials,supplies,data:0,gold}
 })
 const hurt=a.wounds?.some(Boolean)
 const routes=armyRoutes(s,a.id)
 if(duty==='explore'){
   const destination=surveyRoute(s,a,routes)
   return destination?ready({company,destination},'Explore '+destination,'Survey the frontier without engaging enemies.'):
     held('Holding','No safe route toward unexplored land this turn.')
 }
 if(duty!=='recover'){
   const positions=[{tile:a.tile,cost:0},...Array.from(routes,([tile,r])=>({tile,cost:r.cost}))]
   let review:CouncilPlan|undefined
   for(const target of threats(s,a)){
     const name=target.kind+' at '+target.tile
     if(duty==='guard')return held('Review '+name,'Automatic combat is off. Intervene manually or choose Auto-attack.')
     const approach=positions.filter(p=>distanceTo(s,p.tile,target.tile)===1&&p.cost<speed(s,a)).sort((x,y)=>x.cost-y.cost)[0]
     if(!approach){
       review??=held('Out of reach · '+name,'Move closer manually or hold this position.')
       continue
     }
     const moved=moveUnit(s,company,approach.tile,true),actor=moved.realm.armies.find(u=>u.id===company)!
     if(actor.tile!==approach.tile||strength(moved,actor)<Math.ceil(forceStrength(target)*1.4)){
       review??=held('High risk · '+name,'Interception requires a 40% strength advantage.')
       continue
     }
     const prediction=attackForecast(beginBattle(moved,target.tile,company,undefined,true))
     if(!prediction||prediction.outcome!=='Victory'||prediction.lost){
       review??=held('High risk · '+name,'The Marshal cannot win without losing a unit.')
       continue
     }
     return ready({company,destination:approach.tile,contact:target.id},'Intercept '+name,
       'Expected · '+lossLabel(prediction)+'.'+(target.patrol?' Secures the deposit and salvage.':''))
   }
   if(review)return review
   if(duty==='intercept')return held('On guard','No visible enemy in range. Holding position.')
 }
 if(hurt&&canRecover(s,a))return held('Recovering','Stay at the settlement for healing.')
 if(a.tile!==CAPITAL){
   const route=[...routes.keys()].filter(tile=>distanceTo(s,tile,CAPITAL)<distanceTo(s,a.tile,CAPITAL))
     .sort((x,y)=>distanceTo(s,x,CAPITAL)-distanceTo(s,y,CAPITAL))[0]
   if(route)return ready({company,destination:route},'Return via '+route,'Regroup at Ironhaven.')
   return held('Holding','No known route home in range.')
 }
 if(s.mobilization.queue.some(b=>b.reinforce===a.id))return held('Awaiting reinforcements','Training at Ironhaven.')
 if(a.count+5>40)return held('Guarding Ironhaven','Reinforcement limit reached.')
 const q=quote(s,reinforcement)
 if(q.error||s.civilians-q.recruits<90)return held('Reinforcements held',q.error||'Keep a work crew in Ironhaven.')
 if(goldRate(projectedDeployment(assemble(s,reinforcement,CAPITAL,company)))<1)
   return held('Reinforcements held','Keep gold income positive after all queued recruits deploy.')
 return ready({company,recruit:true},'Reinforce at Ironhaven','Queue one Musketeer unit, up to 40 troops. Uses '+q.recruits+' civilians.',q.cost,q.materials,q.supplies)
}
// Called only with the fresh validated order from councilPlan.
export function executeCommand(s:State,order:Order){
 if(order.recruit){
   return assemble(s,reinforcement,CAPITAL,order.company)
 }
 const n=moveUnit(s,order.company,order.destination,true)
 if(order.contact===undefined)return n
 const f=n.campaign.forces.find(u=>u.id===order.contact)
 if(!f)return s
 const prepared=beginBattle(n,f.tile,order.company,undefined,true)
 const prediction=attackForecast(prepared)
 if(!prediction||prediction.outcome!=='Victory'||prediction.lost)return s
 const next=resolveBattle({...prepared,battle:prediction.battle},undefined,{},true)
 const detail=damageSummary(prediction.battle)
 const report='Marshal · Company '+order.company+' intercepted '+f.kind+' · '+lossLabel(prediction)+(detail?' · '+detail:'')
 next.campaign.reports=['T'+next.turn+' · '+report,...next.campaign.reports].slice(0,24)
 return next
}
