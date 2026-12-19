import type {ReactNode} from 'react'
import {Flag,Pickaxe,Route} from 'lucide-react'
import {roadBonus} from './campaign'
import {Forecast} from './Forecast'
import {CAPITAL,blocked,checkpointBuilder,distance,facilities,facility,groundRoutes,influence,jobTitle,quote,restart,restartReason,rivalLand,startJob,tileById,type State,type Tile} from './game'
import {workingSite} from './mobilization'
import {armyRoutes} from './movement'
import {pioneerName,pioneers} from './pioneers'
import {hasTechnology} from './research'
import {goldLead,claimPrice,claimReason,claimSite,developPlot,developmentPrice,extractionRate,improvements,openPlot,resourceLabels,facilityRate,roadPercent,roadIncrease,siteDefenders,siteKinds,siteProduction,siteRate,siteTypes,type SiteKind} from './resourceSites'
import {buildSiteRoad,siteRoadQuote} from './towns'

type Props={s:State,t:Tile,commit:(s:State)=>void,send:(unit:number)=>void,blueprint:ReactNode}

function Claim({s,t,commit,send}:Props){
 const id=t.id,kind=s.resourceSites[id],rival=s.realm.frontier[id]
 const reason=claimReason(s,id)
 const routes=[]
 if(!rivalLand(s,t)&&!influence(s,t)&&!checkpointBuilder(s,id)&&!siteDefenders(s,id)){
   const scout=pioneers(s).flatMap(({unit})=>{
     const cost=groundRoutes(s,unit).get(id)?.length
     return cost?[{unit,cost,name:pioneerName(s,unit)}]:[]
   }).sort((a,b)=>a.cost-b.cost)[0]
   const company=s.realm.armies.flatMap(a=>{
     const cost=a.count>0&&a.roster?.includes('sapper')&&armyRoutes(s,a.id).get(id)?.cost
     return cost?[{unit:a.id,cost,name:'Company '+a.id+' · Sappers'}]:[]
   }).sort((a,b)=>a.cost-b.cost)[0]
   if(scout)routes.push(scout)
   if(company)routes.push(company)
 }
 return <section className="relic resource-site">
   <b>+{siteRate(s,id,siteTypes[kind].base)} {resourceLabels[kind]}/turn</b>
   <p>{rival?'Seizing this site ends your company’s march.':'Production starts immediately. Your unit can leave.'}</p>
   {reason&&routes.length?routes.map(({unit,name,cost})=>
     <button className="crop" key={unit} onClick={()=>send(unit)}>Send {name} · {cost} {cost===1?'move':'moves'}</button>):<>
     <button className="site-action" disabled={!!reason} onClick={()=>commit(claimSite(s,id))}><Flag size={16}/> {rival?'Seize':'Claim'} {siteTypes[kind].name.toLowerCase()} · {claimPrice} gold</button>
     {reason?<small>{reason}</small>:<Forecast s={s} next={claimSite(s,id)}/>}
   </>}
 </section>
}

type BrowserProps={s:State,kind:SiteKind,select:(k:SiteKind)=>void,center:(id:string)=>void}
export function ResourceBrowser({s,kind,select,center}:BrowserProps){
 const home=tileById(CAPITAL,s)!
 const known=s.explored.map(id=>tileById(id,s)!).sort((a,b)=>distance(home,a)-distance(home,b))
 const sites=known.filter(t=>s.resourceSites[t.id]===kind)
 const local=known.filter(t=>!s.resourceSites[t.id]&&influence(s,t)&&!s.realm.villages[t.id]&&!s.campaign.camps[t.id]&&
   (t.resource===kind||kind==='data'&&facility(t)==='Laboratory'))
 const plots=hasTechnology(s,'roads')?known.filter(t=>openPlot(s,t)):[]
 return <section className="resource-browser">
   <h3>Resource sites</h3>
   <div className="council-tabs">{siteKinds.map(k=><button key={k} aria-pressed={kind===k} className={kind===k?'active':''} onClick={()=>select(k)}>{resourceLabels[k]}</button>)}</div>
   <p>Send a Pioneer or a company with Sappers to claim a neutral site for {claimPrice} gold. A working road adds {roadPercent(s)}% to output, rounded to at least 1.</p>
   <div className="front-grid">{sites.map(({id})=>{
     const owned=s.claims.includes(id),rival=s.realm.frontier[id]
     const occupied=owned&&!workingSite(s,id)
     return <button key={id} onClick={()=>center(id)}>
       <b>{siteTypes[kind].name} · {id}</b><br/>
       {owned?occupied?'Occupied':'Yours':rival?'Rival':'Neutral'} · +{occupied?0:siteRate(s,id,siteTypes[kind].base)} {resourceLabels[kind]}/turn
     </button>
   })}</div>
   {!sites.length&&<p>{kind==='gold'&&goldLead(s)||'Explore beyond your borders to locate more sites.'}</p>}
   {!!local.length&&<details><summary>Local deposits · {local.length}</summary>
     {local.map(t=><button key={t.id} onClick={()=>center(t.id)}>{facility(t)??improvements[t.resource!]} · {t.id} · {s.extractors.includes(t.id)||s.city.online.includes(t.id)?'Active':'Inspect'}</button>)}
   </details>}
   {hasTechnology(s,'roads')?<details><summary>Build {siteTypes[kind].name.toLowerCase()} · {plots.length} open plots</summary>
     <p>Choose an empty tile next to a city or township. Construction costs {developmentPrice} materials.</p>
     {plots.map(t=><button key={t.id} onClick={()=>center(t.id)}>View plot · {t.id}</button>)}
   </details>:<small>Road Networks unlocks construction on empty tiles beside cities and townships.</small>}
 </section>
}

export function ResourcePanel(props:Props&{preferred:SiteKind}){
 const {s,t,commit,blueprint}=props
 const {id,resource}=t,kind=facility(t)
 const poi=s.resourceSites[id]
 if(s.realm.villages[id]||s.campaign.camps[id])return null
 if(poi&&!s.claims.includes(id))return <Claim {...props}/>
 if(openPlot(s,t)&&hasTechnology(s,'roads'))return <section className="relic resource-site">
   <b>Open plot · {developmentPrice} materials</b>
   <p>Choose one permanent use for this tile.</p>
   {[props.preferred,...siteKinds.filter(k=>k!==props.preferred)].map(k=><button key={k} className="crop" disabled={s.stock.materials<developmentPrice} onClick={()=>commit(developPlot(s,id,k))}>
     Build {siteTypes[k].name.toLowerCase()} · +{siteRate(s,id,siteTypes[k].base)} {resourceLabels[k]}/turn
   </button>)}
 </section>
 if(!poi&&!resource&&!kind)return null
 if(!influence(s,t)&&(!kind||rivalLand(s,t)))return null
 const active=siteProduction(s,id),working=workingSite(s,id)
 const linked=!!roadBonus(s,id),road=active.length?siteRoadQuote(s,id):undefined
 const bonus=active.map(line=>'+'+roadIncrease(s,line.base)+' '+resourceLabels[line.resource]).join(', ')
 const job=s.jobs.find(j=>j.tile===id)
 const build=!poi&&resource&&influence(s,t)&&!s.extractors.includes(id)&&!job&&(!kind||s.city.online.includes(id)||resource==='materials')
 const reason=build&&blocked(s,'extractor',id)
 const {cost,turns}=quote(s,'extractor')
 const offline=kind&&!s.city.online.includes(id)
 const repair=offline&&restartReason(s,id)
 return <section className="relic resource-site">
   {active.map(line=><b key={line.name}>{line.name} · {working?'+'+siteRate(s,id,line.base)+' '+resourceLabels[line.resource]+'/turn':'Production suspended'}</b>)}
   {kind==='Laboratory'&&!offline&&!hasTechnology(s,'mathematics')&&blueprint}
   {kind==='Foundry'&&!offline&&working&&<p>Faster cavalry and artillery training.</p>}

   {build&&resource&&<>
     <button className="crop" disabled={!!reason} onClick={()=>commit(startJob(s,'extractor',id))}>
       <Pickaxe size={15}/> <b>{jobTitle(s,'extractor',id)} · {cost.materials} materials</b>
       <small>+{siteRate(s,id,extractionRate(s))} {resourceLabels[resource]}/turn · {turns} turn</small>
     </button>
     {reason?<small>{reason}</small>:<Forecast s={s} next={startJob(s,'extractor',id)}/>}
   </>}
   {job?.kind==='extractor'&&resource&&<b>{improvements[resource]} under construction · {job.remaining} turn left</b>}
   {offline&&kind&&<>
     <p>Dormant {kind.toLowerCase()} · +{siteRate(s,id,facilityRate(s,kind))} {kind==='Laboratory'?'knowledge per turn':'city production and faster cavalry and artillery training'}</p>
     {kind==='Laboratory'&&blueprint}
     <button className="crop" disabled={!!repair} onClick={()=>commit(restart(s,id))}>{influence(s,t)?'Restart':'Claim & restart'} · {facilities[kind].cost} gold · {facilities[kind].materials} materials</button>
     {repair?<small>{repair}</small>:<Forecast s={s} next={restart(s,id)} full/>}
   </>}
   {!!active.length&&working&&(linked?<p>Road connected · Includes {bonus}/turn.</p>
     :s.siteRoads[id]?<p>Road blocked · Base output continues.</p>
     :road?<><button className="crop" disabled={s.stock.materials<road.materials} onClick={()=>commit(buildSiteRoad(s,id))}>
        <Route size={15}/> <b>Build road · {road.materials} materials</b>
        <small>To {road.destination} · {bonus}/turn</small>
      </button><Forecast s={s} next={buildSiteRoad(s,id)}/></>
     :<p>Scout a clear land route to a connected town for {bonus}/turn.</p>)}
 </section>
}
