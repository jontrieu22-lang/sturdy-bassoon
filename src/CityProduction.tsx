import {BookOpen,Coins,Compass,Factory,Shield,Store,Wheat} from 'lucide-react'
import {Forecast} from './Forecast'
import {startBuilding,civicCost,availableBuildings,buildingPaths,built,civicPlans,type State} from './game'

const icons=[Wheat,Factory,BookOpen,Compass,Store,Coins,Shield]
type Props={s:State;turns:(i:number)=>number;start:(i:number)=>void}

export function CityProduction({s,turns,start}:Props){
 const {active,progress}=s.city
 const options=availableBuildings(s).filter(i=>i!==active)
 const finished=civicPlans.filter((_,i)=>built(s,i))
 function plan(i:number){
   const [name,cost,benefit]=civicPlans[i],Icon=icons[i]
   const path=buildingPaths.find(line=>line.includes(i))!
   const next=path.slice(path.indexOf(i)+1).find(k=>!built(s,k))
   const time=turns(i),materials=civicCost(s,i)
   return <button className="plan" key={i} disabled={i===active||materials>s.stock.materials} onClick={()=>start(i)}>
     <Icon size={23} aria-hidden="true"/>
     <span><b>{name}</b><br/>{benefit}
       {materials>0&&<small>{materials} materials upfront{materials>s.stock.materials?' · Need '+(materials-s.stock.materials)+' more':''}</small>}
       {materials>0&&<Forecast s={s} next={startBuilding(s,i)}/>}
       {next!==undefined&&<small>Unlocks {civicPlans[next][0]}</small>}
     </span>
     <span><b>{time} {time===1?'turn':'turns'}</b>
       {progress[i]>0||active===i?<><progress value={progress[i]} max={cost}/>{progress[i]}/{cost}</>:<small>{cost} production</small>}
     </span>
   </button>
 }
 return <section className="city-builds">
   {active>=0?<><h3>Under construction</h3>{plan(active)}
     {options.length>0&&<details><summary>Switch project · keep progress</summary>{options.map(plan)}</details>}
   </>:options.length>0&&<><h3>Choose one building</h3>{options.map(plan)}</>}
   {finished.length>0&&<details><summary>Completed buildings · {finished.length}</summary>
     {finished.map(([name,,benefit])=><p key={name}><b>{name}</b> · {benefit}</p>)}
   </details>}
 </section>
}
