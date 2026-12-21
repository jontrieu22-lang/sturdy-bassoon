import {hasTechnology} from './research'
import {useState} from 'react'
import {Castle,Layers,ArrowUpToLine,X,BookOpen,Coins,Compass,Factory,Shield,Store,Wheat} from 'lucide-react'
import {Forecast} from './Forecast'
import {CAPITAL,buildingMaterials,civicCost,unlockedBuildings,buildingPaths,district,income,type State} from './game'
import {goldRate} from './realm'
import {capacityAt} from './mobilization'
import {watchtower,watchtowers,towerMaterials,towerUpkeep,repairPerHP,buildingType,planAt,levelAt,ringStart,isCenter,floorOf,upperFloor,streetPlot,upperPlans,buildQueue,populationWork,residentsPerPoint,bonusText,districts,output,upgradeCosts,workOrder} from './development'
import {changeConstruction,repairTower,develop,settlement,production} from './construction'
import {Townscape} from './Townscape'

const icons=[Wheat,Factory,BookOpen,Compass,Store,Coins,Shield]
type Props={s:State;id?:string;full?:()=>void;commit:(n:State)=>void;end:()=>void}
function changes(s:State,n:State,id:string){
 const before=income(s),after=income(n)
 const deltas={food:after.supplies-before.supplies,materials:after.materials-before.materials,
   gold:goldRate(n)-goldRate(s),knowledge:after.data-before.data,
   production:production(n,id)-production(s,id),training:capacityAt(n,id).points-capacityAt(s,id).points}
 return Object.entries(deltas).filter(([,d])=>d).map(([k,d])=>(d>0?'+':'')+d+' '+k).join(' · ')
}
export function CityProduction({s,id=CAPITAL,commit,end,full:showAll}:Props){
 const {home,plans,plots,floors,capacity,cost:deckCost,ground,deck,raised,filled,required,layout,c,workers,population}=settlement(s,id)
 const [view,toggle]=useState(false)
 const [picked,select]=useState<number>()
 const active=c.active,queue=buildQueue(c)
 const selected=picked??plots[layout.indexOf(active)]??plots[layout.indexOf(-1)]
 const current=plots.includes(selected)?floorOf(selected):floors.length-1
 const upper=current>0,floor=floors[current],nextLevel=floors.length+1
 const nextCenter=upperFloor(ground,floors.length)[0]
 const firstPlot=(ids:number[])=>ids.find(p=>layout[plots.indexOf(p)]===-1)??ids[0]
 const plot=floor.includes(selected)?selected:firstPlot(floor)
 const full=floor.every(p=>layout[plots.indexOf(p)]>=0)
 const raising=queue.includes(deck)
 const extension=raising||filled<capacity?s:develop(s,id,deck,'build')
 const start=ringStart(deck)
 const icon=(j:number)=>{
   const k=buildingType(c,j,deck)
   return k===watchtower?Castle:k===deck?Layers:k>deck?[Wheat,Factory,BookOpen,Coins][k-deck-1]:icons[!home&&k===3?4:k]
 }
 const i=layout[plots.indexOf(plot)],occupied=i>=0,area=districts[streetPlot(plot)]
 const {staff}=output(c,plans,workers),assigned=staff.filter(j=>j===i).length
 const rate=production(s,id),normalRate=home?district(s).normalProduction:rate
 let ahead=0
 const projects=queue.map((index,position)=>{
   const {total,done,level}=workOrder(c,plans,index)
   ahead+=total-done
   return {index,position,total,done,level,eta:turns(ahead)}
 })
 function turns(work:number){
   const boosted=home?Math.min(s.campaign.machinery,Math.ceil(work/rate)):0
   const time=boosted+Math.ceil(Math.max(0,work-boosted*rate)/normalRate)
   return time+(time===1?' turn':' turns')
 }
 const act=active>=0?workOrder(c,plans,active):undefined
 const recipes=home?unlockedBuildings(s):ground.map((_,j)=>j)
 const options=isCenter(plot)?upperPlans.map((_,j)=>deck+1+j):recipes.map(j=>upper?start+j:j)
 if(!isCenter(plot))options.splice(2,0,watchtower)
 const count=(kind:number)=>layout.filter(key=>key>=0&&buildingType(c,key,deck)===kind).length
 function benefitFor(key:number,proposed=false){
   const kind=buildingType(c,key,deck)
   if(s.realm.captured[id]&&kind===1)return '+8 materials and +3 production'
   if(home&&kind===3&&proposed&&count(kind)>=2)return 'Survey range is capped. Staff or upgrade for knowledge and production.'
   return planAt(c,plans,key)[2]
 }
 const place=(p:number)=>{select(p);toggle(false)}
 const modal=(next:State)=>{select(plot);commit(next)}
 function plan(j:number){
   const [name,cost]=planAt(c,plans,j),Icon=icon(j),kind=buildingType(c,j,deck),placed=count(kind)
   const materials=j===watchtower?towerMaterials:!home?0:j>=start?buildingMaterials[j-start]:upper?0:civicCost(s,j,plot)
   const next=develop(s,id,j,'build',plot)
   const path=home?buildingPaths.find(line=>line.includes(kind)):undefined
   const unlock=path?.[path.indexOf(kind)+1]
   if(showAll)return <button key={j} className="starter-plan" disabled={s===next} onClick={()=>modal(next)}>
     <Icon size={24}/><span><b>{name}</b>{benefitFor(j,true)}</span>
     <strong>{turns(cost)}{materials?' · '+materials+' materials':''}</strong>
   </button>
   return <button key={j} disabled={s===next} onClick={()=>modal(next)}>
    <b><Icon size={18}/>{name}{placed>0&&<em>{placed} placed</em>}</b><span>{benefitFor(j,true)}</span>
    {j===watchtower&&<small>{cost} production · Damage persists until repaired{count(watchtower)>=4?' · Eight towers fit on the field. Extra towers fill vacant slots in future battles.':''}</small>}
    {unlock!==undefined&&!recipes.includes(unlock)&&<small>Unlocks {plans[unlock][0]}</small>}
    <strong>{queue.length?'Queue · ~':'Build · ~'}{turns(ahead+cost)} · {materials?materials+' materials':'No upfront cost'}</strong>
    {materials>s.stock.materials?<small>Need {materials-s.stock.materials} more materials</small>:materials>0&&<Forecast s={s} next={next}/>}
   </button>
 }
 function inspector(){
   const [name]=planAt(c,plans,i),benefit=benefitFor(i),{level,total,done,paid}=workOrder(c,plans,i)
   const upgrade=upgradeCosts[level-1]
   const automated=home&&name==='Workshop'&&hasTechnology(s,'automation')
   const tower=watchtowers(c).find(t=>t.key===i)
   const next=develop(s,id,i,level?'upgrade':'build',plot)
   const more=develop(s,id,i,'assign'),less=develop(s,id,i,'release')
   return <div className="town-inspector">
    <div><b>{name}{level?' · Level '+level:''}</b>
    {tower?<>
     <span>{tower.ready} / 2 towers ready · {towerUpkeep} gold per turn</span>
     <small>Fixed Musketeer fire · 5 tiles. {level<3?'Upgrade for +2 max HP per tower.':''}</small>
     {tower.hp.map((hp,slot)=>{
       const price=(tower.max-hp)*repairPerHP
       return <div className="tower-health" key={slot}>
         <span>Tower {slot+1} · {hp}/{tower.max} HP</span>
         {!!price&&!tower.next&&<button disabled={s.stock.materials<price} onClick={()=>modal(repairTower(s,id,i,slot))}>
           {hp?'Repair':'Rebuild'} tower {slot+1} · {price} materials
         </button>}
       </div>
     })}
     <small>{tower.next?'Legacy replacement in '+tower.next+' turns':'Damage carries over. Repairs cost '+repairPerHP+' materials per HP.'}</small>
    </>:<span>{benefit}</span>}
    {level>0&&!tower&&<small>Each crew or extra level adds {bonusText(name)} per turn.</small>}
    {level>0&&home&&name==='Workshop'&&hasTechnology(s,'steam')&&<small>Steam Power · +{2*(automated?level:assigned)} production</small>}
    {queue.includes(i)&&<small>{active===i?'Under construction':'Queued · '+(queue.indexOf(i)+1)+' of '+queue.length} · {done}/{total} work</small>}
    {!queue.includes(i)&&(!level||upgrade)&&<>
     <button disabled={next===s} onClick={()=>modal(next)}>{!level?'Queue construction':paid?'Resume upgrade':'Upgrade building to level '+(level+1)} · ~{turns(ahead+total-done)}</button>
     {!!level&&!paid&&<small>{upgrade.gold} gold · {upgrade.materials} materials{next===s?' · Insufficient funds':''}</small>}
     <Forecast s={s} next={next}/>
    </>}
    {level===3&&<small>Fully upgraded</small>}
    </div>
    {level>0&&automated&&<p>Autonomous factory · All shifts running without crews.</p>}
    {level>0&&!tower&&(!automated||assigned>0)&&<div><div className="crew-control">
     <button aria-label="Release crew" disabled={less===s} onClick={()=>modal(less)}>−</button>
     <b>{assigned} / {level} crews</b>
     <button aria-label="Assign crew" disabled={more===s} onClick={()=>modal(more)}>+</button>
    </div>
    {more!==s&&<small>Assign · {changes(s,more,id)}</small>}
    {less!==s&&<small>Release · {changes(s,less,id)}</small>}
    {more===s&&assigned<level&&<small>All crews assigned. Release one elsewhere or grow your population.</small>}
    </div>}
    {!level&&!queue.includes(i)&&<span>{done} / {total} production · Paused<progress value={done} max={total}/></span>}
   </div>
 }
 if(showAll)return <section className="starter-build">
   <p>Pick any open plot, then choose what to build. Your builders work automatically at the end of each turn.</p>
   <div>
     <Townscape {...{plans,c,local:false,workers,plots,layout,upper,raised,raising,selected:plot,view,choose:place}}/>
     <div className="starter-plans">
       <h3>{area.name}</h3>
       {[1,0].map(plan)}
       <button className="guide-more" onClick={showAll}>All buildings and city controls →</button>
     </div>
   </div>
 </section>
 return <>
 <div className="town-toolbar"><span>{s.realm.gold} gold · {s.stock.materials} materials</span>
 <button aria-pressed={view} onClick={()=>toggle(!view)}>{view?'Show plots':'View town'}</button></div>
 {projects.length>0&&<section className="construction-orders" aria-label="Construction queue">
   <div><b>Construction queue · {projects.length}</b><small>~{turns(ahead)} at current output · × refunds costs and clears progress</small></div>
   <ol>{projects.map(({index,position,total,done,level,eta})=>{
     const parcel=index===deck?nextCenter:plots[layout.indexOf(index)]
     const name=planAt(c,plans,index)[0]+(level?' '+['','I','II','III'][level+1]:'')
     const location=index===deck?'':(floorOf(parcel)?'L'+(floorOf(parcel)+1)+' · ':'')+districts[streetPlot(parcel)].name
     const label=location?name+' · '+location:name
     const Icon=icon(index)
     return <li key={index}>
       <button className="order-plot" onClick={()=>place(parcel)} aria-label={index===deck?'Show upper deck project':'Show '+label}>
         <b><Icon size={15}/> {position+1}. {name}</b>
         {location&&<small>{location}</small>}
         <progress value={done} max={total} aria-label={name+' construction'}/>
         <small>{done}/{total} · ~{eta}</small>
       </button>
       <div>{position>0&&<button aria-label={'Build '+label+' first'} title="Move to front" onClick={()=>commit(changeConstruction(s,id,index,'first'))}><ArrowUpToLine size={15}/></button>}
       <button aria-label={'Cancel '+label+' and refund'} title="Cancel and refund. Progress will be lost." onClick={()=>commit(changeConstruction(s,id,index,'cancel'))}><X size={16}/></button></div>
     </li>
   })}</ol>
 </section>}
 {raised&&<div className="floor-switch" role="group" aria-label="City level">
   <Layers size={17}/>
   {floors.map((ids,k)=><button key={k} aria-pressed={current===k} onClick={()=>select(firstPlot(ids))}>
     {k?'Level '+(k+1):'Street'} <small>{ids.filter(p=>{const j=layout[plots.indexOf(p)];return j>=0&&levelAt(c,plans,j)}).length}/{ids.length}</small>
   </button>)}
 </div>}
 {raising?<div className="deck-build"><Layers size={20}/> Level {nextLevel} · {c.progress[deck]} / {workOrder(c,plans,deck).total} work · 1 center + {deck} plots</div>:
 filled>=capacity-1&&<div className="deck-build">
   <Layers size={20}/><div><b>Level {nextLevel} · 1 center + {deck} plots</b>
   <small>{deckCost.gold} gold · {deckCost.materials} materials · {deckCost.production} work</small>
   {filled<capacity&&<small>Complete the last building on {raised?'level '+floors.length:'the street'} to expand.</small>}
   {population<required&&<small>Requires {required} residents.</small>}
   {filled===capacity&&population>=required&&extension===s&&<small>Save more gold or materials to expand.</small>}</div>
   <button disabled={extension===s} onClick={()=>{select(nextCenter);commit(extension)}}>{queue.length?'Queue':'Build'} city level {nextLevel} · ~{turns(ahead+deckCost.production)}</button>
 </div>}
 <section className={'town-builder'+(view?' town-wide':'')}>
 <div className="town-top">
   <span><b>{rate} production / turn</b><small>{population} residents · +{populationWork(population)} production</small></span>
   <span>{workers-staff.length} crews {home?'on land':'building'} · {staff.length} assigned<small>Next +1 at {(populationWork(population)+1)*residentsPerPoint} residents</small></span>
 </div>
 <Townscape {...{plans,c,local:!home,workers,plots,layout,upper,raised,raising,selected:plot,view,choose:place}}/>
 <div className="town-status">
 {act?<button onClick={()=>place(active===deck?nextCenter:plots[layout.indexOf(active)])}><b>{planAt(c,plans,active)[0]}{act.level?' upgrade':''} · {turns(act.total-act.done)}</b><progress value={act.done} max={act.total}/></button>:
 <b>{view?layout.filter(j=>j>=0&&levelAt(c,plans,j)).length+' / '+plots.length+' buildings':!full?isCenter(plot)&&!occupied?'Choose one central industry':'Choose a plot, then a building':'Select a building to upgrade or staff'}</b>}
 <button onClick={()=>{select(raising?nextCenter:plot);end()}}>End turn · {s.turn}</button>
 </div>
 {!view&&<>
 <div className="plot-title"><b>{area.name}</b><span>{buildingType(c,i,deck)===watchtower?'Local defense · No crew required':<>+{area.amount} {area.bonus} when staffed</>}</span></div>
 {!occupied&&<small>{isCenter(plot)?'Choose one permanent industry for the center.':'You can build the same type on multiple plots.'}</small>}
 {occupied?inspector():options.length?<div className="plot-options">{options.map(plan)}</div>:
 <p>Finish a building to unlock the next plans. Select a construction site to resume work.</p>}
 {act&&<small>Choose an open plot or an upgrade to add to the queue. Spare production goes to the next project.</small>}
 </>}
 </section>
 {s.turn>1&&<details className="town-report"><summary>Latest turn · Ironhaven {s.campaign.fort}%</summary>{s.log[0]}</details>}
 </>
}
