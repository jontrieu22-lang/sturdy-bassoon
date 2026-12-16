import {armyDuty} from './assignments'
import {improvements,siteTypes} from './resourceSites'
import {estate} from './provinces'
import {representative,companyHealth} from './armyStatus'
import {pioneers,managed} from './pioneers'
import {isRelic} from './legacy'
import {siteKind} from './expeditions'
import {squadSize} from './roster'
import {forceLabel,visibleForce,threatened,blockaded} from './campaign'
import {CAPITAL,facility,influence,type State,type Tile} from './game'

export function occupants(s:State,id:string){
  const companies=s.realm.armies.filter(a=>a.tile===id)
  const troops=companies.reduce((sum,a)=>sum+a.count,0)
  const units=companies.flatMap(a=>companyHealth(a).units)
  const unitCount=units.length
  const workers=pioneers(s).filter(({p})=>p.tile===id)
  return {companies,lead:representative(units),unitCount,troops,pioneer:workers.length>0,workers,count:companies.length+workers.length}
}

export type Settlement={name:string,panel:'Ironhaven'|'Town'|'Sector'}
export function markers(s:State,t:Tile){
  const {companies,lead,unitCount,troops,pioneer,workers}=occupants(s,t.id)
  const site=facility(t),post=s.outposts.includes(t.id),job=s.jobs.find(j=>j.tile===t.id)
  const poi=s.resourceSites[t.id],claimed=s.claims.includes(t.id),developed=s.extractors.includes(t.id)
  const deposit=t.resource&&influence(s,t)&&(developed?improvements[t.resource]:{data:'Knowledge',supplies:'',materials:'Materials'}[t.resource])
  const village=s.realm.villages[t.id]
  const symbol=s.explored.includes(t.id)&&estate(village)?.symbol
  const label=village?.name+(symbol?' '+symbol:'')
  const name=poi?siteTypes[poi].name:village?(village.status==='Occupied'?'Occupied · ':'')+label+(village.level?' ✦'.repeat(village.level):'')+(village.road?' ⇄':''):site?(site==='Laboratory'?'Lab':'Foundry'):t.name||(post?'Post':deposit)
  const state=poi&&!claimed?(s.realm.frontier[t.id]?'◆':'◇'):village?.patron&&village.status!=='Occupied'?'◆':village?({Neutral:'◇',Occupied:'⚔',Claimed:'⚑',Subjugated:'◆',Raided:'×'})[village.status]:site?(s.city.online.includes(t.id)?'✓':'○'):''
  const force=visibleForce(s,t.id)
  const signal=s.explored.includes(t.id)&&s.campaign.sites[t.id]
  const historic=s.explored.includes(t.id)&&s.legacy?.sites[t.id]
  const base=force?.occupation?'⚔ Occupied · '+force.occupation+'T':force?.patrol&&threatened(s,force.patrol)?(blockaded(s,force.patrol)?'⚔ Blockade':'⚔ Patrol · '+(force.blockadeTurn!-s.turn)+'T'):force?.kind==='Scout'?'Scout':force?'⚔ '+forceLabel(force)+' '+Math.ceil(force.count/squadSize):s.explored.includes(t.id)&&s.campaign.camps[t.id]?'× Camp ruins':isRelic(signal||undefined)?'✧ '+signal:historic?(historic.restored?'✧ ':'× ')+historic.name:signal?(siteKind(signal)==='Anomaly'?'✦ Anomaly':siteKind(signal)==='Cache'?'◆ Cache':'◇ '+signal):[post||claimed?'⚑':'',state,name,developed&&site?'◆':'',s.siteRoads[t.id]?'⇄':'',job?job.remaining+'T':''].filter(Boolean).join(' ')
  const settlement:Settlement|undefined=force||!s.explored.includes(t.id)?undefined:
    t.id===CAPITAL?{name:'Ironhaven',panel:'Ironhaven'}:
    village?.status==='Claimed'?{name:label,panel:village.level?'Town':'Sector'}:
    t.name&&s.realm.cities.includes(t.id)?{name:t.name,panel:'Town'}:undefined
  const army=companies.length?(lead?.veteran?'★':'⚔')+companies.length:''
  const units=[pioneer?'Pioneer':'',army,unitCount?String(unitCount):''].filter(Boolean).join(' ')
  const delegated=s.council.marshal.mode==='automate'?companies.filter(a=>armyDuty(s,a)).length:0
  return {settlement,lead,workers,delegated,automated:workers.some(({unit})=>managed(s,unit)),companyCount:companies.length,armored:companies.some(a=>a.heavy||a.walker),base,units,army,pioneer,troops,unitCount,important:!!(poi||claimed||developed||historic||force||signal||village||site||post||t.name||job)}
}
