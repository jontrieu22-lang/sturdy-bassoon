import {useMemo,useState,type ReactNode} from 'react'
import {openingPlans,preferredPlan,type Plan} from './formationAdvice'
import type {State} from './game'
import {unitLabel} from './roster'

export function FormationChoice({prepared,children}:{prepared:State;children:(plan:Plan,controls:ReactNode)=>ReactNode}){
 const plans=useMemo(()=>openingPlans(prepared),[prepared])
 const [choice,select]=useState<string>()
 const best=preferredPlan(plans)
 const chosen=plans.find(p=>p.name===choice)??best
 const controls=<section className="formation-choice">
   <h3>Choose your formation</h3>
   <p>Starting positions change who takes fire. The suggestion favors victory, then fewer losses.</p>
   <div role="group" aria-label="Formation forecasts">
     {plans.map(p=>{
       const {lost,outcome,damage}=p.forecast
       return <button key={p.name} aria-pressed={p===chosen} onClick={()=>select(p.name)}>
         <b>{p.name}{p===best&&<small>Suggested</small>}</b>
         <span>{outcome==='Repelled'?'Stalemate':outcome} · {lost+' lost'}</span>
         <span>−{damage} HP</span>
       </button>
     })}
   </div>
   <p role="status"><b>Auto-resolve · {chosen.forecast.outcome}</b> · {unitLabel(chosen.forecast.lost)} lost. {best.forecast.outcome!=='Victory'?'Consider returning with more troops.':chosen!==best?'Compare with '+best.name+' before committing.':'Both battle options start in this formation.'}</p>
 </section>
 return children(chosen,controls)
}
