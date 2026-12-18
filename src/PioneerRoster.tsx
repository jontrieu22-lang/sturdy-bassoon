import {Compass} from 'lucide-react'
import {bounds} from './worldSize'
import {CAPITAL,pioneerMoves,setCouncilOrder,type State} from './game'
import {assigned,pioneer,pioneerName,pioneers,scouting,setPioneerAuto,type StewardAssignment} from './pioneers'
import {claimPrice,siteTypes} from './resourceSites'
import {areas,setPioneerOrder} from './stewardPioneers'

type Props={s:State,commit:(next:State)=>void}
export function PioneerSwitch({s,unit,commit}:Props&{unit:number}){
 const on=assigned(s,unit)
 return <button type="button" className="pioneer-switch" role="switch" aria-checked={on}
   aria-label={'Automate '+pioneerName(s,unit)} onClick={()=>commit(setPioneerAuto(s,unit,!on))}>
   {on?'Auto':'Manual'}
 </button>
}
function SearchArea({s,unit,name,order,selected,commit}:Props&{unit:number,name:string,order:StewardAssignment,selected?:string}){
 const centers=new Map<string,string>([[CAPITAL,'Ironhaven']])
 for(const [id,v] of Object.entries(s.realm.villages))if(v.status==='Claimed')centers.set(id,v.name)
 for(const id of s.realm.cities)centers.set(id,'City · '+id)
 for(const id of s.outposts)centers.set(id,'Checkpoint · '+id)
 const add=(id:string,label:string)=>{if(!centers.has(id))centers.set(id,label+' · '+id)}
 if(selected&&s.explored.includes(selected))add(selected,'Selected')
 const tile=pioneer(s,unit)!.tile
 add(tile,'Here')
 add(order.center,'Pinned')
 const update=(patch:Partial<StewardAssignment>)=>commit(setPioneerOrder(s,unit,{...order,...patch}))
 return <div className="pioneer-area">
   <label>Search from
     <select aria-label={name+' search center'} value={order.center} onChange={e=>update({center:e.target.value})}>
       {[...centers].map(([id,title])=><option key={id} value={id}>{title}</option>)}
     </select>
   </label>
   <label>Radius
     <select aria-label={name+' radius'} value={order.radius} onChange={e=>update({radius:Number(e.target.value)})}>
       {Array.from({length:bounds(s).size},(_,i)=><option key={i} value={i+1}>{i+1} {i?'hexes':'hex'}</option>)}
     </select>
   </label>
   {order.task==='claim'&&<>
     <label>Area
       <select aria-label={name+' area'} value={order.area} onChange={e=>update({area:e.target.value as StewardAssignment['area']})}>
         {Object.entries(areas).map(([key,label])=><option key={key} value={key}>{label}</option>)}
       </select>
     </label>
     <label>Resource
       <select aria-label={name+' resource'} value={order.kind} onChange={e=>update({kind:e.target.value as StewardAssignment['kind']})}>
         <option value="any">Any site</option>
         {Object.entries(siteTypes).map(([key,site])=><option key={key} value={key}>{site.name}</option>)}
       </select>
     </label>
   </>}
 </div>
}

export function PioneerRoster({s,commit,locate,council,selected}:Props&{locate?:(unit:number)=>void,council?:()=>void,selected?:string}){
 const roster=pioneers(s),c=s.council.steward
 const active=roster.filter(({unit,p})=>p.steward&&assigned(s,unit))
 return <section className="pioneer-roster" aria-label="Pioneer assignments">
   <h3><Compass size={19}/> Pioneer orders</h3>
   <p>Each trip costs 4 food. Move a Pioneer yourself to switch it to Manual.</p>
   {roster.map(({unit,p})=>{
     const name=pioneerName(s,unit)
     const current=assigned(s,unit)?p.steward?.task??'marshal':'manual'
     function change(value:string){
       if(value==='claim'||value==='explore'){
         commit(setPioneerOrder(s,unit,{center:p.tile,radius:value==='claim'?6:bounds(s).size,kind:'any',area:'any',...p.steward,task:value}))
       }else if(value==='marshal'||value==='manual')commit(setPioneerOrder(s,unit,value))
     }
     return <div key={unit} className="pioneer-assignment">
       <div className="pioneer-row">
         <div><b>{name}</b><small>{p.tile} · {p.moves}/{pioneerMoves(s)} moves</small></div>
         {locate&&<button type="button" aria-label={'Find '+name} onClick={()=>locate(unit)}>Find</button>}
         <select className="army-duty" aria-label={'Orders for '+name} value={current} onChange={e=>change(e.target.value)}>
           <option value="manual">Manual</option>
           <option value="explore">Steward · Explore</option>
           <option value="claim">Steward · Claim</option>
           <option value="marshal">Marshal · Scout</option>
         </select>
       </div>
       {current==='marshal'&&(!scouting(s)||s.council.marshal.mode==='off')&&<small>Paused · Enable Marshal scouting in Council.</small>}
       {current!=='manual'&&p.steward&&<SearchArea {...{s,unit,name,selected,commit}} order={p.steward}/>}
     </div>
   })}
   {active.some(({p})=>p.steward?.task==='claim')&&<small>Each Pioneer can claim one matching neutral site per turn for {claimPrice} gold. If none are known, they explore within the radius.</small>}
   {!!active.length&&(c.mode==='off'?<button className="quiet-button" onClick={()=>commit(setCouncilOrder(s,'steward',{mode:'automate',priority:'pioneers',skip:false}))}>
     Enable Steward · Pioneers only
   </button>:<small>Steward · {c.skip?'Paused this turn':c.mode==='advise'?'Approve orders in Council':c.priority==='pioneers'?'Pioneers only at turn end':'Pioneers act after development at turn end'}</small>)}
   {council&&<button type="button" onClick={council}>Council settings</button>}
   <small>Train more Pioneers in the Army Assembler.</small>
 </section>
}
