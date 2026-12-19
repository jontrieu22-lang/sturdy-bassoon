import {nextProject,pathBonus,pathKeys,type Path} from './strategy'
import {planAt} from './development'
import type {State, CouncilRole} from './game'
import {cityPlans,facility,district, income, world, tileById, CAPITAL} from './game'
import {healUnits} from './roster'

export const disciplines = {industry:'Industry',military:'Military Doctrine',civilization:'Civilization',engineering:'Engineering',lost:'Lost Technology'} as const
export type Discipline=keyof typeof disciplines
export type Technology={id:string;name:string;discipline:Discipline;requires:string[];kind?:'breakthrough'|'improvement';points:number;tags:string[];unlock:string;guaranteedTurn?:number}
const t=(id:string,name:string,discipline:Discipline,requires:string[],points:number,tags:string[],unlock:string,guaranteedTurn?:number):Technology=>({id,name,discipline,requires,points,tags,unlock,guaranteedTurn})
export const technologies:Technology[]=[
 t('agriculture','Agriculture','industry',[],40,['food','growth'],'Grow fiber on food tiles for production. Open farmland at Ironhaven, gain 2 growth per farm and 15 food per turn.'),
 t('metallurgy','Metallurgy','industry',[],50,['manufacturing','armor'],'Reclaim alloy from stored knowledge. Gain 12 materials per turn.'),
 t('steam','Steam Power','industry',['metallurgy'],75,['energy','logistics'],'Open the Market and steam-powered Workshops. Gain 5 materials per factory and 2 production per staffed capital Workshop.'),
 t('mass-production','Mass Production','industry',['steam'],120,['manufacturing','logistics'],'Unlock military works, add a fifth project crew and produce 25 more materials per turn.'),
 t('modular','Modular Fabrication','industry',['metallurgy'],80,['manufacturing','armor'],'Gain 3 production at Ironhaven. Field repairs restore up to two units instead of one for the same 20 materials and full turn.'),
 t('automation','Autonomous Factories','industry',['mass-production','computing'],210,['automation','manufacturing'],'Capital Workshops work without staff. Convert materials to food and earn 30 gold per turn.'),
 t('militia','Cadet Academies','military',[],40,['infantry','command'],'New units start with 10 XP. Open officer training, field medicine and infantry upgrades.'),
 t('professional','Professional Armies','military',['militia'],60,['infantry','command'],'Assign a field officer to one company for +20% strength. Recruits now start Seasoned at 25 XP.'),
 t('artillery','Field Artillery','military',['militia','metallurgy'],90,['artillery','manufacturing'],'Recruit Arc artillery units with indirect fire.'),
 t('combined-arms','Combined Arms','military',['professional'],120,['command','mobility'],'Once per battle, restore 1 AP to units beside a different friendly unit type.'),
 t('siegecraft','Siegecraft','military',['artillery'],130,['artillery','engineering'],'Sappers and Arc artillery gain 1 movement AP after destroying a wall.'),
 t('field-medicine','Field Medicine','military',['militia'],60,['infantry','growth'],'Double base healing for wounded units at friendly settlements.'),
 t('townships','Township Charters','civilization',[],40,['growth','logistics'],'Each township gets a second training point, including existing townships.'),
 t('roads','Road Networks','civilization',['townships'],60,['logistics','mobility'],'Roads boost local output by 25% instead of 10%. Companies starting on a road gain 1 AP. Develop empty land beside cities and townships.'),
 t('commerce','Commerce','civilization',['roads','steam'],105,['logistics','trade'],'Upgrade all Trading Posts to Exchanges (+10 gold instead of +5). Develop industrial towns. Linked towns each earn 4 extra gold per turn. Export 40 materials for 25 gold instead of 10.'),
 t('civil-service','Civil Service','civilization',['townships','mathematics'],75,['growth','knowledge'],'Raise town focus bonuses to 8 food, 3 production or 4 knowledge. Halve the administration penalty for expanding.'),
 t('frontier-charter','Frontier Charters','civilization',['roads'],100,['exploration','logistics'],'Build checkpoints within five hexes of an established settlement.'),
 t('relief','Resettlement','civilization',['civil-service','agriculture'],95,['growth','food'],'Move 30 or 60 residents per operation. Food cost falls from 2 to 1 per resident.'),
 t('cavalry','Mechanical Cavalry','engineering',[],60,['mobility','engineering'],'Train Iron Couriers for fast charges and withdrawals.'),
 t('ironsides','Ironsides','engineering',[],75,['armor','manufacturing'],'Fit heavy armor to absorb 1 damage per hit at the cost of slower movement.',10),
 t('terrain','All-terrain Drives','engineering',['cavalry'],65,['mobility','exploration'],'Companies cross ridges for 1 movement instead of 2.'),
 t('logistics','Imperial Railways','engineering',['cavalry','roads'],105,['logistics','mobility'],'Transfer an entire company between connected towns in one turn. Gain march speed across the empire.'),
 t('bridges','Mobile Bridges','engineering',['terrain','metallurgy'],125,['engineering','exploration'],'Pioneers and companies can cross water.'),
 t('walkers','Armored Walkers','engineering',['ironsides','steam'],195,['armor','energy'],'Train armored, 18 HP Walkers or refit a company for 100 materials. Refits double wages and slow marches.'),
 t('mathematics','Ancient Data Recovery','lost',[],40,['knowledge'],'Gain 8 knowledge per turn. Laboratories produce 15 instead of 8 and reveal blueprints, including labs already online.'),
 t('chemistry','Biochemistry','lost',['mathematics','agriculture'],65,['food','knowledge'],'Gain 15 food per turn and +1 HP healing at settlements. Convert 30 knowledge into 50 food.'),
 t('computing','Computing','lost',['mathematics'],120,['knowledge','automation'],'Survey a radius of five around the Pioneer for 30 knowledge. Gain 20 knowledge per turn.'),
 t('autonomous','Autonomous Machinery','lost',['computing','mass-production'],180,['automation','engineering'],'Automated military works gain 2 training points. Automated logistics halve field wage surcharges.'),
 t('ai','Recovered AI','lost',['autonomous'],300,['automation','command'],'Double training at every production center. Restore one unit’s AP once per battle without refreshing attacks. Gain 40 gold per turn.'),
 t('mechanized','Mechanized Mass Production','industry',['mass-production','professional'],145,['manufacturing','command'],'Double the training points from Barracks and military works.'),
 t('corps','Mechanized Cavalry Corps','military',['cavalry','professional'],105,['mobility','command'],'Companies made only of Couriers gain 2 extra march AP per turn.'),
 t('metro','Metropolitan Manufacturing','civilization',['steam','civil-service'],115,['manufacturing','growth'],'Linked town Workshops add 1 training point each, even before industrialization.'),
 t('automata','Combat Automata','lost',['militia','mathematics'],95,['infantry','automation'],'Train fast, short-range Clockwork Guards from recovered designs.'),
 t('ancients','Ancient War Machines','lost',['ironsides','mathematics'],145,['engineering','armor'],'Walkers and Clockwork Guards absorb 1 more damage and gain 1 tactical move per AP.'),
 t('administration','AI Administration','lost',['civil-service','computing'],150,['command','growth'],'Remove administration costs and gain 1 training point in each developed town.'),
]
const improvements:Technology[]=[
 t('laser-1','Laser Musket Improvement I','military',['militia'],30,['infantry'],'Laser musketeers gain +1 attack power.'),
 t('laser-2','Laser Musket Improvement II','military',['laser-1'],55,['infantry'],'Laser musketeers ignore the long-range damage penalty.'),
 t('cavalry-drill','Cavalry Drive Tuning','engineering',['cavalry'],35,['mobility'],'Couriers gain 1 tactical movement tile per AP.'),
 t('artillery-ammunition','Artillery Ammunition I','military',['artillery'],40,['artillery'],'Arc artillery gains +1 attack power.'),
 t('artillery-deployment','Artillery Deployment Drills','military',['artillery'],45,['artillery','mobility'],'Arc artillery gains 1 tactical movement tile per AP.'),
 t('counter-battery','Counter-battery Optics','military',['artillery-ammunition'],60,['artillery'],'Arc artillery deals +2 damage against enemy artillery.'),
 t('fortifications','Sapper Fortification Training','engineering',['militia'],40,['engineering','armor'],'Sappers build full cover in one action.'),
 t('armor-1','Composite Armor Linings','engineering',['ironsides'],45,['armor'],'Armored companies gain 1 additional damage absorption. Total armor caps at 3.'),
 t('factory-1','Factory Efficiency I','industry',['steam'],35,['manufacturing'],'Each factory produces 5 additional materials per turn.'),
 t('medical-1','Trauma Care','military',['field-medicine'],35,['infantry','growth'],'Friendly settlements heal 1 extra HP per wounded unit each turn.')
].map(t=>({...t,kind:'improvement'}))
technologies.forEach(t=>t.kind='breakthrough')
technologies.push(...improvements)
export const technology=(id:string)=>technologies.find(t=>t.id===id)
export const legacyBranches=[['agriculture','metallurgy','steam','mass-production','automation'],['militia','professional','logistics','ironsides','autonomous'],['mathematics','chemistry','','computing','ai']]
export type Research={path?:Path;bank?:number;blueprints?:string[];revision?:number;saved?:string;completed:string[];offers:string[];seed:number;cycles:number;operationTurn:number;active?:{id:string;progress:number;total:number;cost:{materials:number;supplies:number;data:number;gold:number};delegated:boolean}}
export const hasTechnology=(s:State,id:string)=>!!s.research?.completed.includes(id)||legacyBranches.some((branch,i)=>branch.indexOf(id)>=0&&branch.indexOf(id)<s.realm.levels[i])
export function researchContext(s:State){const d=district(s);return {labs:d.labs,foundries:d.foundries,priority:s.council.scholar.priority}}
// Recovered designs stay available outside the three-card draw.
export const archives=['automata','ancients','administration','ai']
export const jointProjects=['walkers','mechanized','corps','metro','logistics','automation','automata','ancients','administration']
export const ready=(r:Research,t:Technology)=>!r.completed.includes(t.id)&&t.requires.every(id=>r.completed.includes(id))
export const upgradeChoices=(r:Research)=>technologies.filter(t=>t.kind==='improvement'&&ready(r,t)).map(t=>t.id)
export type BlueprintSource='lab'|'anomaly'|'camp'|'capital'
export function nextBlueprint(s:State,source:BlueprintSource){
 const r=s.research
 const remaining=archives.filter(id=>!r.completed.includes(id)&&!r.blueprints?.includes(id))
 if(!remaining.length)return
 const preferred={lab:'administration',camp:'automata',capital:'ai',anomaly:'ancients'}[source]
 return remaining.includes(preferred)?preferred:remaining[(s.seed>>>0)%remaining.length]
}
export function recoverBlueprint(s:State,source:BlueprintSource){
 const id=nextBlueprint(s,source)
 if(!id)return ''
 s.research.blueprints??=[]
 s.research.blueprints.push(id)
 return ' · Blueprint recovered · '+technology(id)!.name+' (Research → Lost Technology)'
}
export function eligible(r:Research){
 return technologies.filter(t=>t.kind==='breakthrough'&&!t.guaranteedTurn&&!archives.includes(t.id)&&ready(r,t))
}
export function discoveryWeight(r:Research,t:Technology,context:{labs:number;foundries:number;priority:string}){
 const history=r.completed.map(id=>technology(id)!),last=history.at(-1)
 const shared=history.filter(done=>done.tags.some(tag=>t.tags.includes(tag))).length
 const priority=context.priority==='extraction'?'industry':context.priority
 const facilityBonus=(t.discipline==='lost'?context.labs: t.discipline==='industry'||t.discipline==='engineering'?context.foundries:0)*3
 return 2+(jointProjects.includes(t.id)?8:0)+Math.min(12,shared*2)+(last?.tags.some(tag=>t.tags.includes(tag))?6:0)+(last&&t.requires.includes(last.id)?8:0)+(priority===t.discipline?12:0)+Math.min(12,facilityBonus)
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
export function initialResearch(s:State,completed:string[]=[]):Research{return drawResearch({revision:3,completed,offers:[],seed:(s.seed^0x52455345)>>>0,cycles:0,operationTurn:0},researchContext(s))}
export function researchChoices(s:State){
 const next=nextProject(s.research)
 const offered=s.research.offers
 const designs=(s.research.blueprints??[]).filter(id=>ready(s.research,technology(id)!))
 const guaranteed=technologies.filter(t=>t.guaranteedTurn&&s.turn>=t.guaranteedTurn&&!hasTechnology(s,t.id)).map(t=>t.id)
 return [...new Set([...(next?[next]:[]),...offered,...designs,...upgradeChoices(s.research),...guaranteed])]
}
export const researchRate=(s:State,delegated=s.research.active?.delegated??false)=>{
 const bonus=s.research.active&&s.research.active.id===nextProject(s.research)?pathBonus:0
 return Math.max(1,Math.floor(income(s).data*(delegated?1.25:1)))+bonus
}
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
 const a=n.research.active
 const spend=Math.min(a.total,n.research.bank??0)
 if(spend)n.research.bank!-=spend
 a.progress=spend
 const messages=[technology(id)!.name+' research commissioned.']
 finishDiscovery(n,messages)
 n.log=[...messages.reverse(),...n.log].slice(0,30)
 return n
}
export function cancelDiscovery(s:State):State{
 if(!s.research.active||s.battle)return s
 const n=structuredClone(s),a=n.research.active!
 n.stock.data+=a.cost.data;n.realm.gold+=a.cost.gold;delete n.research.active
 n.log=[`${technology(a.id)!.name} cancelled. Progress discarded.`,...n.log].slice(0,30);return n
}
export function advanceResearch(s:State,messages:string[],output=income(s).data){
 const a=s.research.active
 if(!a){
   if(s.research.completed.length<technologies.length)s.research.bank=(s.research.bank??0)+Math.max(0,output)
   return
 }
 const points=a.progress+researchRate(s,a.delegated)
 const bonus=Math.min(s.campaign.cachePoints,Math.max(0,a.total-points))
 s.campaign.cachePoints-=bonus
 a.progress=Math.min(a.total,points+bonus)
 finishDiscovery(s,messages)
}
function finishDiscovery(s:State,messages:string[]){
 const a=s.research.active
 if(!a||a.progress<a.total)return
 if(s.research.saved===a.id)delete s.research.saved
 s.research.completed.push(a.id);delete s.research.active
 if(s.research.completed.length===1)messages.push('Choose a specialization in Research.')
 if(a.id==='mathematics')decodeLaboratories(s,messages)
 if(a.id==='automation'&&s.city.development){
   s.city.development.staff=s.city.development.staff.filter(i=>planAt(s.city,cityPlans,i)[0]!=='Workshop')
 }
 messages.push(`${technology(a.id)!.name} discovered. ${technology(a.id)!.unlock}`)
 // Upgrading never rerolls or displaces a breakthrough.
 if(technology(a.id)!.kind!=='improvement')s.research=drawResearch(s.research,researchContext(s))
}
// Decode earlier restarts once at discovery. Later restarts pay out directly.
function decodeLaboratories(s:State,messages?:string[]){
 for(const tile of s.city.online){
   if(facility(tileById(tile,s)!)!=='Laboratory')continue
   const reward=recoverBlueprint(s,'lab')
   if(reward)messages?.push('Laboratory '+tile+reward)
 }
}
export function migrateResearch(s:State){
 if(!Array.isArray(s.realm.levels)||s.realm.levels.length!==3||!s.realm.levels.every(n=>Number.isInteger(n)&&n>=0&&n<=5))throw Error('Invalid legacy research levels.')
 const complete=new Set<string>();const add=(id:string)=>{if(complete.has(id))return;technology(id)!.requires.forEach(add);complete.add(id)}
 legacyBranches.forEach((branch,i)=>branch.slice(0,s.realm.levels[i]).filter(Boolean).forEach(add))
 // Previously usable systems remain available in old campaigns.
 for(const id of ['cavalry','artillery','ironsides','townships','roads','commerce','civil-service','mathematics','agriculture'])add(id)
 s.research=initialResearch(s,[...complete])
}
// Revision 2 prices are used only to verify and prorate in-flight projects.
const oldPoints:Record<string,number>={'metallurgy': 80, 'steam': 140, 'mass-production': 240, 'modular': 180, 'automation': 480, 'professional': 80, 'artillery': 140, 'combined-arms': 200, 'siegecraft': 260, 'field-medicine': 100, 'roads': 90, 'commerce': 180, 'civil-service': 120, 'frontier-charter': 180, 'relief': 240, 'ironsides': 120, 'terrain': 120, 'logistics': 160, 'bridges': 240, 'walkers': 480, 'chemistry': 100, 'electricity': 180, 'computing': 240, 'autonomous': 400, 'ai': 800, 'laser-1': 50, 'laser-2': 90, 'cavalry-drill': 50, 'artillery-ammunition': 60, 'artillery-deployment': 70, 'counter-battery': 110, 'fortifications': 60, 'armor-1': 70, 'factory-1': 60, 'medical-1': 60}
export function migrateCatalog(s:State){
 const r=s.research
 if(r&&Array.isArray(r.completed)&&Array.isArray(r.offers)){
   const offered=r.offers.includes('electricity')
   r.completed=r.completed.filter(id=>id!=='electricity')
   r.offers=r.offers.filter(id=>id!=='electricity')
   if(r.saved==='electricity'){delete r.saved;s.realm.gold+=saveCardCost}
   if(r.active?.id==='electricity'){
     const a=r.active
     if(!Number.isSafeInteger(a.progress)||a.progress<0||a.progress>=a.total||a.total>180)throw Error('Invalid progress')
     r.bank=(r.bank??0)+a.progress
     s.stock.data+=a.cost.data;s.realm.gold+=a.cost.gold
     delete r.active
   }
   if(r.revision===3&&(offered||'generators' in s)&&r.completed.every(id=>technology(id)))for(const t of eligible(r))if(r.offers.length<3&&!r.offers.includes(t.id))r.offers.push(t.id)
 }
 if(!r||r.revision===3)return
 if(r.revision!==undefined&&r.revision!==2&&r.revision!==1)throw Error('Unknown research revision')
 if(!Array.isArray(r.completed)||!Array.isArray(r.offers)||new Set(r.offers).size!==r.offers.length||
    [...r.completed,...r.offers].some(id=>!technology(id))||r.offers.some(id=>!ready(r,technology(id)!))||
    r.saved!==undefined&&!r.offers.includes(r.saved))throw Error('Invalid legacy research')
 const a=r.active
 if(a){
   const t=technology(a.id),old=oldPoints[a.id]??t?.points
   if(!t||!old||!Number.isSafeInteger(a.progress)||a.progress<0||a.progress>=a.total||
      ![old,Math.ceil(old*.95)].includes(a.total)||a.cost?.data!==0&&![old,Math.ceil(old*.95)].includes(a.cost?.data))throw Error('Invalid legacy project')
   if(!a.cost.data){
     const total=a.total===old?t.points:Math.ceil(t.points*.95)
     a.progress=Math.floor(a.progress*total/a.total)
     a.total=total
   }
 }
 // Grandfather an offered Recovered AI and credit permanent exploration records.
 if(r.offers.includes('ai'))r.blueprints=['ai']
 if(hasTechnology(s,'mathematics'))decodeLaboratories(s)
 for(const camp of Object.values(s.campaign.camps))if(camp.kind==='Automata'&&!camp.count)recoverBlueprint(s,'camp')
 for(const _ of s.realm.cities)recoverBlueprint(s,'capital')
 for(const _ of Object.keys(s.legacy?.sites??{}))recoverBlueprint(s,'anomaly')
 const pool=eligible(r).map(t=>t.id)
 r.offers=r.offers.filter(id=>pool.includes(id))
 if(r.saved&&!r.offers.includes(r.saved)){
   s.realm.gold+=saveCardCost
   delete r.saved
 }
 for(const id of pool)if(r.offers.length<3&&!r.offers.includes(id))r.offers.push(id)
 r.revision=3
}
export function validateResearch(s:State){
 const r=s.research,int=(x:unknown)=>Number.isSafeInteger(x)&&(x as number)>=0
 const ids=(a:unknown):a is string[]=>Array.isArray(a)&&new Set(a).size===a.length&&a.every(id=>typeof id==='string'&&technology(id))
 if(!r||!int(r.bank??0)||!ids(r.completed)||!ids(r.offers)||!int(r.seed)||r.seed>4294967295||!int(r.cycles)||!int(r.operationTurn)||r.operationTurn>s.turn||!r.completed.every(id=>technology(id)!.requires.every(req=>r.completed.includes(req)))||r.offers.length!==Math.min(3,eligible(r).length)||!r.offers.every(id=>eligible(r).some(t=>t.id===id)))throw Error('Invalid research catalog or offers.')
 if(r.path!==undefined&&(!pathKeys.includes(r.path)||!r.completed.length))throw Error('Invalid specialization.')
 if(r.blueprints!==undefined&&(!ids(r.blueprints)||r.blueprints.some(id=>!archives.includes(id))))throw Error('Invalid blueprints')
 if(r.saved!==undefined&&(!r.offers.includes(r.saved)||r.saved==='agriculture'))throw Error('Invalid saved discovery.')
 // Prepaid saves retain their original target and cancellation refund.
 const a=r.active
 const points=a&&technology(a.id)?.points
 if(a&&points){
  const focused=Math.ceil(points*.95)
  const prepaid=a.cost?.data
  if(prepaid===0){
   if(a.cost.gold!==0||a.total!==points&&(a.delegated||a.total!==focused))throw Error('Invalid research target.')
  }else if(![points,oldPoints[a.id]].includes(a.total)||prepaid!==a.total&&(a.delegated||prepaid!==Math.ceil(a.total*.95)))throw Error('Invalid prepaid research.')
 }
 if(a!==undefined&&(!a||typeof a!=='object'||!researchChoices(s).includes(a.id)||!int(a.progress)||a.progress>=a.total||typeof a.delegated!=='boolean'||!a.cost||!['materials','supplies','data','gold'].every(k=>int(a.cost[k as keyof typeof a.cost]))||a.cost.materials!==0||a.cost.supplies!==0||![0,10].includes(a.cost.gold)||s.jobs.some(j=>j.kind==='research')))throw Error('Invalid active research.')
}
export const tradeGold=(s:State)=>hasTechnology(s,'commerce')?25:10
export const operations={
 salvage:{tech:'metallurgy',name:'Reclaim alloy',cost:{data:20},benefit:'Gain 40 materials.'},
 synthesis:{tech:'chemistry',name:'Synthesize provisions',cost:{data:30},benefit:'Gain 50 food.'},
 recycling:{tech:'automation',name:'Automated provisioning',cost:{materials:40},benefit:'Gain 60 food.'},
 trade:{tech:null,name:'Export materials',cost:{materials:40},benefit:(s:State)=>'Gain '+tradeGold(s)+' gold.'},
 survey:{tech:'computing',name:'Drone survey',cost:{data:30},benefit:'Reveal five hexes around the Pioneer.'},
} as const
export function operationBenefit(s:State,key:keyof typeof operations){
 const {benefit}=operations[key]
 return typeof benefit==='function'?benefit(s):benefit
}
export function operationLimit(s:State){
 if(s.campaign.result)return 'Game over.'
 if(s.battle||s.incoming?.length)return 'Finish the battle first.'
 if(s.research.operationTurn===s.turn)return 'One research operation per turn.'
}
export function operationReason(s:State,key:keyof typeof operations){
 const {tech}=operations[key]
 if(tech&&!hasTechnology(s,tech))return 'Requires '+technology(tech)!.name+'.'
 const limit=operationLimit(s)
 if(limit)return limit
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
 if(key==='trade')n.realm.gold+=tradeGold(s)
 if(key==='survey'){const home=tileById(n.scout.tile,n)!;n.explored=[...new Set([...n.explored,...world(n).filter(t=>Math.max(Math.abs(t.q-home.q),Math.abs(t.r-home.r),Math.abs(t.q+t.r-home.q-home.r))<=5).map(t=>t.id)])]}
 n.log=[operations[key].name+': '+operationBenefit(s,key),...n.log].slice(0,30);return n
}
export const repairCapacity=(s:State)=>hasTechnology(s,'modular')?2:1
export const repairCost=20
export function refitCompany(s:State,id:number,mode:'light'|'heavy'|'walker'|'repair'){
 const a=s.realm.armies.find(a=>a.id===id)
 if(!a||s.campaign.result||s.battle||s.incoming?.length||a.spent||mode!=='repair'&&!([CAPITAL,...s.realm.cities].includes(a.tile)||s.realm.villages[a.tile]?.status==='Claimed'))return s
 if(mode==='heavy'&&!hasTechnology(s,'ironsides')||mode==='walker'&&(!hasTechnology(s,'walkers')||s.stock.materials<100||a.walker)||mode==='repair'&&s.stock.materials<repairCost)return s
 const n=structuredClone(s),unit=n.realm.armies.find(a=>a.id===id)!
 if(mode==='repair'){
   if(!healUnits(unit,{repair:repairCapacity(s)}).hp)return s
   n.stock.materials-=repairCost
 }
 else {unit.heavy=mode!=='light';unit.walker=mode==='walker';if(mode==='walker')n.stock.materials-=100}
 unit.spent=99 // Refit consumes this turn; normal march refresh restores movement.
 return n
}

// Only reference opportunities the player has already charted.
export function localOpportunity(s:State,id:string){
 const known=Object.entries(s.realm.villages).filter(([key])=>s.explored.includes(key))
 const town=known.find(([,v])=>v.status==='Claimed'&&v.level&&!v.road)?.[1]
 if(id==='roads'&&town)return 'A road to '+town.name+' would provide +25% food and materials after research.'
 if(id==='townships'){
   const place=known.find(([,v])=>v.status==='Claimed'&&!v.level)?.[1]
   if(place)return 'Once developed, '+place.name+' will train two infantry units per turn.'
 }
 if(id==='mathematics'){
   const online=district(s).labs
   if(online)return 'Your active labs will produce '+(online*7)+' more knowledge per turn before road bonuses.'
   const lab=s.explored.find(key=>!s.city.online.includes(key)&&facility(tileById(key,s)!)==='Laboratory')
   if(lab)return 'Restart the lab at '+lab+' for 60 gold and 120 materials.'
 }
 if(id==='cavalry'&&s.campaign.forces.some(f=>f.patrol))return 'Recruit fast Couriers at Ironhaven to pursue the roaming patrol.'
 if(id==='field-medicine'&&s.realm.armies.some(a=>a.wounds?.some(Boolean)))return 'Bring wounded units home to heal faster.'
}
