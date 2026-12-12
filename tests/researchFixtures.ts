import type {State} from '../src/game'
import {technology,drawResearch,researchContext} from '../src/research'
export function learn(s:State,...ids:string[]){
 const add=(id:string)=>{if(s.research.completed.includes(id))return;technology(id)!.requires.forEach(add);s.research.completed.push(id)}
 ids.forEach(add);s.research=drawResearch(s.research,researchContext(s));return s
}
