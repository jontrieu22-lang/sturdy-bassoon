import {score} from './experience'
import type {Role} from './battle'
export const prices={line:25,rider:40,battery:50,sapper:35,walker:85,guard:45}
export const kinds=Object.keys(prices) as Role[]
export const materialCosts:Record<Role,number>={line:60,rider:100,battery:140,sapper:80,walker:220,guard:115}

import type {State} from './game'
import type {Army} from './realm'
// One tactical unit still draws the same manpower from campaign reserves.
export const squadSize=5
export const wages:Record<Role,number>={line:2,rider:4,battery:5,sapper:3,walker:7,guard:3}
export const companyWages=(a:Army)=>unitGroups(companyRoster(a)).reduce((n,u)=>n+wages[u.kind]*(a.heavy?2:1),0)
export const enlistFood=10
export const deployedUnits=(armies:Army[])=>armies.reduce((n,a)=>n+unitGroups(companyRoster(a)).length,0)
export const extraUnits=(units:number)=>Math.max(0,units-5)
export const equipmentUpkeep=(units:number)=>5*extraUnits(units)
export const maxHP:Record<Role,number>={line:10,rider:12,battery:8,sapper:15,walker:18,guard:11}
export const healthCap=(kind:Role,xp=0)=>maxHP[kind]+Number(xp>=25)+Number(xp>=100)
// Scale offensive output once per living unit, independent of the strategic reserve.
export const effectiveness=(hp:number,max:number)=>hp<=0?0:.2+.8*Math.min(1,hp/max)
export const healAmount=(kind:Role,xp=0)=>Math.round(healthCap(kind,xp)*0.2)
export function unitGroups(roster:Role[],sources?:number[]){
 const groups:{kind:Role,start:number,size:number}[]=[]
 roster.forEach((kind,start)=>{
   const last=groups.at(-1)
   if(last&&last.kind===kind&&last.size<squadSize&&sources?.[start]===sources?.[start-1])last.size++
   else groups.push({kind,start,size:1})
 })
 return groups
}
const titles:Record<Role,string>={line:'Laser',rider:'Courier',battery:'Arc',sapper:'Sapper',walker:'Walker',guard:'Clockwork'}
export function regimentLabel(kind:Role,n:number){
 const suffix=n%100>=11&&n%100<=13?'th':({1:'st',2:'nd',3:'rd'} as Record<number,string>)[n%10]??'th'
 return n+suffix+' '+titles[kind]
}
// Preserve the regiment number on surviving units. New recruits get a fresh one.
export function numberRecruits(s:State,a:Army){
 const honors=a.honors??=Array(a.count).fill(null)
 const seen=new Set<number>()
 for(const {start,size} of unitGroups(companyRoster(a))){
   const end=start+size
   const history=honors.slice(start,end)
   const prior=history.find(h=>h?.regiment&&!seen.has(h.regiment))?.regiment
   s.nextRegiment??=1
   const regiment=prior??s.nextRegiment++
   seen.add(regiment)
   const veteran=history.find(h=>h?.nickname||h?.specialty||h?.reviewedXP!==undefined||h?.legend||h?.perks?.length)
   for(let i=start;i<end;i++)honors[i]={...veteran,regiment}
 }
}
// Damage follows the underlying roster through transfers and regrouping.
export function unitHP(kind:Role,wounds:number[],xp=0){
 const damage=wounds.reduce((sum,n)=>sum+n,0)/Math.max(1,wounds.length)
 return Math.max(1,healthCap(kind,xp)-Math.round(damage))
}
export const unitLabel=(count:number)=>count+(count===1?' unit':' units')
export function companyUnits(a:Army){
 return unitGroups(companyRoster(a)).map(g=>{
   const end=g.start+g.size,xp=score(a.experience?.slice(g.start,end))
   const honors=a.honors?.slice(g.start,end).find(Boolean)
   return {...g,...honors,xp,max:healthCap(g.kind,xp),hp:unitHP(g.kind,a.wounds?.slice(g.start,end)??[],xp)}
 })
}
export const rotation:Role[]=['line','line','rider','battery']
export function companyRoster(a:Army){
 return a.roster??Array.from({length:a.count},(_,i)=>rotation[Math.floor(i/squadSize)%rotation.length])
}
export function repairTargets<T extends {max:number,hp:number}>(units:T[],limit:number){
 return units.filter(u=>u.hp<u.max).sort((x,y)=>(y.max-y.hp)-(x.max-x.hp)).slice(0,limit)
}
// Each unit has one HP value, mirrored across its strategic manpower slots.
export function healUnits(a:Army,{bonus=0,double=false,repair=0}:{bonus?:number,double?:boolean,repair?:number}){
 const units=companyUnits(a)
 const injured=repair?repairTargets(units,repair):units.filter(u=>u.hp<u.max)
 let hp=0
 for(const u of injured){
   const missing=u.max-u.hp
   const gain=repair?missing:Math.min(missing,healAmount(u.kind,u.xp)*(double?2:1)+bonus)
   a.wounds!.fill(missing-gain,u.start,u.start+u.size)
   hp+=gain
 }
 return {units:injured.length,hp}
}
// Strategic costs are expressed in manpower. Convert once at line-unit HP
// rates, then consume whole units from the tail and wound the next survivor.
export function damagePlan(units:{hp:number}[],cost:number,protectLast=false){
 let damage=Math.round(cost*maxHP.line/squadSize),lost=0
 for(let i=units.length-1;i>=0;i--){
   if(i===0&&protectLast)damage=Math.min(damage,units[i].hp-1)
   if(damage<units[i].hp)return {lost,damage}
   damage-=units[i].hp
   lost++
 }
 return {lost,damage:0}
}
export function lossLabel({lost,damage}:ReturnType<typeof damagePlan>){
 return [lost?unitLabel(lost)+' lost':'',damage?damage+' HP damage':''].filter(Boolean).join(' · ')||'No damage'
}
export function damageCompany(s:State,a:Army,cost:number,protectLast=false){
 const units=companyUnits(a),plan=damagePlan(units,cost,protectLast)
 const keep=units.length-plan.lost
 if(plan.lost){
   const count=units[keep].start
   s.troops-=a.count-count
   a.roster=companyRoster(a).slice(0,count)
   a.count=count
   for(const records of [a.wounds,a.honors,a.experience])records?.splice(count)
   if(a.squadNames)for(const k of kinds){
     a.squadNames[k]?.splice(units.slice(0,keep).filter(u=>u.kind===k).length)
   }
   if(!count)s.realm.armies=s.realm.armies.filter(u=>u.id!==a.id)
 }
 if(plan.damage){
   const u=units[keep-1]
   a.wounds??=Array(a.count).fill(0)
   a.wounds.fill(u.max-u.hp+plan.damage,u.start,u.start+u.size)
 }
 return plan
}
