import {councilRoles,leaders,setCouncilOrder,type CouncilRole,type State} from './game'
export type Proposal=Partial<Record<CouncilRole,string>>
export function allowed(input:unknown){
 const proposal:Proposal={}
 if(input&&typeof input==='object'){
   for(const role of councilRoles){
     const priority=(input as Proposal)[role]
     if(typeof priority==='string'&&Object.hasOwn(leaders[role].priorities,priority))proposal[role]=priority
   }
 }
 return proposal
}
export function interpret(text:string):Proposal{
 const message=text.toLowerCase(),plan:Proposal={}
 if(/\b(no|not|don't|avoid|stop|never)\b/.test(message))return plan
 if(/tank|mechani[sz]|artillery/.test(message)){plan.steward='materials';plan.scholar='extraction'}
 if(/material|industr|metal/.test(message))plan.steward='materials'
 if(/food|supplies|farm/.test(message))plan.steward='supplies'
 if(/power|electric|generator/.test(message))plan.steward='power'
 if(/village|town|road|trade route/.test(message))plan.steward='towns'
 if(/research|extract|science/.test(message))plan.scholar='extraction'
 if(/conserve|save knowledge/.test(message))plan.scholar='conserve'
 const direction=message.match(/\b(east|west|north|south)\b/)
 if(direction)plan.marshal=direction[1]
 else if(/explore|scout|frontier/.test(message))plan.marshal='nearby'
 return plan
}
export function applyProposal(s:State,proposal:Proposal,mode:'advise'|'automate'){
 const valid=allowed(proposal)
 return councilRoles.reduce((n,role)=>valid[role]?setCouncilOrder(n,role,{priority:valid[role],mode}):n,s)
}
