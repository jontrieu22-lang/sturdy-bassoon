import {useState} from 'react'
import {BookOpen,Coins,Compass,Factory,Shield,Store,Wheat} from 'lucide-react'
import {Forecast} from './Forecast'
import {CAPITAL,civicCost,availableBuildings,buildingPaths,civicPlans,district,income,type State} from './game'
import {connected} from './campaign'
import {localEconomy} from './townCity'
import {goldRate} from './realm'
import {capacityAt} from './mobilization'
import {bonusText,districts,output,upgradeCosts,workOrder} from './development'
import {develop,settlement} from './construction'
import {Townscape} from './Townscape'

const icons=[Wheat,Factory,BookOpen,Compass,Store,Coins,Shield]
type Props={s:State;id?:string;commit:(n:State)=>void;end:()=>void}
function production(s:State,id:string){
 if(id===CAPITAL)return district(s).production
 const v=s.realm.villages[id]
 return localEconomy(connected(s,id)?v:{...v,road:undefined},s.tax.index).production
}
function changes(s:State,n:State,id:string){
 const before=income(s),after=income(n)
 const deltas={food:after.supplies-before.supplies,materials:after.materials-before.materials,
   gold:goldRate(n)-goldRate(s),knowledge:after.data-before.data,
   production:production(n,id)-production(s,id),training:capacityAt(n,id).points-capacityAt(s,id).points}
 return Object.entries(deltas).filter(([,d])=>d).map(([k,d])=>(d>0?'+':'')+d+' '+k).join(' · ')
}
export function CityProduction({s,id=CAPITAL,commit,end}:Props){
 const {home,plans,plots,layout,c,workers}=settlement(s,id)
 const [view,toggle]=useState(false)
 const [picked,select]=useState<number>()
 const active=c.active
 const plot=picked??plots[layout.indexOf(active)]??plots[layout.indexOf(-1)]??plots[0]
 const i=layout[plots.indexOf(plot)],occupied=i>=0,area=districts[plot]
 const {staff}=output(c,plans,workers),assigned=staff.filter(j=>j===i).length
 const rate=production(s,id)
 function turns(work:number){
   const boosted=home?Math.min(s.campaign.machinery,Math.ceil(work/rate)):0
   const time=boosted+Math.ceil(Math.max(0,work-boosted*rate)/(home?district(s).normalProduction:rate))
   return time+(time===1?' turn':' turns')
 }
 const act=active>=0?workOrder(c,plans,active):undefined
 const options=(home?availableBuildings(s):plans.map((_,j)=>j)).filter(j=>!layout.includes(j))
 const place=(p:number)=>{select(p);toggle(false)}
 const modal=(next:State)=>{select(plot);commit(next)}
 function plan(j:number){
   const [name,cost,benefit]=plans[j],Icon=icons[!home&&j===3?4:j]
   const materials=home?civicCost(s,j):0
   const next=develop(s,id,j,'build',plot)
   const path=home?buildingPaths.find(line=>line.includes(j)):undefined
   const unlock=path?.[path.indexOf(j)+1]
   return <button key={j} disabled={s===next} onClick={()=>modal(next)}>
    <b><Icon size={18}/>{name}</b><span>{benefit}</span>
    {unlock!==undefined&&<small>Unlocks {plans[unlock][0]}</small>}
    <strong>{turns(cost)} · {materials?materials+' materials':'No upfront cost'}</strong>
    {materials>s.stock.materials?<small>Need {materials-s.stock.materials} more materials</small>:materials>0&&<Forecast s={s} next={next}/>}
   </button>
 }
 function inspector(){
   const [name,,benefit]=plans[i],{level,total,done,paid}=workOrder(c,plans,i)
   const upgrade=upgradeCosts[level-1]
   const next=develop(s,id,i,level?'upgrade':'build',plot)
   const more=develop(s,id,i,'assign'),less=develop(s,id,i,'release')
   return <div className="town-inspector">
    <div><b>{name}{level?' · Level '+level:''}</b>
    <span>{benefit}</span>
    {level>0&&<small>Each crew or extra level adds {bonusText(name)} per turn.</small>}
    {active!==i&&(!level||upgrade)&&<>
     <button disabled={next===s} onClick={()=>modal(next)}>{!level?'Resume construction':paid?'Resume upgrade':'Upgrade to level '+(level+1)} · {turns(total-done)}</button>
     {!!level&&!paid&&<small>{upgrade.gold} gold · {upgrade.materials} materials{next===s?' · Insufficient funds':''}</small>}
     <Forecast s={s} next={next}/>
    </>}
    {level===3&&<small>Fully upgraded</small>}
    </div>
    {level>0&&<div><div className="crew-control">
     <button aria-label="Release crew" disabled={less===s} onClick={()=>modal(less)}>−</button>
     <b>{assigned} / {level} crews</b>
     <button aria-label="Assign crew" disabled={more===s} onClick={()=>modal(more)}>+</button>
    </div>
    {more!==s&&<small>Assign · {changes(s,more,id)}</small>}
    {less!==s&&<small>Release · {changes(s,less,id)}</small>}
    {more===s&&assigned<level&&<small>All crews assigned. Release one elsewhere or grow your population.</small>}
    </div>}
    {!level&&<span>{done} / {total} production · {i===active?'Building':'Paused'}<progress value={done} max={total}/></span>}
   </div>
 }
 return <>
 <div className="town-toolbar"><span>{s.realm.gold} gold · {s.stock.materials} materials</span>
 <button aria-pressed={view} onClick={()=>toggle(!view)}>{view?'Show plots':'View town'}</button></div>
 <section className={'town-builder'+(view?' town-wide':'')}>
 <div className="town-top"><span>{rate} production / turn</span><span>{workers-staff.length} crews {home?'on land':'building'} · {staff.length} assigned</span></div>
 <Townscape {...{plans,c,local:!home,workers,plots,layout,selected:plot,view,choose:place}}/>
 <div className="town-status">
 {act?<button onClick={()=>place(plots[layout.indexOf(active)])}><b>{plans[active][0]}{act.level?' upgrade':''} · {turns(act.total-act.done)}</b><progress value={act.done} max={act.total}/></button>:
 <b>{view?plans.filter(([,cost],j)=>c.progress[j]>=cost).length+' / '+plots.length+' buildings':layout.includes(-1)?'Choose a plot, then a building':'Select a building to upgrade or staff it'}</b>}
 <button onClick={()=>{select(plot);end()}}>End turn · {s.turn}</button>
 </div>
 {!view&&<>
 <div className="plot-title"><b>{area.name}</b><span>+{area.amount} {area.bonus} when staffed</span></div>
 {occupied?inspector():options.length?<div className="plot-options">{options.map(plan)}</div>:
 <p>Finish a building to unlock the next plans. Select a construction site to resume work.</p>}
 {act&&active!==i&&<small>Starting another project here pauses {plans[active][0]} and keeps its progress.</small>}
 </>}
 </section>
 {s.turn>1&&<details className="town-report"><summary>Latest turn · Ironhaven {s.campaign.fort}%</summary>{s.log[0]}</details>}
 </>
}
