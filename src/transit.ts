import {connected} from './campaign'
import {CAPITAL,visibleTiles,type State} from './game'
import {civiliansAt,changePopulation} from './manpower'
import {centers,siteName} from './mobilization'
import {hasTechnology} from './research'
import type {Army} from './realm'

export function resettlementReason(s:State,from:string,to:string){
 if(!hasTechnology(s,'relief')||s.battle||s.incoming?.length||s.campaign.result)return 'Resettlement unavailable'
 const sites=centers(s)
 if(!sites.includes(from)||!sites.includes(to)||from===to)return 'Choose two different developed settlements'
 if(s.research.operationTurn===s.turn)return 'One research operation per turn'
 if(s.stock.supplies<30)return 'Need 30 food'
 if(civiliansAt(s,from)<60)return 'Leave at least 30 residents behind'
}
export function resettle(s:State,from:string,to:string){
 if(resettlementReason(s,from,to))return s
 const n=structuredClone(s)
 changePopulation(n,from,-30)
 changePopulation(n,to,30)
 n.stock.supplies-=30
 n.research.operationTurn=n.turn
 n.log=['30 residents moved from '+siteName(s,from)+' to '+siteName(s,to),...n.log].slice(0,30)
 return n
}

// A road can terminate at a captured capital. Only stations on the same
// operational network are connected. Check the whole path for blockades.
function terminus(s:State,id:string){
 if(!connected(s,id))return
 while(id!==CAPITAL&&!s.realm.cities.includes(id))id=s.realm.villages[id].road!.at(-1)!
 return id
}
export function railStops(s:State,a:Army){
 if(!hasTechnology(s,'logistics')||s.battle||s.incoming?.length||s.campaign.result||a.spent)return []
 const sites=centers(s)
 if(!sites.includes(a.tile))return []
 const root=terminus(s,a.tile)
 return root?sites.filter(id=>id!==a.tile&&terminus(s,id)===root):[]
}
export function transferByRail(s:State,unit:number,to:string){
 const army=s.realm.armies.find(a=>a.id===unit)
 if(!army||!railStops(s,army).includes(to))return s
 const n=structuredClone(s),a=n.realm.armies.find(a=>a.id===unit)!
 a.tile=to
 a.spent=99
 n.explored=[...new Set([...n.explored,...visibleTiles(n)])]
 n.log=['Company '+unit+' arrived by rail at '+siteName(n,to),...n.log].slice(0,30)
 return n
}
