import {unitLabel} from './roster'
import {useLayoutEffect,useMemo,useRef} from 'react'
import {attackForecast,type finishForecast} from './autoAttack'
import type {State} from './game'

export function AutoResolvePreview({state}:{state:State}){
 const forecast=useMemo(()=>attackForecast(state),[state])
 return forecast?<Prediction forecast={forecast}/>:null
}

type Forecast=NonNullable<ReturnType<typeof finishForecast>>

export function Prediction({forecast,started=false}:{forecast:Forecast,started?:boolean}){
 const {lost,damage,enemyLost,outcome}=forecast
 return <div className="auto-resolve-preview">
   <strong>Auto-resolve · {outcome==='Repelled'?'Stalemate':outcome}</strong>
   {started&&<span>Additional losses from here</span>}
   <span>{damage} HP taken · {unitLabel(lost)} lost · Enemy lost {enemyLost}</span>
   {!started&&<span>Based on this formation and terrain. Injuries carry over.</span>}
 </div>
}

export function FinishBattleDialog({forecast,cancel,finish}:{forecast:Forecast,cancel:()=>void,finish:()=>void}){
 const dialog=useRef<HTMLDialogElement>(null)
 useLayoutEffect(()=>{
   const el=dialog.current!
   el.showModal()
   return ()=>el.close()
 },[])
 return <dialog ref={dialog} className="combat-guide" aria-labelledby="finish-title" onCancel={cancel}>
   <h2 id="finish-title">Finish this battle?</h2>
   <p>The computer will take over from your current positions and remaining AP, call in reserves and skip to the battle report.</p>
   <Prediction forecast={forecast} started/>
   <p>Damage, losses and XP from your turns count toward the final result.</p>
   <div className="lesson-actions">
     <button onClick={cancel}>Keep playing</button>
     <button onClick={finish}>Finish battle</button>
   </div>
 </dialog>
}
