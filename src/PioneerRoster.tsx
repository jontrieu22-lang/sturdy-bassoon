import {Compass} from 'lucide-react'
import {pioneerMoves,type State} from './game'
import {assigned,pioneerName,pioneers,scouting,setPioneerAuto} from './pioneers'

type Props={s:State,commit:(next:State)=>void}
export function PioneerSwitch({s,unit,commit}:Props&{unit:number}){
 const on=assigned(s,unit)
 return <button type="button" className="pioneer-switch" role="switch" aria-checked={on}
   aria-label={'Automate '+pioneerName(s,unit)} onClick={()=>commit(setPioneerAuto(s,unit,!on))}>
   {on?'Auto':'Manual'}
 </button>
}
export function PioneerRoster({s,commit,locate,council}:Props&{locate?:(unit:number)=>void,council?:()=>void}){
 const enabled=scouting(s)&&s.council.marshal.mode==='automate'
 return <section className="pioneer-roster" aria-label="Pioneer assignments">
   <h3><Compass size={19}/> Frontier scouting</h3>
   {enabled?<p>Each automatic journey costs 4 food from the Marshal’s budget. Move a Pioneer yourself to switch it to manual until you turn Auto back on.</p>:
     <p>{scouting(s)?'Turn on the Marshal to assign automatic scouting.':'Choose a scouting priority for the Marshal to automate Pioneers.'}</p>}
   {pioneers(s).map(({unit,p})=><div key={unit} className="pioneer-row">
     <div><b>{pioneerName(s,unit)}</b><small>{p.tile} · {p.moves}/{pioneerMoves(s)} moves</small></div>
     {locate&&<button type="button" aria-label={'Find '+pioneerName(s,unit)} onClick={()=>locate(unit)}>Find</button>}
     {enabled?<PioneerSwitch s={s} unit={unit} commit={commit}/>:<span>Manual</span>}
   </div>)}
   {council&&<button type="button" onClick={council}>Marshal settings</button>}
   <small>Train more Pioneers in the Army Assembler.</small>
 </section>
}
