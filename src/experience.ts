import {range} from './battleMap'
import {seededRandom} from './random'
import type {Battle,Squad,Role} from './battle'

export const ranks=[
 {name:'Recruit',xp:0,reward:''},
 {name:'Seasoned',xp:25,reward:'+1 max HP'},
 {name:'Veteran',xp:50,reward:'Medal, nickname and +1 damage'},
 {name:'Veteran II',xp:75,reward:'Full damage at normal maximum range. Cavalry gains +1 damage at 0 AP. Can attack on arrival.'},
 {name:'Elite',xp:100,reward:'+1 max HP and a specialization'},
 {name:'Elite II',xp:150,reward:'Choose a perk'},
 {name:'Legendary',xp:200,reward:'Choose one Legendary perk'},
 {name:'Legendary II',xp:250,reward:'Choose a second perk'},
 {name:'Legendary III',xp:350,reward:'Earn the double-bar star insignia'},
 {name:'Immortal',xp:500,reward:'Choose a second Legendary perk'}
] as const
export const rank=(score:number)=>ranks.filter(r=>score>=r.xp).at(-1)??ranks[0]
export const nextRank=(score:number)=>ranks.find(r=>r.xp>score)
export const specialties={Scout:'+1 tile per movement AP',Sentinel:'−1 incoming damage'} as const
export const perkLevels=[150,250] as const
export const perks={
 Vanguard:'Deploy through column E and gain 1 movement AP in round one.',
 Pathfinder:'Ignore trough penalties and pass through allies. The first allied tile each round is free. Claim 1 movement AP once per battle.',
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
// Retired abilities stay in the description tables and combat rules for existing saves.
export const regularPool:readonly Perk[]=['Vanguard','Pathfinder','Entrenched','Skirmisher','Ambusher','Resilient','Guardian']
export const legendPool:readonly Legend[]=['Sharpshooter','Eagle Eye','Standard Bearer','Field Commander','Overwatch','Unstoppable','Thunderous Barrage','Juggernaut','Last Stand']
export function eligibleLegends(u:Squad){
 const role=u.role??'line'
 return legendPool.filter(k=>(!exclusive[k]||exclusive[k]===role)&&
   !(role==='rider'&&(k==='Eagle Eye'||k==='Sharpshooter')))
}
const fits:Record<Role,readonly (Perk|Legend)[]>={
 line:['Entrenched','Skirmisher','Guardian','Overwatch','Sharpshooter','Eagle Eye'],
 rider:['Pathfinder','Vanguard','Ambusher','Unstoppable','Last Stand','Field Commander'],
 sapper:['Guardian','Resilient','Vanguard','Standard Bearer','Last Stand','Field Commander'],
 walker:['Guardian','Resilient','Pathfinder','Juggernaut','Last Stand','Standard Bearer'],
 guard:['Skirmisher','Pathfinder','Ambusher','Eagle Eye','Field Commander','Sharpshooter'],
 battery:['Entrenched','Ambusher','Skirmisher','Thunderous Barrage','Eagle Eye','Sharpshooter']
}
export const fitsRole=(u:Squad,key:Perk|Legend)=>fits[u.role??'line'].includes(key)

export type PerkLevel=typeof perkLevels[number]
export type Promotion=PerkLevel|200|500
export type Decision=Honors & {picks?:Partial<Record<PerkLevel,Perk>>,rerolled?:Partial<Record<Promotion,true>>}
export type Decisions=Record<number,Decision>

// A fixed shuffle for this unit and promotion prevents reopening the report from
// fishing for new choices. On reroll reuse only as many cards as necessary.
function deal<T extends Perk|Legend>(b:Battle,u:Squad,level:Promotion,pool:T[],again:boolean){
 const key=[b.company,b.target,b.layout,b.hills,u.source,u.regiment??u.id,u.id,level].join('/')
 let seed=0
 for(const char of key)seed=Math.imul(seed,31)+char.charCodeAt(0)
 const random=seededRandom(seed)
 for(let i=pool.length-1;i>0;i--){
   const j=Math.floor(random()*(i+1))
   const temp=pool[i]
   pool[i]=pool[j]
   pool[j]=temp
 }
 if(pool.length<=3)return pool
 // Reserve a suitable option for each hand whenever there are two available.
 const preferred=pool.filter(k=>fitsRole(u,k))
 const rest=pool.filter(k=>k!==preferred[0]&&k!==preferred[1])
 const first=preferred[0]?[preferred[0],...rest.slice(0,2)]:pool.slice(0,3)
 if(!again)return first
 const next=pool.filter(k=>!first.includes(k))
 const fit=preferred[1]??preferred[0]
 return [...new Set([fit,...next,...first].filter(Boolean))].slice(0,3)
}
export function regularOffer(b:Battle,u:Squad,level:PerkLevel,d:Decision={}){
 const pool=regularPool.filter(k=>!u.perks?.includes(k)&&!(level===250&&!u.perks?.length&&d.picks?.[150]===k))
 return deal(b,u,level,pool,!!d.rerolled?.[level])
}
export function remainingLegends(u:Squad,level:200|500,d:Decision={}){
 const first=u.legend??(level===500?d.legend:undefined)
 return eligibleLegends(u).filter(k=>k!==first&&k!==u.secondLegend)
}
export function legendOffer(b:Battle,u:Squad,level:200|500,d:Decision={}){
 return deal(b,u,level,remainingLegends(u,level,d),!!d.rerolled?.[level])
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
   const draft=decisions[u.id]
   const nickname=nameDue?decisions[u.id]?.nickname?.trim().slice(0,22):u.nickname
   const specialty=choiceDue?decisions[u.id]?.specialty:u.specialty
   if((nameDue&&!nickname)||(choiceDue&&(!specialty||!Object.hasOwn(specialties,specialty))))return
   const legend=legendDue?decisions[u.id]?.legend:u.legend
   if(legendDue&&(!legend||!legendOffer(b,u,200,draft).includes(legend)))return
   const secondLegend=secondDue?decisions[u.id]?.secondLegend:u.secondLegend
   if(secondDue&&(!secondLegend||!legendOffer(b,u,500,draft).includes(secondLegend)))return
   const learned=[...(u.perks??[])]
   for(const level of perkDue){
     const pick=decisions[u.id]?.picks?.[level]
     if(!pick||!regularOffer(b,u,level,draft).includes(pick))return
     learned.push(pick)
   }
   graduates.push({...u,nickname,specialty,legend,secondLegend,perks:learned.length?learned:undefined,xp:Array(u.crew??5).fill(xp)})
 }
 return graduates
}
