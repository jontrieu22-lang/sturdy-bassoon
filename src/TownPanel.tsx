import {planAt} from './development'
import {InstallationNote} from './Empire'
import {CityProduction} from './CityProduction'
import {Assembler} from './Assembler'
import {Forecast} from './Forecast'
import {adjusted} from './tax'
import {roadPercent} from './resourceSites'
import {Resettlement} from './EconomicOperations'
import {specialtyBenefits,roadImpact,connected,specialties,specialReason,specialize} from './campaign'
import {useState} from 'react'
import type {State} from './game'
import {townNames} from './towns'
import {focuses,focusBonuses,localEconomy,manageTown,newTown,localPlans,townAt} from './townCity'
import {VillageDevelopment} from './VillageDevelopment'

export function TownPanel({s,id,commit,end}:{end:()=>void,s:State,id:string,commit:(n:State)=>void}){
 const [tab,setTab]=useState('City')
 const v=townAt(s,id),c=v.city??newTown(),linked=connected(s,id),d=localEconomy(s,linked?v:{...v,road:undefined})
 const bonus=focusBonuses(s)
 const growth=adjusted(d.growthFood,'growth',s.tax.index),gold=d.gold+(v.captured?20:0)
 return <>
 <div className="capital-summary">{v.captured?'Captured capital':townNames[v.level!]} · {c.population} residents · {v.captured?'Network hub':linked?'Connected by road':v.road?'Road disrupted':'No road'}</div>
 {v.road&&<p>{roadImpact(s,id)}</p>}
 <div className="council-tabs">{(v.captured?['City','Economy','Armies']:['City','Development','Economy','Armies']).map(name=><button key={name} className={tab===name?'active':''} onClick={()=>setTab(name)}>{name}</button>)}</div>
 <InstallationNote v={v}/>
 <div className="civic">
 {tab==='Armies'?<Assembler s={s} commit={commit} local={id}/>:tab==='City'?<>
 <CityProduction key={id} id={id} s={s} commit={commit} end={end}/>
 <div className="yieldrow"><span>Growth · {c.growth}/{d.threshold}<progress value={c.growth} max={d.threshold}/>{growth?Math.ceil((d.threshold-c.growth)/growth)+' turns to +60 residents':'More food needed'}</span>
 <span>Production<strong>{d.production} / turn</strong>{c.active<0?'Idle':planAt(c,localPlans,c.active)[0]}</span>
 <span>{v.captured?<>Capital revenue<strong>20 gold / turn</strong>Network hub</>:<>Influence<strong>{v.level} hex radius</strong>{linked?'+'+roadPercent(s)+'% food and materials':v.road?'Road blocked':'Build a road for +'+roadPercent(s)+'%'}</>}</span></div>
 <h3>Citizen priority</h3>
 <div className="council-tabs">{focuses.map((name,i)=><button key={name} className={c.focus===i?'active':''} aria-pressed={c.focus===i} onClick={()=>commit(manageTown(s,id,'focus',i))}>{name}</button>)}</div>
 <small>{[v.captured?"Balanced · +1 production":"Balanced · +1 production and +1 knowledge","Growth · +"+bonus.food+" food","Construction · +"+bonus.production+" production","Discovery · +"+bonus.knowledge+" knowledge"][c.focus]}</small>
 <p>+{d.food} food · +{d.materials} materials · +{gold} gold · +{d.knowledge} knowledge per turn</p>
 </>:tab==='Economy'?<>
 <h3>Local income per turn</h3>
 {Object.entries({Food:d.food,Materials:d.materials,Gold:gold,Knowledge:d.knowledge}).map(([name,value])=><div className="line" key={name}>{name}<b>+{value}</b></div>)}
 <p>After residents eat, {d.growthFood} food goes to growth and {d.exports} to Ironhaven. Every 60 residents add 1 construction point and provide one crew. Each unassigned crew adds another point.</p>
 <Resettlement key={id} s={s} commit={commit} destination={id}/>
 </>:<section className="relic"><h3>Specialization · {specialties[v.specialization??-1]??'Choose once'}</h3>
 {v.specialization!==undefined&&<p>{specialtyBenefits[v.specialization]} / turn</p>}
 {v.specialization===undefined&&specialties.map((name,k)=>{
 const reason=specialReason(s,id,k)
 return <button className="crop" key={name} disabled={!!reason} onClick={()=>commit(specialize(s,id,k))}>{name} · 120 materials<small>{specialtyBenefits[k]} / turn {reason}</small><Forecast s={s} next={specialize(s,id,k)}/></button>
 })}
 <VillageDevelopment s={s} id={id} commit={commit}/></section>}
 </div></>
}
