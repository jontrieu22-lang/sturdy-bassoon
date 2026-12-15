import {range} from './battleMap'
import type {Battle,Squad} from './battle'

export const ranks=[
 {name:'Recruit',xp:0,reward:''},
 {name:'Seasoned',xp:25,reward:'+1 max HP'},
 {name:'Veteran',xp:50,reward:'Medal, nickname and +1 damage'},
 {name:'Veteran II',xp:75,reward:'Full damage at normal maximum range. Cavalry gains +1 damage at 0 AP.'},
 {name:'Elite',xp:100,reward:'+1 max HP and a specialization'},
 {name:'Elite II',xp:150,reward:'Choose a perk'},
 {name:'Legendary',xp:200,reward:'Choose one Legendary perk'},
 {name:'Legendary II',xp:250,reward:'Choose a second perk'},
 {name:'Legendary III',xp:350,reward:'Choose a third perk'},
 {name:'Immortal',xp:500,reward:'Choose a second Legendary perk'}
] as const
export const rank=(score:number)=>ranks.filter(r=>score>=r.xp).at(-1)??ranks[0]
export const nextRank=(score:number)=>ranks.find(r=>r.xp>score)
export const specialties={Scout:'+1 tile per movement AP',Sentinel:'−1 incoming damage'} as const
export const perkLevels=[150,250,350] as const
export const perks={
 Vanguard:'Deploy through column E and gain 1 movement AP in round one.',
 Pathfinder:'Ignore trough penalties. Claim 1 movement AP once per battle.',
 Courier:'Pass through allies. The first allied tile crossed each round costs no distance.',
 Entrenched:'End your turn without moving to gain half cover during the enemy turn.',
 Skirmisher:'Gain 1 movement AP after your first attack each battle.',
 Hunter:'+1 damage against enemies below half HP.',
 Ambusher:'+2 damage on your first attack each battle.',
 Resilient:'Once per battle, recover 2 HP after surviving a hit below half HP.',
 'Rear Guard':'Withdraw from any column. You still lose a field slot.',
 'Relief Force':'Can attack on the round you enter from reserves.',
 Guardian:'Screen allies behind you for a 40% ranged power penalty instead of 25%.',
 Mentor:'On victory, allies below 100 XP gain 5 extra XP. Mentors do not stack.'
} as const
export type Perk=keyof typeof perks
export const legendaryPerks={
 'Sharpshooter':'Ignore screening and half cover. Full cover still applies.',
 'Eagle Eye':'+1 maximum attack range. Does not stack with high ground. Normal distance penalties still apply.',
 'Standard Bearer':'Adjacent allies deal +1 damage. Multiple standards do not stack.',
 'Field Commander':'Every other round, give an adjacent ally 1 movement AP for this round.',
 'Inspiring Presence':'Allies within 2 tiles at battle end earn 50% extra XP, rounded. Does not stack.',
 'Master Tactician':'Deploy up to three other units as far forward as column E.',
 Overwatch:'Hold without attacking to fire at half damage when an enemy enters range.',
 Unstoppable:'Gain 2 extra movement AP after eliminating an enemy.',
 'Thunderous Barrage':'Once per battle, choose a shot that also deals 2 damage to adjacent enemies.',
 'Fortress Engineer':'Build full cover in a single action.',
 Juggernaut:'Ignore the first damaging hit each battle.',
 'Last Stand':'Survive the first lethal hit of each tactical battle with 1 HP.'
} as const
export type Legend=keyof typeof legendaryPerks
const exclusive:Partial<Record<Legend,Squad['role']>>={
 Overwatch:'line',Unstoppable:'rider','Thunderous Barrage':'battery','Fortress Engineer':'sapper',Juggernaut:'walker'
}
export function excludedLegends(u:Squad){
 return (Object.keys(legendaryPerks) as Legend[]).filter(k=>
   exclusive[k]&&exclusive[k]!==u.role||u.role==='rider'&&(k==='Eagle Eye'||k==='Sharpshooter'))
}
// Legacy saves retain their aura until their next promotion report.
export const legendOf=(u:Squad)=>xpOf(u)>=200?(u.legend??'Standard Bearer'):undefined
export const hasLegend=(u:Squad,key:Legend)=>legendOf(u)===key||xpOf(u)>=500&&u.secondLegend===key
export type Honors={legend?:Legend,secondLegend?:Legend,regiment?:number,nickname?:string,specialty?:keyof typeof specialties,perks?:Perk[]}
export const nextReward=(u:Squad)=>nextRank(xpOf(u))
export const awards={Hit:3,Elimination:10,Assist:5,Construction:4,Upgrade:5,Protection:2,Mitigation:1,Capture:8,Victory:5,Mentor:5}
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
 if(!withdrawn&&b.squads.some(a=>a.id!==u.id&&hasLegend(a,'Inspiring Presence')&&range(a.pos,u.pos)<=2)){
   const bonus=Math.round(total(gains)/2)
   if(bonus)gains.Inspiration=bonus
 }
 const before=xpOf(u),earned=total(gains),xp=before+earned
 return {u,gains,earned,xp,previous:rank(before),current:rank(xp),
   secondDue:xp>=500&&!u.secondLegend,legendDue:xp>=200&&!u.legend,
   perkDue:perkLevels.slice(u.perks?.length??0).filter(level=>xp>=level),
   nameDue:xp>=50&&(before<50||!u.nickname),choiceDue:xp>=100&&!u.specialty}
}
export type Decisions=Record<number,Honors & {picks?:Partial<Record<number,Perk>>}>
export function graduate(b:Battle,captured:boolean,decisions:Decisions,deferPromotions=false){
 const graduates:Squad[]=[]
 for(const u of b.squads.concat(b.withdrawn??[])){
   if(u.enemy)continue
   if((u.source??1)<=0){graduates.push(u);continue}
   const {xp,nameDue,choiceDue,perkDue,legendDue,secondDue}=serviceRecord(b,u,captured)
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
   const secondLegend=secondDue?decisions[u.id]?.secondLegend:u.secondLegend
   if(secondDue&&(!secondLegend||secondLegend===legend||!Object.hasOwn(legendaryPerks,secondLegend)||excludedLegends(u).includes(secondLegend)))return
   const learned=[...(u.perks??[])]
   for(const level of perkDue){
     const pick=decisions[u.id]?.picks?.[level]
     if(!pick||!Object.hasOwn(perks,pick)||learned.includes(pick))return
     learned.push(pick)
   }
   graduates.push({...u,nickname,specialty,legend,secondLegend,perks:learned.length?learned:undefined,xp:Array(u.crew??5).fill(xp)})
 }
 return graduates
}
