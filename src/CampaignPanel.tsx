import {skirmishLimit,skirmishDamage} from './autoAttack'
import {railStops,transferByRail} from './transit'
import {siteName} from './mobilization'
import {hasTechnology} from './research'
import {raidSize,raidTarget} from './raids'
import {coalition,leadingEmpire} from './rivalWars'
import {counterattacks,garrison,siegeLimit,empires,estate,bonusText} from './provinces'
import {FrontierIntel,Milestones} from './Empire'
import {expansionTargets} from './frontierVillages'
import {rivalOutput} from './rivalIndustry'
import {Forecast} from './Forecast'
import {signal,isRelic,bearing} from './legacy'
import {ExperienceBar} from './ExperienceBar'
import {companyHealth} from './armyStatus'
import {siteDescription,siteKind,siteAccess} from './expeditions'
import {useState} from 'react'
import {AutomataRoster} from './AutomataRoster'
import {workingSite} from './mobilization'
import {resourceLabels,siteProduction,siteRate} from './resourceSites'
import {CAPITAL,distance,facility,tileById,type State} from './game'
import {forceLabel,campBounty,deals,trucePrice,roadImpact,blockaded,threatened,hireGuard,guardCost,type Force,mergedCompany,repair,commander,expenses,fieldNames,ownerName,reorganize,upkeepText,treaty,truce,visibleForce,connected} from './campaign'
import {deployedUnits,equipmentUpkeep,squadSize,kinds,unitLabel,companyRoster,companyUnits} from './roster'
import {roles} from './battle'
import {mobility,pace,type Army} from './realm'

type Props={s:State;commit:(s:State)=>void}
export function PatrolNotice({s,f,commit,center,council}:{council:()=>void,f:Force,center:(id:string)=>void}&Props){
 const id=f.patrol!,v=s.realm.villages[id],active=threatened(s,id),blocked=blockaded(s,id)
 const remaining=(f.blockadeTurn??s.turn)-s.turn
 return <section className="relic patrol-notice">
   <b>{active?v.name+(blocked?' · Blockaded':' · ' +remaining+(remaining===1?' turn':' turns')+' to blockade'):'Contested materials'}</b>
   {active&&<p>{blocked?'Trade and trust growth are suspended.':'The patrol threatens trade worth 4 gold per turn. A blockade also stops trust growth.'} Clear it at any time to secure trade.</p>}
   <button className="crop" onClick={()=>center(f.tile)}>Locate patrol · {f.tile}<small>Move a company alongside and win for 90 materials and 25 gold{active?' plus trade':''}.</small></button>
   {active&&<button className="crop" onClick={council}>Open Marshal orders<small>Enable the Marshal and choose Auto-attack for a nearby company.</small></button>}
   {active&&<button className="crop" disabled={s.realm.gold<guardCost||!!s.campaign.result} onClick={()=>commit(hireGuard(s,id))}>Hire guards · {guardCost} gold<small>Secure trade immediately. No battle or salvage.{s.realm.gold<guardCost&&' Need '+(guardCost-s.realm.gold)+' more gold.'}</small><Forecast s={s} next={hireGuard(s,id)}/></button>}
 </section>
}
export function SkirmishOrders({s,commit}:Props){
 return <label className="garrison-orders">
   <input type="checkbox" checked={!!s.autoSkirmishes} onChange={e=>commit({...s,autoSkirmishes:e.target.checked})}/>
   <span>Fast skirmishes<small>Automatically defend against up to {skirmishLimit} enemies on a win with no units lost and at most {skirmishDamage} HP taken. Skip the report for similar field attacks you confirm. Promotion choices still pause play.</small></span>
 </label>
}
export function GarrisonOrders({s,commit}:Props){
 return <><SkirmishOrders s={s} commit={commit}/><label className="garrison-orders">
   <input type="checkbox" checked={!!s.autoGarrison} onChange={e=>commit({...s,autoGarrison:e.target.checked})}/>
   <span>Auto-resolve safe garrison defenses<small>Applies to future battles when no field army is present and the forecast shows a win with no unit losses.</small></span>
 </label></>
}
export function CampaignPanel({s,commit,center,council}:{council:()=>void,center:(id:string)=>void}&Props){
 const [tab,setTab]=useState('Frontier')
 const c=s.campaign,e=expenses(s)
 const leader=s.rivalWars?leadingEmpire(s):undefined
 const coalitionOpen=leader&&!c.rivals.some(r=>r.home===leader&&r.pact)
 const camps=Object.values(c.camps).filter(f=>f.count&&s.explored.includes(f.tile))
 const contacts=c.forces.filter(f=>visibleForce(s,f.tile))
 const home=tileById(CAPITAL,s)!
 const nearby=s.turn<=5?s.explored.map(key=>tileById(key,s)!).filter(t=>distance(home,t)<=3):[]
 const {found:charted,hint:rumor}=expansionTargets(s)
 const found=charted.filter(v=>!s.realm.villages[v.id].installation)
 const foundry=nearby.find(t=>distance(home,t)===2&&facility(t)==='Foundry'&&!s.city.online.includes(t.id))
 const sites=s.explored.filter(key=>c.sites[key]).sort((a,b)=>Number(isRelic(c.sites[b]))-Number(isRelic(c.sites[a])))
 const hint=signal(s),events=s.legacy?.events??[]
 const held=Object.entries(s.realm.villages).filter(([,v])=>v.status==='Occupied')
 return <section className="campaign">
 <div className="front-banner"><small>TURN {s.turn} · IRONHAVEN</small><h3>{c.result?'Ironhaven fell':'Capital integrity · '+c.fort+'/100'}</h3>
 <progress value={c.fort} max={100}/>{!c.result&&c.fort<100&&<button disabled={s.stock.materials<160||c.repaired===s.turn} onClick={()=>commit(repair(s))}>Repair +20 · 160 materials<Forecast s={s} next={repair(s)}/></button>}</div>
 {s.compact&&<button className="crop" onClick={()=>setTab('Rivals')}><b>{c.milestones.conquest?'Conquest victory · Turn '+c.milestones.conquest:'Quick conquest · '+s.realm.cities.length+'/3 rival capitals'}</b><small>{c.milestones.conquest?'Continue building your empire.':'Capture all three capitals to win. View rivals →'}</small></button>}
 {counterattacks(s).map(({home,name,through})=><button key={home} className="crop exposed-capital" onClick={()=>center(home)}>
   <b>Counterattack {name} · {through===s.turn?'Last turn':'Through turn '+through} →</b>
   <small>{garrison(s,home)/5} defenders · Two fewer while training is paused. Locate capital.</small>
 </button>)}
 <div className="council-tabs">{['Frontier','Rivals','Milestones','Logistics','Reports','Chronicle'].map(k=><button key={k} className={k===tab?'active':''} onClick={()=>setTab(k)}>{k}</button>)}</div>
 {tab==='Frontier'?<>
 <GarrisonOrders s={s} commit={commit}/>
 {c.raid&&<button className="crop" onClick={()=>center(c.raid!.origin)}>
   <b>{forceLabel(c.camps[c.raid.origin])} → {raidTarget(s,c.raid)}</b><br/>
   <small>{unitLabel(raidSize(c.raid.departure))} · Leaves on turn {c.raid.departure} · Locate camp →</small><br/>
   <small>Intercept the party for XP or clear the guarded camp before departure.</small>
 </button>}
 {held.map(([key,v])=><button className="crop occupied-town" key={key} onClick={()=>center(key)}>
   <b>{v.name} under {ownerName(v.patron!)} occupation</b><small>Retake the town or negotiate a withdrawal →</small>
 </button>)}
 {contacts.filter(f=>f.patrol).map(f=><PatrolNotice council={council} key={f.id} s={s} f={f} center={center} commit={commit}/>)}
 <FrontierIntel s={s} center={center} commit={commit}/>
 {(camps.some(f=>f.kind==='Automata')||contacts.some(f=>f.kind==='Automata'))&&<AutomataRoster/>}
 {camps.length>0&&<section><h3>Raider camps · {camps.length} charted</h3>
 <div className="front-grid">{camps.map(f=><button key={f.id} onClick={()=>center(f.tile)}>
   <b>{forceLabel(f)} · {f.tile} →</b><br/>{Math.ceil(f.count/squadSize)} guards · {campBounty(f)} gold
 </button>)}</div><p>Camps raid the nearest settlement, including rival territory. Raids grow from one unit to four. Only one party can march at a time. Clear a camp to stop future raids. You cannot settle here.</p></section>}
 {(found.length>0||rumor)&&<section className="frontier-villages">
   {found.length>0&&<h3>{charted.length===found.length?'Neutral villages':'Other neutral villages'} · {found.length} charted</h3>}
   {found.length>0&&<div className="front-grid">{found.map(v=><button key={v.id} onClick={()=>center(v.id)}>
     <b>{v.name} · {v.id} →</b><br/>{v.range} hexes {v.direction} of {v.from}
   </button>)}</div>}
   {rumor&&<p>Scouts report another village {rumor.direction} of {rumor.from}, about {Math.max(1,rumor.range-1)}–{rumor.range+1} hexes away. Send a Pioneer to locate it.</p>}
 </section>}
 {hint&&<aside className="signal-note"><small>INTERCEPTED SIGNAL · {hint.band} HEXES FROM IRONHAVEN</small>
   <strong>Search {hint.direction} with the Pioneer</strong><span>{hint.clue}</span></aside>}
 {sites.length>0&&<><h3>Expedition sites</h3>
 <div className="front-grid">{sites.map(key=><button key={key} onClick={()=>center(key)}>
   <small>{isRelic(c.sites[key])?'✧ Landmark':siteKind(c.sites[key])} · {siteAccess(c.sites[key])}</small><br/>
   <b>{c.sites[key]} · {key}</b><br/>{siteDescription(c.sites[key])}<br/>View site →
 </button>)}</div></>}
 {s.claims.length>0&&<><h3>Operating sites · {s.claims.length}</h3>
 <div className="front-grid">{s.claims.map(id=>{
   const lines=siteProduction(s,id)
   return <button key={id} onClick={()=>center(id)}>
     <b>{lines.map(l=>l.name).join(' + ')} · {id}</b><br/>
     {!workingSite(s,id)?'Occupied':lines.map(l=>'+'+siteRate(s,id,l.base)+' '+resourceLabels[l.resource]+'/turn').join(' · ')}
   </button>
 })}</div></>}
 {foundry&&<><h3>Near Ironhaven</h3>
 <div className="front-grid">
   {foundry&&<button onClick={()=>center(foundry.id)}><b>Foundry · {foundry.id}</b><br/>Pay 80 gold and 150 materials with a Pioneer to restart for +5 production and faster cavalry and artillery training.</button>}
 </div></>}
 {contacts.some(f=>!f.patrol)&&<p>Select a scout to march and attack in one order. Other forces require an adjacent company. Reserve troops defend Ironhaven.</p>}
 </>:tab==='Rivals'?<>
 <h3>Rival empires · {c.rivals.filter(r=>!r.overlord&&!s.realm.cities.includes(r.home)).length} independent</h3>
 {leader&&<aside className="signal-note">
   <small>REGIONAL POWER</small>
   <strong>{ownerName(leader)} leads in territory</strong>
   <span>{coalitionOpen?'Pay for an eight-turn alliance with a weaker empire. Its legions will march on '+ownerName(leader)+' and leave your forces alone.':'You have a treaty with the leader.'}</span>
 </aside>}
 <p>Conquer a capital for 50 gold and 120 materials, then collect 20 gold per turn and inherit its specialty.</p>
 {empires(s).map((f,i)=>{
 const r=c.rivals[i],price=trucePrice(s,r.home),last=events.find(e=>e.rival===r.home)
 const out=rivalOutput(s,r,f.income)
 const held=s.realm.cities.includes(f.home)
 const fallen=held||!!r.overlord
 const targets=[...new Set(out.armies.map(a=>a.goal).filter(id=>id!==r.home&&c.rivals.some(x=>x.home===id)))]
 const status=held?'Yours':r.overlord?'Annexed by '+ownerName(r.overlord):r.allyTarget?'Allied against '+ownerName(r.allyTarget)+' · '+r.pact+' turns':r.pact?'Truce · '+r.pact+' turns':r.located?'Knows your capital':'Searching for Ironhaven'
 const claims=s.explored.filter(id=>s.realm.frontier[id]===r.home).length
 const clients=s.explored.filter(id=>s.realm.villages[id]?.patron===r.home).length
 return <article className="line empire-card" key={f.home} style={{borderLeftColor:f.color}}>
 <span><b style={{color:f.color}}>{f.name}</b> · {f.style}<br/>{status}
 {s.explored.includes(r.home)?<button onClick={()=>center(r.home)}>Locate →</button>:
   s.compact&&<small className="rival-memory">Scout {bearing(home,tileById(r.home,s)!)} of Ironhaven.</small>}
 {!fallen&&<>
 {!!r.siege&&<small className="rival-memory">Capital defenses · {siegeLimit-r.siege}/{siegeLimit} · Smaller garrison as defenses fall</small>}
 {!!targets.length&&<small className="rival-memory">Marching against {targets.map(ownerName).join(', ')}</small>}
 <small className="rival-memory">{f.doctrine}</small>
 <small>Charted · {claims} frontier tiles · {clients} villages</small>
 <small className="rival-memory">{r.rebuildUntil&&r.rebuildUntil>s.turn?'Rebuilding · Training resumes on turn '+r.rebuildUntil:r.training?(r.pact&&!r.allyTarget?'Training paused':'Training')+' · '+Math.min(out.required,r.training.completed)+'/'+out.required+' points':'No legion in training'}{out.blocked>0&&' · '+out.blocked+' sites disrupted'}</small>
 <details className="rival-industry"><summary>War economy</summary>
 <small>{r.gold} gold · {r.materials} materials · {r.food} food · {r.population} residents<br/>
 Net per turn · {out.gold} gold · {out.materials} materials · {out.food} food · {out.points} training points</small></details>
 </>}<small className="rival-memory">{s.realm.cities.includes(f.home)?'Inherited':'Capture'} · {f.legacy} · {f.reward}</small>{last&&<small className="rival-memory">Turn {last.turn} · {last.title}</small>}</span>
 {!fallen&&!r.pact&&<div className="empire-treaties">
 {coalitionOpen&&r.home!==leader&&<button disabled={s.realm.gold<price} onClick={()=>commit(coalition(s,r.home))}>Ally · {price} gold<small>Against {ownerName(leader!)}</small></button>}
 <button disabled={s.realm.gold<price} onClick={()=>commit(truce(s,f.home))}>Truce · {price} gold<Forecast s={s} next={truce(s,f.home)}/></button></div>}</article>})}
 <p>Station a company on a rival frontier deposit to stop its output. Truces pay the rival, restore deposits and pause invasions and training for eight turns. Occupied towns need a separate withdrawal. Each repeat treaty costs 40 more gold. Attacking breaks the pact.</p>
 </>:tab==='Milestones'?<Milestones s={s}/>:tab==='Logistics'?<>
 <p>Per turn · +{e.trade} trade · −{e.wages} wages · −{e.field} field surcharge · −{equipmentUpkeep(deployedUnits(s.realm.armies))} materials for field equipment · −{e.administration} administration · −{s.outposts.length*4} checkpoints</p>
 <p>Friendly territory grants +10% strength at normal wages. Neutral ground adds 25% to wages and enemy land adds 50%, rounded per company. Unpaid wages cause attrition. Settlements, connected checkpoints and working roads extend friendly support. Start a turn on a working road for +1 AP.</p>
 <p>Garrison a ridge for +40% defense. Protect road tiles to keep trade flowing. Each trade village adds 4 gold per turn and each linked settlement adds 3. A Trading depot adds 12 more while its road is connected. Township specialties depend on nearby terrain.</p>
 {Object.entries(s.realm.villages).filter(([,v])=>v.road||v.trade).map(([id,v])=><button key={id} onClick={()=>center(id)}>{v.name} · {v.trade?blockaded(s,id)?'Blockaded':'Trade partner':roadImpact(s,id)}</button>)}
 {s.realm.armies.map(a=><div key={a.id} className="line"><span>Company {a.id} · {upkeepText(s,a)}</span> <button onClick={()=>center(a.tile)}>Locate</button></div>)}
 </>:tab==='Chronicle'?<section className="chronicle">
 <h3>Ironhaven · World {s.seed}</h3>
 {!events.length&&<p>Build your first civic project, restore a landmark or bring a company home from battle to start your history.</p>}
 {events.map((event,i)=>{
   const a=s.realm.armies.find(u=>u.id===event.company)
   return <article key={i}><small>TURN {event.turn}{event.rival?' · '+ownerName(event.rival):''}</small>
     <h4>{event.title}</h4><p>{event.detail}</p>
     {s.explored.includes(event.tile)&&<button onClick={()=>center(event.tile)}>View {event.tile} →</button>}
     {a&&<button onClick={()=>center(a.tile)}>Find Company {a.id} →</button>}
   </article>
 })}
 </section>:c.reports.length?c.reports.map((line,i)=><p key={i}>{line}</p>):<p>No dispatches yet.</p>}
 </section>
}
export function Diplomacy({s,id,commit}:Props&{id:string}){
 const v=s.realm.villages[id],g=s.realm.gold,asset=estate(v)
 if(blockaded(s,id))return <p>Clear the blockade to resume negotiations.</p>
 if(v.patron)return <p>Under {ownerName(v.patron)} protection. Defeat the defenders or conquer their patron.</p>
 return <section>
 {!v.trade?<button className="crop" disabled={g<30} onClick={()=>commit(treaty(s,id,'trade'))}>Open trade · 30 gold<small>+4 gold/turn · Opens protection talks</small><Forecast s={s} next={treaty(s,id,'trade')}/></button>:
 !v.protected?<button className="crop" disabled={g<45} onClick={()=>commit(treaty(s,id,'protect'))}>Offer protection · 45 gold<small>Defend this trading partner for three turns to unlock annexation.</small><Forecast s={s} next={treaty(s,id,'protect')}/></button>:
 <button className="crop" disabled={g<deals.annex||(v.trust??0)<3} onClick={()=>commit(treaty(s,id,'annex'))}>Peaceful annexation · {deals.annex} gold<small>Trust {Math.min(3,v.trust??0)}/3 · +12 food{asset&&' and '+bonusText(asset)}, −2 administration and −4 trade gold per turn, plus empire size costs</small><Forecast s={s} next={treaty(s,id,'annex')} full/></button>}
 <p>{v.trade?'Attacking ends trade. ':''}A second raid sends survivors to a rival for protection.</p>
 </section>
}
export function MergeCompanies({s,companies,preferred,onMerge}:{
 s:State;companies:Army[];preferred:number;onMerge:(from:number,to:number)=>void
}){
 const [destination,setDestination]=useState(preferred)
 const [source,setSource]=useState(0)
 const to=companies.find(u=>u.id===destination)??companies[0]
 const others=companies.filter(u=>u!==to)
 const from=others.find(u=>u.id===source)??others[0]
 const result=mergedCompany(s,from,to)
 const option=(u:Army)=><option key={u.id} value={u.id}>Company {u.id} · {unitLabel(companyUnits(u).length)}</option>
 return <section className="merge-companies">
   <label>Keep <select value={to.id} onChange={e=>setDestination(Number(e.target.value))}>{companies.map(option)}</select></label>
   {others.length>1&&<label>Add <select value={from.id} onChange={e=>setSource(Number(e.target.value))}>{others.map(option)}</select></label>}
   <p>{fieldNames[commander(to)]} · {result.walker?'Walker':result.heavy?'Heavy':'Light'}<br/>
     {unitLabel(companyUnits(result).length)} · {mobility(s,result)} · {pace(s,result)}</p>
   <button onClick={()=>onMerge(from.id,to.id)}>Merge Company {from.id} into {to.id}</button>
 </section>
}

export function CompanyTools({s,a,commit}:Props&{a:Army}){
 const roster=companyRoster(a),health=companyHealth(a)
 const battles=s.legacy?.events.filter(e=>e.company===a.id)??[]
 const others=s.realm.armies.filter(u=>u.tile===a.tile&&u.id!==a.id)
 return <div className="company-tools">
 <p>{fieldNames[commander(a)]} · {['+1 extra AP on working roads','+15% strength','Heavy units keep full battlefield movement'][commander(a)]}</p>
 <p>{upkeepText(s,a)}</p>
 {hasTechnology(s,'logistics')&&<div className="rail-orders">
 <small>Imperial Railways · Start at a connected town with no moves spent. Travel ends this company's turn.</small>
 {railStops(s,a).map(id=><button key={id} onClick={()=>commit(transferByRail(s,a.id,id))}>Rail to {siteName(s,id)}</button>)}
 </div>}
 {battles.length>0&&<details><summary>Service history · {battles.length}</summary>{battles.map((e,i)=><p key={i}>Turn {e.turn} · {e.title}<br/>{e.detail}</p>)}</details>}
 <details><summary>Unit health & promotions · {health.hp}/{health.max} HP</summary>
 <p>Destroyed units are lost permanently. End a turn in a claimed village or friendly city to heal 20% of each unit’s max HP for free, rounded to the nearest point. Field Medicine doubles base healing. Biochemistry, Trauma Care and Garrisons each add 1 HP. Survivors earn XP from combat and support. Veterans earn a name and +1 damage at 50 XP.</p>
 {health.units.map(unit=>{
   const {kind,start,hp,max,nickname,rank,veteran,specialty}=unit
   return <p key={start}>{nickname||unit.designation} · {roles[kind].name} · {hp}/{max} HP · {veteran&&'★ '}{rank} {specialty}
     <ExperienceBar unit={unit}/>
   </p>
 })}
 </details>
 {others.map(b=><section key={b.id}><p>To Company {b.id} · Individual transfers require two unspent companies.</p>
 <button onClick={()=>commit(reorganize(s,a.id,b.id))}>Merge into Company {b.id}</button>
 {kinds.filter(k=>roster.includes(k)).map(k=><button key={k} disabled={!!(a.spent||b.spent)} onClick={()=>commit(reorganize(s,a.id,b.id,k))}>Transfer {roles[k].name}</button>)}</section>)}
 </div>
}
