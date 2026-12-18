import type {State} from './game'
import {industries} from './provinces'
import {connected} from './campaign'

// Record the first qualifying turn. Losing a settlement later never revokes a distinction.
export function milestones(s:State){
 const towns=Object.entries(s.realm.villages).filter(([,v])=>v.status==='Claimed')
 const sites=new Set(towns.map(([,v])=>v.installation))
 return [
   {id:'outreach',title:'Beyond Ironhaven',goal:'Hold your first village',value:towns.length,target:1},
   {id:'watch',title:'Safe passage',goal:'Clear two raider camps',value:Object.values(s.campaign.camps).filter(f=>!f.count).length,target:2},
   {id:'network',title:'Trade league',goal:'Link two towns by working roads',value:towns.filter(([id,v])=>v.road&&connected(s,id)).length,target:2},
   {id:'regions',title:'Three provinces',goal:'Hold an arsenal, a mint and a relay at once',value:industries.filter(k=>sites.has(k)).length,target:3},
   {id:'industry',title:'Industrial power',goal:'Hold an industrial town',value:towns.filter(([,v])=>v.level===2).length,target:1},
   {id:'capital',title:'Seat of power',goal:'Capture a rival capital',value:s.realm.cities.length,target:1},
   ...s.compact?[{id:'conquest',title:'Conquest victory',goal:'Hold all three rival capitals',value:s.campaign.rivals.filter(r=>s.realm.cities.includes(r.home)).length,target:s.campaign.rivals.length}]:[]
 ].map(m=>({...m,earned:s.campaign.milestones[m.id]}))
}

export function recordMilestones(s:State){
 for(const m of milestones(s)){
   if(m.earned||m.value<m.target)continue
   s.campaign.milestones[m.id]=s.turn
   s.campaign.reports=['T'+s.turn+' · Milestone · '+m.title+' · '+m.goal,...s.campaign.reports].slice(0,24)
 }
}
