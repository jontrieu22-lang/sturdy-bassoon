import {Award,Coins,Factory,RadioTower,ShieldAlert} from 'lucide-react'
import type {State} from './game'
import type {Village} from './realm'
import {contested,negotiateWithdrawal,ownerName,withdrawalPrice} from './campaign'
import {Forecast} from './Forecast'
import {regionalLeads} from './frontierVillages'
import {fieldReports} from './intelligence'
import {milestones} from './milestones'
import {estate,bonusText,factionAt,installations} from './provinces'
import {townBuildings} from './townCity'

const icons={arsenal:Factory,mint:Coins,relay:RadioTower}
export function InstallationNote({v}:{v:Village}){
 const asset=estate(v)
 if(!asset||!v.installation)return null
 const Icon=icons[v.installation]
 return <div className={'estate '+v.installation}>
   <b><Icon size={16}/> {asset.region} · {asset.name}</b>
   <span>{v.status==='Claimed'?'':'Claim for '}{bonusText(asset)} per turn</span>
   <small>{v.level?'Inherited':'Staffed at township rank ·'} {townBuildings[asset.building][0]}{asset.training?' · +1 training per turn':''}</small>
 </div>
}

export function CapitalNote({id,held=false}:{id:string,held?:boolean}){
 const f=factionAt(id)
 return f?<p><b>{held?'Inherited':'Capture for'} {f.legacy}</b> · {f.reward}<br/>{!held&&<>+50 gold and +120 materials now<br/></>}Capital income · +20 gold per turn<br/>Army Assembler · 3 base training points per turn</p>:null
}

type Navigation={s:State,center:(id:string)=>void}
export function FrontierIntel({s,center,commit}:Navigation&{commit:(s:State)=>void}){
 const reports=fieldReports(s),plans=contested(s)
 const recent=s.legacy?.events.filter(e=>e.title.endsWith(' expanded')&&s.turn-e.turn<4&&s.explored.includes(e.tile))
 return <>
 {reports.length>0&&<section className="intel">
   <h3><ShieldAlert size={17}/> Field reports · {reports.length}</h3>
   {reports.map(report=>{
     const plan=plans.find(f=>f.id===report.id)
     const asset=estate(s.realm.villages[report.tile])
     return <div key={report.id} className="dispatch">
       <button className="crop" onClick={()=>center(report.tile)}>
         {report.source} · {report.order} {report.location} →
         <small>{report.detail}{asset?' · '+asset.name:''}</small>
       </button>
       {report.contact&&report.contact!==report.tile&&<button onClick={()=>center(report.contact!)}>Locate force</button>}
       {plan&&<button disabled={s.realm.gold<withdrawalPrice(plan)} onClick={()=>commit(negotiateWithdrawal(s,plan.id))}>Pay to withdraw · {withdrawalPrice(plan)} gold<small>Funds their next army</small><Forecast s={s} next={negotiateWithdrawal(s,plan.id)}/></button>}
     </div>
   })}
 </section>}
 {recent?.map(e=><button key={e.tile} className="crop" onClick={()=>center(e.tile)}>Turn {e.turn} · {e.detail} →</button>)}
 <h3>Regional prizes</h3>
 <div className="provinces">{regionalLeads(s).map(({kind,charted,direction})=>{
   const asset=installations[kind],Icon=icons[kind]
   return <article className={'estate '+kind} key={kind}>
     <b><Icon size={17}/> {asset.region}</b>
     <span>{asset.symbol} {asset.name} · {bonusText(asset)}/turn</span>
     {direction?<small>Scout {direction} of Ironhaven</small>:!charted.length&&<small>No site in this world</small>}
     {charted.map(([id,v])=><button key={id} onClick={()=>center(id)}>
       {v.name} · {id} →<small>{reports.some(r=>r.tile===id)?'Contested · ':''}{v.patron?ownerName(v.patron):v.status}</small>
     </button>)}
   </article>
 })}</div>
 </>
}

export function Milestones({s}:{s:State}){
 const goals=milestones(s)
 return <>
 <h3>Empire milestones · {goals.filter(m=>m.earned).length} of {goals.length}</h3>
 <p>Earn these in any order. The first turn you achieve each one stays on record, even if your borders change.</p>
 <div className="distinctions">{goals.map(m=><article key={m.id} className={'estate'+(m.earned?' earned':'')}>
   <b><Award size={19}/> {m.title}</b>
   <span>{m.goal}</span>
   <small>{m.earned?'Earned on turn '+m.earned:m.value+' / '+m.target}</small>
   <progress value={m.earned?m.target:m.value} max={m.target}/>
 </article>)}</div></>
}
