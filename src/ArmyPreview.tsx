import {ExperienceBar} from './ExperienceBar'
import {companyHealth,representative} from './armyStatus'
import {useState} from 'react'
import {ChevronDown,ChevronLeft,ChevronRight,ChevronUp} from 'lucide-react'
import {Miniature} from './Battlefield'
import {roles} from './battle'
import {capacity,supplyText} from './campaign'
import {canRecover,mobility,pace,strength,type Army} from './realm'
import {unitLabel} from './roster'
import type {State} from './game'

function HealthBar({hp,max,label}:{hp:number;max:number;label:string}){
 const tone=hp*3<=max?'critical':hp<max?'wounded':'healthy'
 return <span className={'readiness-bar '+tone} role="meter" aria-label={label}
   aria-valuenow={hp} aria-valuemin={0} aria-valuemax={max}>
   <span style={{width:(100*hp/max)+'%'}}/>
 </span>
}

export function FormationButton({s,a,selected,choose}:{s:State;a:Army;selected:boolean;choose:()=>void}){
 const {hp,max,units,veterans,closest}=companyHealth(a)
 const lead=representative(units)
 return <button className="formation-choice" data-unit={a.id} data-tile={a.tile} aria-pressed={selected} onClick={choose}>
   <span>{lead&&<span className="preview-art"><Miniature kind={lead.kind}/></span>}<b>Company {a.id} · {unitLabel(units.length)}{veterans>0&&<span className="service-star" aria-label={veterans+' veterans'}> ★{veterans}</span>}</b><b>{hp}/{max} HP</b></span>
   <HealthBar hp={hp} max={max} label={'Company '+a.id+' health'}/>
   <ExperienceBar unit={closest} summary/>
   <span>{a.walker?'Walker':a.heavy?'Heavy':'Light'}{a.roster?.includes('sapper')?' · Sappers':''}{a.leader?' · Marshal':''}
     <span>{mobility(s,a)} · {pace(s,a)}</span></span>
 </button>
}

type PreviewProps={s:State;a:Army;companies:Army[];select:(unit:number)=>void}
export function ArmyPreview({s,a,companies,select}:PreviewProps){
 const [folded,fold]=useState(false)
 const {hp,max,units,wounded,closest}=companyHealth(a)
 const last=s.legacy?.events.find(e=>e.company===a.id)
 const casualties=a.casualties?.length??0
 const supply=a.supply??capacity(a)
 const cycle=(delta:number)=>select(companies[(companies.indexOf(a)+delta+companies.length)%companies.length].id)
 const Toggle=folded?ChevronDown:ChevronUp
 return <aside className="army-preview" aria-label="Army status">
   <div className="preview-heading">
     {companies.length>1&&<button aria-label="Previous company" onClick={()=>cycle(-1)}><ChevronLeft size={16}/></button>}
     <button className="preview-toggle" aria-expanded={!folded} onClick={()=>fold(!folded)}>
       <strong>Company {a.id}</strong><b>{hp}/{max} HP</b><Toggle size={16}/>
     </button>
     {companies.length>1&&<button aria-label="Next company" onClick={()=>cycle(1)}><ChevronRight size={16}/></button>}
   </div>
   <HealthBar hp={hp} max={max} label="Company health"/>
   {folded&&<ExperienceBar unit={closest} summary/>}
   {!folded&&<>
     <div className="preview-stats">
       <span>{unitLabel(units.length)}</span><span>{strength(s,a)} strength</span>
       <span className={supply<=2?'low-supply':''}>{supply}/{capacity(a)} supply</span>
     </div>
     <small className="recent-deed">{supplyText(s,a)}</small>
     {last&&<small className="recent-deed">Turn {last.turn} · {last.title}</small>}
     <div key={a.id} className="preview-body" tabIndex={0} aria-label="Unit health and experience">
       {units.map(unit=>{
         const {kind,start,hp,max,nickname,code,rank,veteran}=unit
         const name=nickname||unit.designation
         return <div className="preview-row" key={start}>
           <span className="preview-art"><Miniature kind={kind}/></span>
           <div>
             <div className="preview-label"><b>{veteran&&<span className="service-star" aria-hidden="true">★ </span>}{name}</b><span>{hp}/{max} HP</span></div>
             <HealthBar hp={hp} max={max} label={code+' '+name+' health'}/>
             <ExperienceBar unit={unit}/>
             <small><b>{code}</b> · {roles[kind].name} · <span className={veteran?'service-star':''}>{rank}</span></small>
           </div>
         </div>
       })}
     </div>
     {!!(wounded||casualties)&&<div className="preview-recovery">
       <b>{[wounded?wounded+' wounded':'',casualties?casualties+(casualties===1?' casualty':' casualties'):''].filter(Boolean).join(' · ')}</b>
       {canRecover(s,a)?'End turn here to recover.':'Rest in a friendly city or claimed village.'}
     </div>}
   </>}
 </aside>
}
