import {range} from './battleMap'
import type {Battle,Squad} from './battle'

export const ranks=[
 {name:'Recruit',xp:0,reward:''},
 {name:'Seasoned',xp:25,reward:'+1 max HP'},
 {name:'Veteran',xp:50,reward:'Medal, nickname and +1 damage'},
 {name:'Elite',xp:100,reward:'Choose a specialization'},
 {name:'Legendary',xp:200,reward:'Choose one Legendary perk'}
] as const
export const rank=(score:number)=>ranks.filter(r=>score>=r.xp).at(-1)??ranks[0]
export const nextRank=(score:number)=>ranks.find(r=>r.xp>score)
export const specialties={Scout:'+1 tile per movement AP',Sentinel:'−1 incoming damage'} as const
export const perkLevels=[150,250,350] as const
export const perks={
 Vanguard:'Deploy in column D as well as A–C',
 Pathfinder:'Ignore the extra AP cost of troughs',
 Courier:'Move through allies, ending on an empty tile',
 Mentor:'On victory, allies below 100 XP gain 3 extra XP. Mentors do not stack.'
} as const
export type Perk=keyof typeof perks
export const legendaryPerks={
 'Sharpshooter':'Fire through units without the 25% power penalty. Cover, armor and distance still apply.',
 'Eagle Eye':'+1 maximum attack range. Does not stack with high ground. Normal distance penalties still apply.',
 'Standard Bearer':'Adjacent allies deal +1 damage. Multiple standards do not stack.',
 'Field Commander':'Once per battle, give an adjacent ally 1 movement AP for this round.',
 'Inspiring Presence':'Allies within 2 tiles at battle end earn 25% extra XP, rounded. Does not stack.',
 'Master Tactician':'Deploy one other unit as far forward as column E.',
 'Last Stand':'Survive the first lethal hit of each tactical battle with 1 HP.'
} as const
export type Legend=keyof typeof legendaryPerks
export const excludedLegends=(u:Squad):Legend[]=>u.role==='rider'?['Eagle Eye','Sharpshooter']:[]
// Legacy saves retain their aura until their next promotion report.
export const legendOf=(u:Squad)=>xpOf(u)>=200?(u.legend??'Standard Bearer'):undefined
export type Honors={legend?:Legend,regiment?:number,nickname?:string,specialty?:keyof typeof specialties,perks?:Perk[]}
export function nextReward(u:Squad){
 const xp=xpOf(u),next=nextRank(xp),level=perkLevels[u.perks?.length??0]
 return level!==undefined&&(!next||level<next.xp)?{name:'Elite perk',xp:level}:next
}
export const awards={Hit:2,Elimination:10,Assist:3,Construction:2,Upgrade:3,Protection:1,Capture:5,Victory:5,Mentor:3}
export type Gains=Partial<Record<keyof typeof awards|'Inspiration',number>>
export const score=(xp?:number[])=>Math.max(0,...(xp??[]))
export const xpOf=(u:Squad)=>u.enemy?0:score(u.xp)
export const total=(gains:Gains)=>Object.values(gains).reduce((a,b)=>a+b,0)
export function earn(u:Squad,event:keyof typeof awards){
 const gains=u.gains??={}
 gains[event]=(gains[event]??0)+awards[event]
}
export function serviceRecord(b:Battle,u:Squad,captured=false){
 const gains={...u.gains}
 const withdrawn=b.withdrawn?.some(v=>v.id===u.id)
 if(!withdrawn&&!b.reinforcements&&!b.squads.some(v=>v.enemy)){
   gains.Victory=awards.Victory
   if(xpOf(u)<100&&b.squads.some(a=>!a.enemy&&a.id!==u.id&&a.perks?.includes('Mentor')))gains.Mentor=awards.Mentor
   if(captured&&!b.force&&b.captor===u.id)gains.Capture=awards.Capture
 }
 if(!withdrawn&&b.squads.some(a=>a.id!==u.id&&legendOf(a)==='Inspiring Presence'&&range(a.pos,u.pos)<=2)){
   const bonus=Math.round(total(gains)/4)
   if(bonus)gains.Inspiration=bonus
 }
 const before=xpOf(u),earned=total(gains),xp=before+earned
 return {u,gains,earned,xp,previous:rank(before),current:rank(xp),
   legendDue:xp>=200&&!u.legend,
   perkDue:perkLevels.slice(u.perks?.length??0).filter(level=>xp>=level),
   nameDue:xp>=50&&(before<50||!u.nickname),choiceDue:xp>=100&&!u.specialty}
}
export type Decisions=Record<number,Honors & {picks?:Partial<Record<number,Perk>>}>
export function graduate(b:Battle,captured:boolean,decisions:Decisions,deferPromotions=false){
 const graduates:Squad[]=[]
 for(const u of b.squads.concat(b.withdrawn??[])){
   if(u.enemy)continue
   if((u.source??1)<=0){graduates.push(u);continue}
   const {xp,nameDue,choiceDue,perkDue,legendDue}=serviceRecord(b,u,captured)
   // Unattended orders grant combat XP without making the player's choices.
   // Outstanding names, specialties and perks remain due at the next review.
   if(deferPromotions){
     graduates.push({...u,xp:Array(u.crew??5).fill(xp)})
     continue
   }
   const nickname=nameDue?decisions[u.id]?.nickname?.trim().slice(0,22):u.nickname
   const specialty=choiceDue?decisions[u.id]?.specialty:u.specialty
   if((nameDue&&!nickname)||(choiceDue&&(!specialty||!Object.hasOwn(specialties,specialty))))return
   const legend=legendDue?decisions[u.id]?.legend:u.legend
   if(legendDue&&(!legend||!Object.hasOwn(legendaryPerks,legend)||excludedLegends(u).includes(legend)))return
   const learned=[...(u.perks??[])]
   for(const level of perkDue){
     const pick=decisions[u.id]?.picks?.[level]
     if(!pick||!Object.hasOwn(perks,pick)||learned.includes(pick))return
     learned.push(pick)
   }
   graduates.push({...u,nickname,specialty,legend,perks:learned.length?learned:undefined,xp:Array(u.crew??5).fill(xp)})
 }
 return graduates
}
