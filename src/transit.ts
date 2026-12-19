import {connected} from './campaign'
import {CAPITAL,discover,type State} from './game'
import {civiliansAt,changePopulation} from './manpower'
import {centers,siteName} from './mobilization'
import {hasTechnology,operationLimit} from './research'
import type {Army} from './realm'

export const transferSizes=(s:State)=>hasTechnology(s,'relief')?[30,60]:[30]
export const transferFood=(s:State,amount:number)=>amount*(hasTechnology(s,'relief')?1:2)
export function resettlementReason(s:State,from:string,to:string,amount=30){
 const limit=operationLimit(s)
 if(limit)return limit
 if(!transferSizes(s).includes(amount))return 'Choose a valid transfer size'
 const sites=centers(s)
 if(!sites.includes(from)||!sites.includes(to)||from===to)return 'Choose two different developed settlements'
 const food=transferFood(s,amount)
 if(s.stock.supplies<food)return 'Need '+food+' food'
 if(civiliansAt(s,from)<amount+30)return 'Leave at least 30 residents behind'
}
export function resettle(s:State,from:string,to:string,amount=30){
 if(resettlementReason(s,from,to,amount))return s
 const n=structuredClone(s)
 changePopulation(n,from,-amount)
 changePopulation(n,to,amount)
 n.stock.supplies-=transferFood(s,amount)
 n.research.operationTurn=n.turn
 n.log=[amount+' residents moved from '+siteName(s,from)+' to '+siteName(s,to),...n.log].slice(0,30)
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
 discover(n)
 n.log=['Company '+unit+' arrived by rail at '+siteName(n,to),...n.log].slice(0,30)
 return n
}
