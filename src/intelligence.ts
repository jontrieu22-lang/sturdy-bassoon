import {CAPITAL,distance,tileById,visibleTiles,type State} from './game'
import {bearing} from './legacy'
import {contested,forceLabel,objectiveName,ownerName} from './campaign'
import {squadSize} from './roster'

// A known target can be under threat even when its attacker is in fog.
// Only a current sighting reveals the company's tile, size or approach.
export function fieldReports(s:State){
 const seen=visibleTiles(s),known=new Set(s.explored)
 const orders=new Set(contested(s).map(f=>f.id))
 return s.campaign.forces.flatMap(f=>{
   if(f.patrol||s.campaign.rivals.some(r=>r.home===f.owner&&r.pact))return []
   const sighted=f.kind==='Core'||seen.has(f.tile)
   const returning=f.origin===f.goal
   const target=!returning&&f.goal!==f.owner&&(orders.has(f.id)||(!!f.origin||sighted)&&known.has(f.goal)&&f.kind!=='Core'&&f.kind!=='Scout')
   if(!sighted&&!target)return []
   const from=tileById(f.tile,s)!,to=tileById(target?f.goal:CAPITAL,s)!
   const range=distance(from,to)
   const source=f.owner?ownerName(f.owner):forceLabel(f)
   const destination=target?objectiveName(s,f.goal):'Destination unknown'
   const order=returning?'Returning':f.regroupUntil?'Regrouping':f.occupation?'Occupying':target?'Threatens':'Sighted'
   const location=target?destination:'near '+from.id
   const detail=returning?'Returning to camp · No further attacks':f.regroupUntil?'Cannot attack before turn '+f.regroupUntil:f.occupation?f.occupation+' turns of disruption':
     sighted?(f.kind==='Scout'?'Scout':Math.ceil(f.count/squadSize)+(f.count<=squadSize?' unit':' units'))+
       (target?' · '+(range<=1?'In contact':range+' hexes '+bearing(to,from)):' · '+destination):
       'Approach hidden by fog'
   return [{id:f.id,source,order,location,detail,tile:target?f.goal:f.tile,
     contact:sighted?f.tile:undefined,priority:f.occupation?0:sighted?range:Infinity}]
 }).sort((a,b)=>a.priority-b.priority)
}
