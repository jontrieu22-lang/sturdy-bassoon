import type {State} from './game'
import {forecast} from './forecast'
import {resourceName,resources} from './economy'

const signed=(n:number)=>n>0?'+'+n:String(n)
export function Forecast({s,next,full=false}:{s:State,next?:State,full?:boolean}){
 if(!next||next===s)return null
 const {warnings,rate,after}=forecast(s,next)
 const changed=resources.filter(k=>rate[k]!==after[k])
 if(!full&&!warnings.length)return null
 return <span className="cost-preview" role="status">
   {full&&<span>Left · {next.realm.gold} gold · {next.stock.materials} materials · {next.stock.supplies} food</span>}
   {full&&changed.length>0&&<span>Per turn · {changed.map(k=>resourceName[k]+' '+signed(rate[k])+' → '+signed(after[k])).join(' · ')}</span>}
   {warnings.map(line=><strong key={line}>{line}</strong>)}
 </span>
}
