import {squadSize,unitLabel} from './roster'
import {hasPioneer} from './pioneers'
import {CAPITAL,distance,tileById,type State} from './game'
import {forceAt,forceLabel,objectiveName,ownerName,removeForce,type Force} from './campaign'

export type Raid={origin:string,goal:string,owner:string,departure:number}
const firstRaid=6,interval=12,notice=3
export function raidSize(departure:number){
 return Math.min(4,1+Math.max(0,Math.floor((departure-firstRaid)/interval)))
}
function owner(s:State,id:string){
 const v=s.realm.villages[id]
 if(id===CAPITAL||s.realm.cities.includes(id)||v?.status==='Claimed')return CAPITAL
 const r=s.campaign.rivals.find(x=>x.home===(v?.patron??id))
 return r?.overlord??r?.home
}
export function raidTarget(s:State,raid:Raid){
 return raid.owner===CAPITAL||s.explored.includes(raid.goal)?objectiveName(s,raid.goal):ownerName(raid.owner)+' territory'
}
function adjacent(s:State,id:string){
 const {q,r}=tileById(id,s)!
 return [[1,0],[-1,0],[0,1],[0,-1],[1,-1],[-1,1]].map(([x,y])=>(q+x)+','+(r+y))
}
// Route to a neighboring hex. Returning parties avoid companies, cannot raid
// a second time and disperse if the path back is completely blocked.
function route(s:State,from:string,goal:string,launch=false){
 const target=tileById(goal,s)!
 const queue=new Map([[from,'']])
 for(const [tile,first] of queue){
   for(const id of adjacent(s,tile)){
     const t=tileById(id,s)
     if(!t||queue.has(id)||t.terrain==='water'||t.name||s.realm.villages[id]||forceAt(s,id)||
        s.realm.armies.some(a=>a.tile===id))continue
     if(launch&&!first&&(s.campaign.camps[id]||s.resourceSites[id]||s.campaign.sites[id]||s.legacy?.sites[id]||hasPioneer(s,id)||s.outposts.includes(id)||s.city.online.includes(id)||
        s.extractors.includes(id)||s.jobs.some(j=>j.tile===id)))continue
     if(distance(t,target)===1)return first||id
     queue.set(id,first||id)
   }
 }
}

export function raidFromCamp(s:State,news:string[]){
 const c=s.campaign
 if(c.raid&&(!c.camps[c.raid.origin]?.count||owner(s,c.raid.goal)!==c.raid.owner||s.turn>c.raid.departure)){
   delete c.raid
   news.push('The planned raid was abandoned.')
 }
 if(c.raid?.departure===s.turn){
   const raid=c.raid
   delete c.raid
   const {origin,goal}=raid,camp=c.camps[origin]
   const tile=route(s,origin,goal,true)
   if(!tile||c.forces.some(f=>f.origin)){news.push('The raiders could not depart.');return}
   const units=raidSize(raid.departure)
   c.forces.push({id:c.serial++,tile,origin,goal,raidOwner:raid.owner,kind:camp.kind,count:units*squadSize,owner:''})
   news.unshift(forceLabel(camp)+' at '+origin+' sent '+unitLabel(units)+' toward '+raidTarget(s,raid)+'.')
   return
 }
 // Keep fixed slots even after a camp is cleared. A missed warning never
 // launches a surprise raid, including on saves from the previous schedule.
 const slot=(s.turn+notice-firstRaid)/interval,camps=Object.values(c.camps)
 if(slot<0||!Number.isInteger(slot)||!camps.length||c.forces.some(f=>f.origin))return
 const camp=camps[slot%camps.length]
 if(!camp.count)return
 const origin=camp.tile,home=tileById(origin,s)!
 const range=(id:string)=>distance(home,tileById(id,s)!)
 const targets=[CAPITAL,...c.rivals.map(r=>r.home),...Object.keys(s.realm.villages)]
 const goal=targets.filter(id=>owner(s,id)).sort((a,b)=>range(a)-range(b))[0]
 c.raid={origin,goal,owner:owner(s,goal)!,departure:s.turn+notice}
 if(!s.explored.includes(origin))s.explored.push(origin)
 news.unshift(forceLabel(camp)+' at '+origin+' will send '+unitLabel(raidSize(c.raid.departure))+' toward '+raidTarget(s,c.raid)+' in '+notice+' turns. Intercept the party for XP or clear the camp to prevent departure.')
}

export function marchRaid(s:State,f:Force,news:string[]){
 const origin=f.origin!
 if(f.goal!==origin){
   const target=owner(s,f.goal)
   if(!target||f.raidOwner&&target!==f.raidOwner)f.goal=origin
   else if(adjacent(s,f.tile).includes(f.goal)){
     if(target===CAPITAL){
       s.incoming!.push({force:f.id,tile:f.goal})
       return
     }
     const r=s.campaign.rivals.find(x=>x.home===target)!
     const defended=s.campaign.forces.some(u=>u.owner===target&&u.kind==='Legion'&&
       (u.tile===f.goal||adjacent(s,u.tile).includes(f.goal)))
     if(defended){
       removeForce(s,f.id)
       news.push(ownerName(target)+' repelled a raid.')
       return
     }
     r.gold=Math.max(0,r.gold-35)
     r.materials=Math.max(0,r.materials-70)
     news.push(f.kind+' pillaged '+ownerName(target)+' territory and turned back.')
     f.goal=origin
     return
   }
 }
 const returning=f.goal===origin
 if(returning&&(!s.campaign.camps[origin]?.count||adjacent(s,f.tile).includes(origin))){
   removeForce(s,f.id)
   return
 }
 const next=route(s,f.tile,f.goal)
 if(next)f.tile=next
 else if(returning)removeForce(s,f.id)
 else f.goal=origin
}
