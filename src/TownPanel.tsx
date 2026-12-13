import {Assembler} from './Assembler'
import {Forecast} from './Forecast'
import {adjusted} from './tax'
import {hasTechnology} from './research'
import {specialtyBenefits,roadImpact,connected,specialties,specialReason,specialize} from './campaign'
import {useState} from 'react'
import type {State} from './game'
import {townNames} from './towns'
import {focuses,localEconomy,manageTown,newTown,townBuildings} from './townCity'
import {VillageTraining} from './VillageTraining'

export function TownPanel({s,id,commit}:{s:State,id:string,commit:(n:State)=>void}){
 const [tab,setTab]=useState('City')
 const v=s.realm.villages[id],c=v.city??newTown(),linked=connected(s,id),d=localEconomy(linked?v:{...v,road:undefined},s.tax.index)
 const growth=adjusted(d.growthFood,'growth',s.tax.index)
 return <>
 <div className="panorama"><div className="sun"/><div className="skyline">{Array.from({length:4+(v.level??1)+c.progress.filter((p,i)=>p===townBuildings[i][1]).length},(_,i)=><i key={i} style={{height:24+i*29%64+'%'}}/>)}</div>
 <strong>{townNames[v.level!]} · {c.population} residents · {linked?'Connected by road':v.road?'Road disrupted':'No road'}</strong></div>
 {v.road&&<p>{roadImpact(s,id)}</p>}
 <div className="council-tabs">{['City','Development & recruits','Economy',...(v.level===2?['Armies']:[])].map(name=><button key={name} className={tab===name?'active':''} onClick={()=>setTab(name)}>{name}</button>)}</div>
 <div className="civic">
 {tab==='Armies'?<Assembler s={s} commit={commit} local={id}/>:tab==='City'?<>
 <div className="yieldrow"><span>Growth · {c.growth}/{d.threshold}<progress value={c.growth} max={d.threshold}/>{growth?Math.ceil((d.threshold-c.growth)/growth)+' turns to +60 residents':'More food needed'}</span>
 <span>Production<strong>{d.production} / turn</strong>{c.active<0?'Idle':townBuildings[c.active][0]}</span>
 <span>Influence<strong>{v.level} hex radius</strong>{linked?'+25% food and materials':'Build a road for +25%'}</span></div>
 <h3>Citizen priority</h3>
 {v.road&&<p>{roadImpact(s,id)}</p>}
 <div className="council-tabs">{focuses.map((name,i)=><button key={name} disabled={i>0&&!hasTechnology(s,'civil-service')} title="Specialized focuses require Civil Service" className={c.focus===i?'active':''} aria-pressed={c.focus===i} onClick={()=>commit(manageTown(s,id,'focus',i))}>{name}</button>)}</div>
 <small>{["Balanced · +1 production and +1 knowledge","Growth · +8 food","Construction · +3 production","Discovery · +4 knowledge"][c.focus]}</small>
 <p>+{d.food} food · +{d.materials} materials · +{d.gold} gold · +{d.knowledge} knowledge per turn</p>
 <h3>{c.active<0?'Choose local production':'Local production'}</h3>
 <p>This town builds independently. Switching projects keeps progress.</p>
 {townBuildings.map(([name,cost,benefit],i)=><button key={name} className="plan" disabled={c.progress[i]>=cost||c.active===i} onClick={()=>commit(manageTown(s,id,'active',i))}>
 <span><b>{name}</b> · {c.progress[i]}/{cost}<br/>{benefit}</span>
 <b>{c.progress[i]>=cost?'Built':(c.active===i?'Building · ':'')+Math.ceil((cost-c.progress[i])/d.production)+' turns'}</b></button>)}
 </>:tab==='Economy'?<>
 <h3>Local income per turn</h3>
 {Object.entries({Food:d.food,Materials:d.materials,Gold:d.gold,Knowledge:d.knowledge}).map(([name,value])=><div className="line" key={name}>{name}<b>+{value}</b></div>)}
 <p>After residents eat, {d.growthFood} food goes to growth and {d.exports} to Ironhaven. Every 60 residents add 1 production per turn here.</p>
 </>:<section className="relic"><h3>Specialization · {specialties[v.specialization??-1]??'Choose once'}</h3>
 {v.specialization!==undefined&&<p>{specialtyBenefits[v.specialization]} / turn</p>}
 {v.specialization===undefined&&specialties.map((name,k)=>{
 const reason=specialReason(s,id,k)
 return <button className="crop" key={name} disabled={!!reason} onClick={()=>commit(specialize(s,id,k))}>{name} · 120 materials<small>{specialtyBenefits[k]} / turn {reason}</small><Forecast s={s} next={specialize(s,id,k)}/></button>
 })}
 <VillageTraining s={s} id={id} commit={commit}/></section>}
 </div></>
}
