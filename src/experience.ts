import type {Battle,Squad} from './battle'

export const ranks=[
 {name:'Recruit',xp:0,reward:''},
 {name:'Seasoned',xp:25,reward:'+1 max HP'},
 {name:'Veteran',xp:50,reward:'Medal, nickname and +1 damage'},
 {name:'Elite',xp:100,reward:'Choose a specialization'},
 {name:'Legendary',xp:200,reward:'Standard · adjacent allies deal +1 damage'}
] as const
export const rank=(score:number)=>ranks.filter(r=>score>=r.xp).at(-1)??ranks[0]
export const nextRank=(score:number)=>ranks.find(r=>r.xp>score)
export const specialties={Scout:'+1 tile per movement AP',Sentinel:'−1 incoming damage'} as const
export type Honors={regiment?:number,nickname?:string,specialty?:keyof typeof specialties}
export const awards={Hit:2,Elimination:10,Assist:3,Construction:2,Upgrade:3,Protection:1,Capture:5,Victory:5}
export type Gains=Partial<Record<keyof typeof awards,number>>
export const score=(xp?:number[])=>Math.max(0,...(xp??[]))
export const xpOf=(u:Squad)=>u.enemy?0:score(u.xp)
export const total=(gains:Gains)=>Object.values(gains).reduce((a,b)=>a+b,0)
export function earn(u:Squad,event:keyof typeof awards){
 const gains=u.gains??={}
 gains[event]=(gains[event]??0)+awards[event]
}
export function serviceRecord(b:Battle,u:Squad,captured=false){
 const gains={...u.gains}
 if(!b.reinforcements&&!b.squads.some(v=>v.enemy)){
   gains.Victory=awards.Victory
   if(captured&&!b.force&&b.captor===u.id)gains.Capture=awards.Capture
 }
 const before=xpOf(u),earned=total(gains),xp=before+earned
 return {u,gains,earned,xp,previous:rank(before),current:rank(xp),
   nameDue:xp>=50&&(before<50||!u.nickname),choiceDue:xp>=100&&!u.specialty}
}
export type Decisions=Record<number,Honors>
export function graduate(b:Battle,captured:boolean,decisions:Decisions){
 const graduates:Squad[]=[]
 for(const u of b.squads){
   if(u.enemy)continue
   if((u.source??1)<=0){graduates.push(u);continue}
   const {xp,nameDue,choiceDue}=serviceRecord(b,u,captured)
   const nickname=nameDue?decisions[u.id]?.nickname?.trim().slice(0,22):u.nickname
   const specialty=choiceDue?decisions[u.id]?.specialty:u.specialty
   if((nameDue&&!nickname)||(choiceDue&&(!specialty||!Object.hasOwn(specialties,specialty))))return
   graduates.push({...u,nickname,specialty,xp:Array(u.crew??5).fill(xp)})
 }
 return graduates
}
