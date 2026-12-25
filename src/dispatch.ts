import {CAPITAL,type State} from './game'
import {ownerName,villageStores} from './campaign'
import {technology} from './research'
import {expansionTargets} from './frontierVillages'
import {raidTarget} from './raids'
import {speed} from './realm'

export const openingTurns=10
export type Dispatch={
 title:string;detail:string;label:string
 action:'research'|'city'|'army'|'march'|'pioneer'|'realm'|'site'
 tile?:string;warning?:boolean
 emblem?:'village'|'discovery'|'capital'
}

// Announce a state transition once, including wins resolved without a tactical turn.
export function achievement(before:State,s:State):Dispatch|undefined{
 if(before.seed!==s.seed||s.battle||s.campaign.result)return
 const claimed=Object.entries(s.realm.villages).find(([id,v])=>v.status==='Claimed'&&before.realm.villages[id]?.status==='Neutral')
 if(claimed){
   const [tile,v]=claimed
   return {emblem:'village',title:v.name+' joins your realm',
     detail:'+'+villageStores.gold+' gold · +'+villageStores.materials+' materials. Rest here to heal your survivors.',
     label:'Visit '+v.name,action:'site',tile}
 }
 const id=s.research.completed.find(key=>!before.research.completed.includes(key))
 const tech=id&&technology(id)
 if(tech){
   const recruit=['cavalry','artillery','walkers','automata'].includes(tech.id)
   return {emblem:'discovery',title:tech.name+' unlocked',detail:tech.unlock,
     label:recruit?'Train new units':s.research.path?'Choose research':'Choose specialization',action:recruit?'army':'research'}
 }
 const rival=s.campaign.rivals.find(r=>s.explored.includes(r.home)&&!before.explored.includes(r.home)&&!s.realm.cities.includes(r.home))
 if(rival)return {emblem:'capital',title:ownerName(rival.home)+' located',detail:'A rival capital is on your map. Inspect its defenses before marching.',label:'Inspect capital',action:'site',tile:rival.home}
}

// Once the army is in the player's hands the guide becomes one optional
// recommendation. Nothing here spends resources or ends a turn.
export function nextMove(s:State,idle:boolean):Dispatch{
 const troops=s.realm.armies
 const training=s.mobilization.queue.some(b=>!b.civilian)
 if(!troops.length&&!training)return {title:'Rebuild your army',detail:'Train Laser musketeers at Ironhaven to return to the field.',label:'Open Armies',action:'army'}
 const threat=s.campaign.forces.find(f=>f.kind!=='Scout'&&!f.patrol&&f.origin!==f.goal&&f.goal===CAPITAL&&s.explored.includes(f.tile))
 if(threat)return {warning:true,title:'Protect Ironhaven',detail:'Move a company beside the approaching enemy to intercept it.',label:'Locate enemy',action:'site',tile:threat.tile}
 const raid=s.campaign.raid
 if(raid?.owner===CAPITAL&&raid.departure>s.turn){
   const remaining=raid.departure-s.turn
   const known=s.explored.includes(raid.origin)
   return {warning:true,title:'Raid in '+remaining+(remaining===1?' turn':' turns'),
     detail:'Guard '+raidTarget(s,raid)+' or attack the camp before the raiders leave.',
     label:known?'Locate camp':'Review threats',action:known?'site':'realm',tile:known?raid.origin:undefined}
 }
 if(!s.research.active&&!s.jobs.some(j=>j.kind==='research')&&s.research.offers.length){
   const path=s.research.completed.length&&!s.research.path
   return {title:path?'Choose a specialization':'Choose a discovery',detail:path?'Speed up the next project on your chosen path.':'Put your knowledge to work on a new project.',label:'Open Research',action:'research'}
 }
 if(idle)return {title:'Builders available',detail:'Keep Ironhaven growing. Choose an open plot or upgrade a building.',label:'Build in town',action:'city'}
 const villages=expansionTargets(s)
 const village=villages.found[0],army=troops[0]
 if(!s.campaign.milestones.outreach&&army&&army.spent<speed(s,army)&&village){
   return {title:'Take your first village',detail:'Move beside '+village.name+' and select the crossed swords. Compare losses before attacking.',label:'Select Company '+army.id,action:'march'}
 }
 if(s.scout.moves>0)return {title:'Scout the frontier',detail:villages.hint?'Look '+villages.hint.direction+' of '+villages.hint.from+' for a village.':'Explore the edge of your chart for mines and rival borders.',label:'Select Pioneer',action:'pioneer'}
 return {title:'Chart your next conquest',detail:'Review nearby villages and rival empires. End your turn when ready.',action:'realm',label:'Open frontier'}
}
