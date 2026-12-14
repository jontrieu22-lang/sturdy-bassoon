import {beginBattle,damageSummary,resolveBattle} from './battle'
import {attackForecast} from './autoAttack'
import {CAPITAL,distance,tileById,type State,type CouncilPlan} from './game'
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
function threats(s:State,a:Army){
 const nearby=(f:Force)=>distanceTo(s,f.tile,a.tile)
 return s.campaign.forces.filter(f=>
   f.origin!==f.goal&&!s.campaign.rivals.find(r=>r.home===f.owner)?.pact&&
   visibleForce(s,f.tile)&&(nearby(f)<=4||distanceTo(s,CAPITAL,f.tile)<=3)
 ).sort((x,y)=>Number(x.kind==='Scout')-Number(y.kind==='Scout')||nearby(x)-nearby(y))
}
export function commandPlan(s:State):CouncilPlan{
 const c=s.council.marshal,a=s.realm.armies.find(unit=>unit.id===c.company)
 const held=(summary:string,reason:string):CouncilPlan=>({role:'marshal',status:'held',summary,reason,cost:{materials:0,supplies:0,data:0}})
 if(!a)return held('No company assigned','Choose a company in Council.')
 if(a.spent||s.battle||s.campaign.result)return held('Manual command','No new orders for this company.')
 const company=a.id,label='Company '+company
 const ready=(order:Order,summary:string,reason:string,gold=0,materials=0,supplies=0):CouncilPlan=>({
   role:'marshal',status:'ready',command:order,summary:label+' · '+summary,reason,
   cost:{materials,supplies,data:0,gold}
 })
 const hurt=a.wounds?.some(Boolean)
 const target=c.priority==='recover'?undefined:threats(s,a)[0]
 const routes=armyRoutes(s,a.id)
 if(target){
   const name=target.kind+' at '+target.tile
   if(!c.autoCombat)return held('Review '+name,'Automatic combat is off. Intervene manually or enable low-risk intercepts.')
   if(strength(s,a)<Math.ceil(forceStrength(target)*1.4)||a.count<=Math.ceil(target.count*.15))
     return held('High risk · '+name,'Take manual control. Interception requires a 40% strength advantage.')
   const positions=[{tile:a.tile,cost:0},...Array.from(routes,([tile,r])=>({tile,cost:r.cost}))]
   const approach=positions.filter(p=>distanceTo(s,p.tile,target.tile)===1&&p.cost<speed(s,a)).sort((x,y)=>x.cost-y.cost)[0]
   if(approach){
     const prediction=attackForecast(beginBattle(moveUnit(s,company,approach.tile),target.tile,company))
     if(!prediction||prediction.outcome!=='Victory'||prediction.lost)
       return held('High risk · '+name,'Take manual control. The Marshal cannot win without losing a unit.')
     return ready({company,destination:approach.tile,contact:target.id},'Intercept '+name,
       'Expected · '+lossLabel(prediction)+'.'+(target.patrol?' Secures the deposit and salvage.':''))
   }
   return held('Out of reach · '+name,'Move closer manually or hold this position.')
 }
 if(hurt&&canRecover(s,a))return held(label+' recovering','Stay at the settlement for healing.')
 if(a.tile!==CAPITAL){
   const route=[...routes.keys()].filter(tile=>distanceTo(s,tile,CAPITAL)<distanceTo(s,a.tile,CAPITAL))
     .sort((x,y)=>distanceTo(s,x,CAPITAL)-distanceTo(s,y,CAPITAL))[0]
   if(route)return ready({company,destination:route},'Return via '+route,'Regroup at Ironhaven.')
   return held(label+' holding','No known route home in range.')
 }
 if(s.mobilization.queue.some(b=>b.reinforce===a.id))return held(label+' awaiting reinforcements','Training at Ironhaven.')
 if(a.count+5>40)return held(label+' guarding Ironhaven','Reinforcement limit reached.')
 const q=quote(s,reinforcement)
 if(q.error||s.civilians-q.recruits<90||goldRate(s)<3)return held('Reinforcements held',q.error||'Keep a work crew and positive income.')
 return ready({company,recruit:true},'Reinforce at Ironhaven','Queue one Musketeer unit, up to 40 troops. Uses '+q.recruits+' civilians.',q.cost,q.materials,q.supplies)
}
// Called only with the fresh validated order from councilPlan.
export function executeCommand(s:State,order:Order){
 if(order.recruit){
   return assemble(s,reinforcement,CAPITAL,order.company)
 }
 const n=moveUnit(s,order.company,order.destination)
 if(order.contact===undefined)return n
 const f=n.campaign.forces.find(u=>u.id===order.contact)
 if(!f)return s
 const prepared=beginBattle(n,f.tile,order.company)
 const prediction=attackForecast(prepared)
 if(!prediction||prediction.outcome!=='Victory'||prediction.lost)return s
 const next=resolveBattle({...prepared,battle:prediction.battle},undefined,{},true)
 const detail=damageSummary(prediction.battle)
 const report='Marshal · Company '+order.company+' intercepted '+f.kind+' · '+lossLabel(prediction)+(detail?' · '+detail:'')
 next.campaign.reports=['T'+next.turn+' · '+report,...next.campaign.reports].slice(0,24)
 return next
}
