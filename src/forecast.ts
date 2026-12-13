import {balance,plans,resources,target,type Price} from './economy'
import {income,storedFood,type State} from './game'
import {goldRate} from './realm'

export function netIncome(s:State):Price {
 const {materials,supplies}=income(s)
 return {materials,supplies:storedFood(supplies),gold:goldRate(s)}
}
export function turnsToSave(s:State,goal:Price,rate=netIncome(s)){
 const funds=balance(s)
 let turns=0
 for(const k of resources){
   const short=goal[k]-funds[k]
   if(short<=0)continue
   if(rate[k]<=0)return Infinity
   turns=Math.max(turns,Math.ceil(short/rate[k]))
 }
 // A different resource can run out while saving.
 return resources.some(k=>goal[k]>0&&funds[k]+turns*rate[k]<goal[k])?Infinity:turns
}
export function forecast(s:State,next:State){
 const rate=netIncome(s),after=netIncome(next),warnings:string[]=[]
 const goal=target(s)
 const township=Object.values(s.realm.villages).some(v=>v.status==='Claimed'&&!v.level)
 const plan=goal??(township?plans.township:undefined)
 if(plan&&(!goal||s.saving===next.saving)){
   const before=turnsToSave(s,plan,rate),later=turnsToSave(next,plan,after)
   const buyingTown=plan===plans.township&&Object.entries(s.realm.villages).some(([id,v])=>!v.level&&next.realm.villages[id]?.level)
   if(!buyingTown&&later>before){
     const when=(turns:number)=>turns===0?'now':!isFinite(turns)?'out of reach at current income':
       turns+' turn'+(turns===1?'':'s')
     warnings.push('Time to afford '+plan.name+' (est.) · '+when(before)+' → '+when(later))
   }
 }
 const truce=target({...s,saving:'truce'})
 if(truce&&s.realm.gold>=truce.gold&&next.realm.gold<truce.gold&&
    !s.campaign.rivals.some((r,i)=>!r.pact&&next.campaign.rivals[i].pact)&&goal?.name!==plans.truce.name)
   warnings.push('Below '+truce.gold+' gold for a truce')
 const crews=Math.floor(s.civilians/90)-Math.floor(next.civilians/90)
 if(crews>0)warnings.push('Ironhaven loses '+crews+' work crew'+(crews===1?'':'s'))
 if(after.gold<0&&(rate.gold>after.gold||next.realm.gold<s.realm.gold))warnings.push('Treasury deficit · '+(-after.gold)+' gold per turn')
 return {warnings,after,rate}
}
