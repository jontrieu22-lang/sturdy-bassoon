import {unitLabel} from './roster'
import {useMemo} from 'react'
import {attackForecast} from './autoAttack'
import type {State} from './game'

export function AutoResolvePreview({state}:{state:State}){
 const forecast=useMemo(()=>attackForecast(state),[state])
 if(!forecast)return null
 const {lost,damage,enemyLost,outcome}=forecast
 return <div className="auto-resolve-preview">
   <strong>Auto-resolve · {outcome==='Repelled'?'Stalemate':outcome}</strong>
   <span>{damage} HP taken · {unitLabel(lost)} lost · Enemy lost {enemyLost}</span>
   <span>Based on this formation and terrain. Injuries carry over.</span>
 </div>
}
