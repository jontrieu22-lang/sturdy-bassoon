import {lossLabel} from './roster'
import {attackForecast} from './autoAttack'
import type {State} from './game'

export function AutoResolvePreview({state}:{state:State}){
 const forecast=attackForecast(state)
 if(!forecast)return null
 const {attack,defense,outcome}=forecast
 return <div className="auto-resolve-preview">
   <strong>Auto-resolve · {outcome==='Repelled'?'Attack repelled':outcome}</strong>
   <span>Attack {attack.toFixed(1)} (+15%) · Defense {defense.toFixed(1)}{state.battle?.fortified?' (+15%)':''}</span>
   <span>Expected · {lossLabel(forecast)}{outcome==='Repelled'?' · Survivors withdraw':''}</span>
 </div>
}
