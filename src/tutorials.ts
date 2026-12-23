import {district,growthRate,income,storedFood,type State} from './game'
import {ledger} from './realm'
import {claimIncome} from './resourceSites'
import {researchRate,researchTarget,startDiscovery} from './research'
import {policies} from './tax'

export const lessons={economy:'Economy tutorial',research:'Research tutorial'} as const
export type Lesson=keyof typeof lessons

// Only a temporary world may be launched straight into a lesson from a link.
export function practiceLesson(params:URLSearchParams){
 const key=params.get('tutorial')
 return params.get('fresh')==='1'&&!params.has('battle')&&(key==='economy'||key==='research')?key:undefined
}

// Forecast a policy without adopting it or starting the five-turn cooldown.
export function budgetExample(s:State,index=s.tax.index){
 const example={...s,tax:{...s.tax,index}}
 const book=ledger(example),rate=income(example)
 const sum=(rows:Record<string,number>)=>Object.values(rows).reduce((a,b)=>a+b,0)
 return {
   name:policies[index].name,net:book.net,revenue:sum(book.income),cost:sum(book.costs),
   taxes:book.income['Population taxes'],wages:book.costs['Army wages'],
   knowledge:rate.data,materials:rate.materials,mines:claimIncome(example).materials,
   stored:storedFood(rate.supplies),growth:growthRate(example,rate.supplies),
   production:district(example).production
 }
}

// Use the actual start action so personal discounts, banked research,
// specialization and immediate completion match the live research screen.
export function studyExample(s:State,id?:string){
 const current=s.research.active
 const sample=current?s:id?startDiscovery(s,id):s
 const active=sample.research.active
 if(!active){
   if(!id||sample===s||!sample.research.completed.includes(id))return
   const total=researchTarget(s,id)
   return {id,total,progress:total,projected:total,cache:0,rate:0}
 }
 const {total,progress}=active,rate=researchRate(sample)
 const cache=Math.min(sample.campaign.cachePoints,Math.max(0,total-progress-rate))
 return {id:active.id,total,progress,rate,cache,projected:Math.min(total,progress+rate+cache)}
}
