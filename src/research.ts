import type {State, CouncilRole} from './game'
import {facility,district, income, world, tileById, CAPITAL} from './game'
import {civiliansAt,changePopulation} from './manpower'
import {numberRecruits,companyRoster,replacementFood} from './roster'

export const disciplines = {industry:'Industry',military:'Military',civilization:'Civilization',engineering:'Engineering',lost:'Lost Technology'} as const
export type Discipline=keyof typeof disciplines
export type Technology={id:string;name:string;discipline:Discipline;requires:string[];kind?:'breakthrough'|'improvement';points:number;tags:string[];unlock:string;guaranteedTurn?:number}
const t=(id:string,name:string,discipline:Discipline,requires:string[],points:number,tags:string[],unlock:string,guaranteedTurn?:number):Technology=>({id,name,discipline,requires,points,tags,unlock,guaranteedTurn})
export const technologies:Technology[]=[
 t('agriculture','Agriculture','industry',[],40,['food','growth'],'Build farmland at Ironhaven; +15 food/turn.'),
 t('metallurgy','Metallurgy','industry',[],80,['manufacturing','armor'],'Salvage materials from knowledge; +12 materials/turn.'),
 t('steam','Steam Power','industry',['metallurgy'],140,['energy','logistics'],'Build the Market and improve factory output by 5 materials per factory.'),
 t('mass-production','Mass Production','industry',['steam'],240,['manufacturing','logistics'],'Add a fifth project crew, unlock military works and gain 25 materials/turn.'),
 t('modular','Modular Fabrication','industry',['metallurgy'],180,['manufacturing','armor'],'Standardized equipment: replacements cost 25% fewer materials; refit replaces up to two casualties for 20 materials plus manpower and food.'),
 t('automation','Industrial Automation','industry',['mass-production','computing'],480,['automation','manufacturing'],'Each staffed capital Workshop slot adds 2 production; convert materials into food; +30 gold/turn.'),
 t('militia','Organized Militia','military',[],40,['infantry','command'],'Split existing companies into independent formations.'),
 t('professional','Professional Armies','military',['militia'],80,['infantry','command'],'Assign a veteran Marshal to a company (+20% strength).'),
 t('artillery','Field Artillery','military',['militia','metallurgy'],140,['artillery','manufacturing'],'Recruit Arc artillery units with indirect fire.'),
 t('combined-arms','Combined Arms','military',['professional'],200,['command','mobility'],'Coordinated advance: restore 1 AP to units beside a different friendly unit type, once per battle.'),
 t('siegecraft','Siegecraft','military',['artillery'],260,['artillery','engineering'],'A selected Sapper or artillery unit spends 2 AP to breach a chosen wall within 3 tiles, once per battle.'),
 t('field-medicine','Field Medicine','military',['militia'],100,['infantry','growth'],'Heal surviving wounded veterans twice as quickly at friendly settlements.'),
 t('townships','Township Charters','civilization',[],40,['growth','logistics'],'Upgrade claimed villages to build and train units.'),
 t('roads','Road Networks','civilization',['townships'],90,['logistics','mobility'],'Connect towns by road for +25% local output.'),
 t('commerce','Commerce','civilization',['roads','steam'],180,['logistics','trade'],'Unlock industrial town training bonuses and sell 40 materials for 25 gold.'),
 t('civil-service','Civil Service','civilization',['townships','mathematics'],120,['growth','knowledge'],'Assign specialized Growth, Construction or Discovery focuses to towns.'),
 t('frontier-charter','Frontier Charters','civilization',['roads'],180,['exploration','logistics'],'Build checkpoints within five hexes of an established settlement.'),
 t('relief','Relief Logistics','civilization',['civil-service','agriculture'],240,['growth','food'],'Sponsor 20 new residents for 80 food, once per turn.'),
 t('cavalry','Mechanical Cavalry','engineering',[],60,['mobility','engineering'],'Recruit Iron Couriers: mobile mechanical cavalry.'),
 t('ironsides','Ironsides','engineering',[],120,['armor','manufacturing'],'Fit heavy armor: absorb 1 incoming damage, with slower movement.',10),
 t('terrain','All-terrain Drives','engineering',['cavalry'],120,['mobility','exploration'],'Companies cross ridges for 1 movement instead of 2.'),
 t('logistics','Logistics Engines','engineering',['cavalry','roads'],160,['logistics','mobility'],'Increase strategic march speed across all companies.'),
 t('bridges','Mobile Bridges','engineering',['terrain','metallurgy'],240,['engineering','exploration'],'Pioneers and companies can cross water.'),
 t('walkers','Armored Walkers','engineering',['ironsides','electricity'],480,['armor','energy'],'Walker chassis: absorb 2 incoming damage, normal tactical stride, heavy strategic pace and extra field supply cost. Refit costs 100 materials.'),
 t('mathematics','Mathematics','lost',[],40,['knowledge'],'Restart reclaimed laboratories; +8 knowledge/turn.'),
 t('chemistry','Chemistry','lost',['mathematics','agriculture'],100,['food','knowledge'],'Synthesize 50 food from 30 knowledge; +15 food/turn.'),
 t('electricity','Electricity','lost',['mathematics','steam'],180,['energy','engineering'],'+40 power capacity; opens powered walker development.'),
 t('computing','Computing','lost',['mathematics'],240,['knowledge','automation'],'Survey a radius of five around the Pioneer for 30 knowledge; +20 knowledge/turn.'),
 t('autonomous','Autonomous Machinery','lost',['computing','mass-production'],400,['automation','engineering'],'Automated military works gain 2 training points; unmanned logistics halves field transport costs.'),
 t('ai','Recovered AI','lost',['autonomous','electricity'],800,['automation','command'],'Restore a selected friendly unit to full AP once per battle, without refreshing attacks; +40 gold/turn.'),
]
const improvements:Technology[]=[
 t('laser-1','Laser Musket Improvement I','military',['militia'],50,['infantry'],'Laser musketeers gain +1 attack power.'),
 t('laser-2','Laser Musket Improvement II','military',['laser-1'],90,['infantry'],'Laser musketeers ignore the long-range damage penalty.'),
 t('cavalry-drill','Cavalry Drive Tuning','engineering',['cavalry'],50,['mobility'],'Couriers gain 1 tactical movement tile per AP.'),
 t('artillery-ammunition','Artillery Ammunition I','military',['artillery'],60,['artillery'],'Arc artillery gains +1 attack power.'),
 t('artillery-deployment','Artillery Deployment Drills','military',['artillery'],70,['artillery','mobility'],'Arc artillery gains 1 tactical movement tile per AP.'),
 t('counter-battery','Counter-battery Optics','military',['artillery-ammunition'],110,['artillery'],'Arc artillery deals +2 damage against enemy artillery.'),
 t('fortifications','Sapper Fortification Training','engineering',['militia'],60,['engineering','armor'],'Sappers build full cover in one action.'),
 t('armor-1','Composite Armor Linings','engineering',['ironsides'],70,['armor'],'Armored companies gain 1 additional damage absorption; total armor capped at 3.'),
 t('factory-1','Factory Efficiency I','industry',['steam'],60,['manufacturing'],'Each factory produces 5 additional materials per turn.'),
 t('medical-1','Trauma Care','military',['field-medicine'],60,['infantry','growth'],'Friendly settlements heal 1 extra HP per surviving troop each turn.')
].map(t=>({...t,kind:'improvement'}))
technologies.forEach(t=>t.kind='breakthrough')
technologies.push(...improvements)
export const technology=(id:string)=>technologies.find(t=>t.id===id)
export const legacyBranches=[['agriculture','metallurgy','steam','mass-production','automation'],['militia','professional','logistics','ironsides','autonomous'],['mathematics','chemistry','electricity','computing','ai']]
export type Research={revision?:number;saved?:string;completed:string[];offers:string[];seed:number;cycles:number;operationTurn:number;active?:{id:string;progress:number;total:number;cost:{materials:number;supplies:number;data:number;gold:number};delegated:boolean}}
export const hasTechnology=(s:State,id:string)=>!!s.research?.completed.includes(id)||legacyBranches.some((branch,i)=>branch.indexOf(id)>=0&&branch.indexOf(id)<s.realm.levels[i])
export function researchContext(s:State){const d=district(s);return {labs:d.labs,foundries:d.foundries,priority:s.council.scholar.priority}}
export function eligible(r:Research){return technologies.filter(t=>!t.guaranteedTurn&&!r.completed.includes(t.id)&&t.requires.every(id=>r.completed.includes(id)))}
export function discoveryWeight(r:Research,t:Technology,context:{labs:number;foundries:number;priority:string}){
 const history=r.completed.map(id=>technology(id)!),last=history.at(-1)
 const shared=history.filter(done=>done.tags.some(tag=>t.tags.includes(tag))).length
 const priority=context.priority==='extraction'?'industry':context.priority
 const facilityBonus=(t.discipline==='lost'?context.labs: t.discipline==='industry'||t.discipline==='engineering'?context.foundries:0)*3
 return 1+Math.min(12,shared*2)+(last?.tags.some(tag=>t.tags.includes(tag))?6:0)+(last&&t.requires.includes(last.id)?8:0)+(priority===t.discipline?12:0)+Math.min(12,facilityBonus)
}
export function drawResearch(r:Research,context:{labs:number;foundries:number;priority:string}):Research{
 const n=structuredClone(r),pool=eligible(n);n.offers=[];n.cycles++
 // Agriculture never disappears behind unlucky draws; the rest remain random.
 if(pool.some(t=>t.id==='agriculture'))n.offers.push(pool.splice(pool.findIndex(t=>t.id==='agriculture'),1)[0].id)
 const savedIndex=pool.findIndex(t=>t.id===n.saved)
 if(savedIndex>=0)n.offers.push(pool.splice(savedIndex,1)[0].id)
 while(pool.length&&n.offers.length<3){
  n.seed=(Math.imul(n.seed,1664525)+1013904223)>>>0
  const weights=pool.map(t=>discoveryWeight(n,t,context));let ticket=n.seed/4294967296*weights.reduce((a,b)=>a+b,0),i=0
  while(i<weights.length-1&&ticket>=weights[i])ticket-=weights[i++]
  n.offers.push(pool.splice(i,1)[0].id)
 }
 return n
}
export function initialResearch(s:State,completed:string[]=[]):Research{return drawResearch({revision:2,completed,offers:[],seed:(s.seed^0x52455345)>>>0,cycles:0,operationTurn:0},researchContext(s))}
export const researchChoices=(s:State)=>[...s.research.offers,...technologies.filter(t=>t.guaranteedTurn&&s.turn>=t.guaranteedTurn&&!hasTechnology(s,t.id)).map(t=>t.id)]
export const researchRate=(s:State,delegated=s.research.active?.delegated??false)=>Math.max(1,Math.floor(income(s).data*(delegated?1.25:1)))
export function researchTurns(s:State){
 const a=s.research.active
 return a?Math.max(1,Math.ceil((a.total-a.progress-s.campaign.cachePoints)/researchRate(s))):0
}
export function researchTarget(s:State,id:string,actor?:CouncilRole){
 return Math.ceil(technology(id)!.points*(!actor&&s.personalFocus==='scholar'?.95:1))
}
export const saveCardCost=10
export function saveCard(s:State,id:string):State{
 if(s.battle||s.campaign.result||s.research.saved||s.research.active?.id===id||
    !s.research.offers.includes(id)||id==='agriculture'||s.realm.gold<saveCardCost)return s
 const n=structuredClone(s)
 n.realm.gold-=saveCardCost
 n.research.saved=id
 return n
}
export function releaseCard(s:State):State{
 if(s.battle||s.campaign.result||!s.research.saved||s.research.saved===s.research.active?.id)return s
 const n=structuredClone(s)
 delete n.research.saved
 return n
}
export function researchBlocked(s:State,id:string,actor?:CouncilRole){
 if(s.campaign.result)return 'Ironhaven has fallen.'
 if(s.battle)return 'Finish the battle first.'
 if(!technology(id)||!researchChoices(s).includes(id))return 'Choose an offered discovery.'
 if(s.research.active||s.jobs.some(j=>j.kind==='research'))return 'Research is already underway.'
 if(actor&&id===s.research.saved)return 'Saved for manual research.'
 return null
}
export function startDiscovery(s:State,id:string,actor?:CouncilRole):State{
 if(researchBlocked(s,id,actor))return s
 const n=structuredClone(s),cost={materials:0,supplies:0,data:0,gold:0}
 n.research.active={id,progress:0,total:researchTarget(s,id,actor),cost,delegated:actor==='scholar'}
 if(!actor)n.focusLocked=true
 n.log=[`${technology(id)!.name} research commissioned.`,...n.log].slice(0,30);return n
}
export function cancelDiscovery(s:State):State{
 if(!s.research.active||s.battle)return s
 const n=structuredClone(s),a=n.research.active!
 n.stock.data+=a.cost.data;n.realm.gold+=a.cost.gold;delete n.research.active
 n.log=[`${technology(a.id)!.name} cancelled. Progress discarded.`,...n.log].slice(0,30);return n
}
export function advanceResearch(s:State,messages:string[]){
 const a=s.research.active;if(!a)return
 const points=a.progress+researchRate(s,a.delegated)
 const bonus=Math.min(s.campaign.cachePoints,Math.max(0,a.total-points))
 s.campaign.cachePoints-=bonus
 a.progress=Math.min(a.total,points+bonus)
 if(a.progress<a.total)return
 if(s.research.saved===a.id)delete s.research.saved
 s.research.completed.push(a.id);delete s.research.active
 messages.push(`${technology(a.id)!.name} discovered. ${technology(a.id)!.unlock}`)
 s.research=drawResearch(s.research,researchContext(s))
}
export function migrateResearch(s:State){
 if(!Array.isArray(s.realm.levels)||s.realm.levels.length!==3||!s.realm.levels.every(n=>Number.isInteger(n)&&n>=0&&n<=5))throw Error('Invalid legacy research levels.')
 const complete=new Set<string>();const add=(id:string)=>{if(complete.has(id))return;technology(id)!.requires.forEach(add);complete.add(id)}
 legacyBranches.forEach((branch,i)=>branch.slice(0,s.realm.levels[i]).forEach(add))
 // Previously usable systems remain available in old campaigns.
 for(const id of ['cavalry','artillery','ironsides','townships','roads','commerce','civil-service','mathematics','agriculture'])add(id)
 s.research=initialResearch(s,[...complete])
}
export function migrateCatalog(s:State){
 const r=s.research
 if(!r||r.revision===2)return
 // Validate old IDs before migration; never repair unknown data.
 if(!Array.isArray(r.completed)||!Array.isArray(r.offers)||[...r.completed,...r.offers].some(id=>!technology(id)))throw Error('Invalid research catalog.')
 const candidates=eligible(r).map(t=>t.id)
 for(const id of candidates)if(r.offers.length<Math.min(3,candidates.length)&&!r.offers.includes(id))r.offers.push(id)
 r.revision=2
}
export function validateResearch(s:State){
 const r=s.research,int=(x:unknown)=>Number.isSafeInteger(x)&&(x as number)>=0
 const ids=(a:unknown):a is string[]=>Array.isArray(a)&&new Set(a).size===a.length&&a.every(id=>typeof id==='string'&&technology(id))
 if(!r||!ids(r.completed)||!ids(r.offers)||!int(r.seed)||r.seed>4294967295||!int(r.cycles)||!int(r.operationTurn)||r.operationTurn>s.turn||!r.completed.every(id=>technology(id)!.requires.every(req=>r.completed.includes(req)))||r.offers.length!==Math.min(3,eligible(r).length)||!r.offers.every(id=>eligible(r).some(t=>t.id===id)))throw Error('Invalid research catalog or offers.')
 if(r.saved!==undefined&&(!r.offers.includes(r.saved)||r.saved==='agriculture'))throw Error('Invalid saved discovery.')
 // Prepaid saves retain their original target and cancellation refund.
 const a=r.active
 const points=a&&technology(a.id)?.points
 if(a&&points){
  const focused=Math.ceil(points*.95)
  const prepaid=a.cost?.data
  if(prepaid===0){
   if(a.cost.gold!==0||a.total!==points&&(a.delegated||a.total!==focused))throw Error('Invalid research target.')
  }else if(a.total!==points||prepaid!==points&&(a.delegated||prepaid!==focused))throw Error('Invalid prepaid research.')
 }
 if(a!==undefined&&(!a||typeof a!=='object'||!researchChoices(s).includes(a.id)||!int(a.progress)||a.progress>=a.total||typeof a.delegated!=='boolean'||!a.cost||!['materials','supplies','data','gold'].every(k=>int(a.cost[k as keyof typeof a.cost]))||a.cost.materials!==0||a.cost.supplies!==0||![0,10].includes(a.cost.gold)||s.jobs.some(j=>j.kind==='research')))throw Error('Invalid active research.')
}
export const operations={
 salvage:{tech:'metallurgy',name:'Reclaim alloy',cost:{data:20},benefit:'Gain 40 materials.'},
 synthesis:{tech:'chemistry',name:'Synthesize provisions',cost:{data:30},benefit:'Gain 50 food.'},
 recycling:{tech:'automation',name:'Automated provisioning',cost:{materials:40},benefit:'Gain 60 food.'},
 trade:{tech:'commerce',name:'Export materials',cost:{materials:40},benefit:'Gain 25 gold.'},
 relief:{tech:'relief',name:'Sponsor settlers',cost:{supplies:80},benefit:'Gain 20 civilians.'},
 survey:{tech:'computing',name:'Drone survey',cost:{data:30},benefit:'Reveal five hexes around the Pioneer.'},
} as const
export function operationReason(s:State,key:keyof typeof operations){
 if(s.campaign.result)return 'Ironhaven has fallen.'
 if(s.battle)return 'Finish the battle first.'
 if(!hasTechnology(s,operations[key].tech))return `Requires ${technology(operations[key].tech)!.name}.`
 if(s.research.operationTurn===s.turn)return 'One research operation per turn.'
 for(const [k,v] of Object.entries(operations[key].cost))if(s.stock[k as keyof State['stock']]<v)return `Requires ${v} ${k}.`
 return null
}
export function runOperation(s:State,key:keyof typeof operations):State{
 if(!Object.hasOwn(operations,key)||operationReason(s,key))return s
 const n=structuredClone(s);for(const [k,v] of Object.entries(operations[key].cost))n.stock[k as keyof State['stock']]-=v
 n.research.operationTurn=n.turn
 if(key==='salvage')n.stock.materials+=40
 if(key==='synthesis')n.stock.supplies+=50
 if(key==='recycling')n.stock.supplies+=60
 if(key==='trade')n.realm.gold+=25
 if(key==='relief')n.civilians+=20
 if(key==='survey'){const home=tileById(n.scout.tile,n)!;n.explored=[...new Set([...n.explored,...world(n).filter(t=>Math.max(Math.abs(t.q-home.q),Math.abs(t.r-home.r),Math.abs(t.q+t.r-home.q-home.r))<=5).map(t=>t.id)])]}
 n.log=[operations[key].name+': '+operations[key].benefit,...n.log].slice(0,30);return n
}
export function refitCompany(s:State,id:number,mode:'light'|'heavy'|'walker'|'repair'){
 const a=s.realm.armies.find(a=>a.id===id)
 if(!a||s.campaign.result||s.battle||a.spent||!([CAPITAL,...s.realm.cities].includes(a.tile)||s.realm.villages[a.tile]?.status==='Claimed'))return s
 if(mode==='heavy'&&!hasTechnology(s,'ironsides')||mode==='walker'&&(!hasTechnology(s,'walkers')||s.stock.materials<100||a.walker)||mode==='repair'&&(!hasTechnology(s,'modular')||s.stock.materials<20||!a.casualties?.length))return s
 const n=structuredClone(s),unit=n.realm.armies.find(a=>a.id===id)!
 if(mode==='repair'){
   const count=Math.min(2,unit.casualties!.length)
   if(civiliansAt(s,a.tile)<count||s.stock.supplies<replacementFood*count)return s
   changePopulation(n,a.tile,-count)
   n.stock.supplies-=replacementFood*count
   const restored=unit.casualties!.splice(0,count)
   unit.experience?.push(...restored.map(()=>0))
   unit.wounds?.push(...restored.map(()=>0))
   unit.honors?.push(...restored.map(()=>null))
   unit.roster=[...companyRoster(unit),...restored]
   unit.count+=count;n.troops+=count;n.stock.materials-=20
   numberRecruits(n,unit)
 }
 else {unit.heavy=mode!=='light';unit.walker=mode==='walker';if(mode==='walker')n.stock.materials-=100}
 unit.spent=99 // Refit consumes this turn; normal march refresh restores movement.
 return n
}

// Only reference opportunities the player has already charted.
export function localOpportunity(s:State,id:string){
 const known=Object.entries(s.realm.villages).filter(([key])=>s.explored.includes(key))
 const town=known.find(([,v])=>v.status==='Claimed'&&v.level&&!v.road)?.[1]
 if(id==='roads'&&town)return 'Connect '+town.name+' for +25% food and materials.'
 if(id==='townships'){
   const place=known.find(([,v])=>v.status==='Claimed'&&!v.level)?.[1]
   if(place)return 'Develop '+place.name+' for local production and wider borders.'
 }
 if(id==='mathematics'){
   const lab=s.explored.find(key=>!s.city.online.includes(key)&&facility(tileById(key,s)!)==='Laboratory')
   if(lab)return 'Restart the lab at '+lab+' once controlled · 60 gold, +15 knowledge per turn.'
 }
 if(id==='cavalry'&&s.campaign.forces.some(f=>f.patrol))return 'Recruit fast Couriers at Ironhaven to pursue the roaming patrol.'
 if(id==='field-medicine'&&s.realm.armies.some(a=>a.casualties?.length))return 'Bring depleted companies home to replace casualties faster.'
}
