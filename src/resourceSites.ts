import {forceAt,roadBonus} from './campaign'
import {CAPITAL,checkpointBuilder,distance,facility,influence,rivalLand,tileById,world,type Resource,type State,type Tile} from './game'
import {bearing,reachableLand} from './legacy'
import {seededRandom} from './random'
import {hasTechnology} from './research'
import {speed} from './realm'

export const improvements={materials:'Mine',supplies:'Farmstead',data:'Data collector'}
export const resourceLabels={materials:'materials',supplies:'food',data:'knowledge',gold:'gold',production:'production'}
export const siteTypes={
 materials:{name:'Alloy mine',base:12},
 supplies:{name:'Farmstead',base:16},
 gold:{name:'Gold mine',base:4},
 data:{name:'Research station',base:8}
}
export type SiteKind=keyof typeof siteTypes
export const siteKinds=Object.keys(siteTypes) as SiteKind[]
export const claimPrice=15
export const developmentPrice=120

// Give a bearing without revealing any tiles, forces or exact coordinates in fog.
export function goldLead(s:State){
 const home=tileById(CAPITAL,s)!
 const mines=Object.keys(s.resourceSites).filter(id=>s.resourceSites[id]==='gold'&&!s.claims.includes(id)&&!s.realm.frontier[id])
 const seen=new Set(s.explored)
 if(mines.some(id=>seen.has(id)))return 'A neutral Gold mine is charted. Claim it for '+claimPrice+' gold to earn +'+siteTypes.gold.base+' per turn.'
 const nearest=mines.map(id=>tileById(id,s)!).sort((a,b)=>distance(a,home)-distance(b,home))[0]
 if(nearest)return 'Prospectors report a Gold mine '+bearing(home,nearest)+' of Ironhaven. Send a Pioneer to survey it.'
}

// Lay out ready-built sites after settlements and expeditions. Never move a site
// when a save is reloaded or a cache disappears. Raw plots remain local to towns.
export function seedResourceSites(s:State){
 const land=reachableLand(s),home=tileById(CAPITAL,s)!,rng=seededRandom(s.seed^0x6e31f)
 const used=new Set([...s.outposts,...s.extractors,...s.jobs.map(j=>j.tile),...s.city.online,...Object.keys(s.city.land)])
 const options=world(s).filter(t=>land.has(t.id)&&t.terrain==='waste'&&!used.has(t.id)&&!t.name&&!rivalLand(s,t)&&
   !s.campaign.sites[t.id]&&!s.legacy?.sites[t.id]&&!s.campaign.camps[t.id]&&!forceAt(s,t.id)&&distance(t,home)>=2)
   .map(t=>({t,d:distance(t,home),order:rng()})).sort((a,b)=>a.order-b.order)
 const placed:Tile[]=[]
 function place(t:Tile,kind:SiteKind){
   s.resourceSites[t.id]=kind
   placed.push(t)
 }
 // The first mine is walkable on turn one. The other three reward exploration.
 for(const [i,kind] of siteKinds.entries()){
   const terrainRank=(t:Tile)=>t.resource===kind?0:t.resource?2:1
   const pick=options.filter(({t,d})=>d>=2+i&&d<=7&&(terrainRank(t)<2||i===0&&d===2)&&
     placed.every(p=>distance(p,t)>=3)).sort((a,b)=>a.d-b.d||terrainRank(a.t)-terrainRank(b.t))[0]
   if(pick)place(pick.t,kind)
 }
 for(const {t,d} of options){
   if(d<5||placed.some(p=>distance(p,t)<4))continue
   place(t,t.resource??siteKinds[Math.floor(rng()*siteKinds.length)])
 }
}

export function siteDefenders(s:State,id:string){
 if(s.campaign.forces.some(f=>f.patrol&&f.goal===id))return 'Clear the Automata patrol first.'
 if(forceAt(s,id)||s.campaign.camps[id]||s.realm.villages[id])return 'Clear the defenders first.'
}

export function claimReason(s:State,id:string){
 const t=tileById(id,s)
 if(!t||!s.explored.includes(id)||!s.resourceSites[id])return 'Choose a charted resource site.'
 if(s.battle||s.incoming?.length||s.campaign.result)return 'Finish the current encounter first.'
 if(s.claims.includes(id))return 'Already operating.'
 const blocked=siteDefenders(s,id)
 if(blocked)return blocked
 const rival=s.realm.frontier[id]
 if(rival){
   if(s.campaign.rivals.find(r=>r.home===rival)?.pact)return 'Protected by a truce.'
   if(!occupier(s,id))return 'Move a company here with movement left to seize this site.'
 }else if(rivalLand(s,t))return 'This site belongs to a rival.'
 else if(!influence(s,t)&&!checkpointBuilder(s,id))return 'Move a Pioneer or a company with Sappers onto this site.'
 if(s.realm.gold<claimPrice)return 'Requires '+claimPrice+' gold.'
}
function occupier(s:State,id:string){
 return s.realm.armies.find(a=>a.count>0&&a.tile===id&&a.spent<speed(s,a))
}

export function claimSite(s:State,id:string):State{
 if(claimReason(s,id))return s
 const n=structuredClone(s),seizing=!!n.realm.frontier[id]
 if(seizing){
   const army=occupier(n,id)!
   army.spent=speed(n,army)
   delete n.realm.frontier[id]
 }
 n.realm.gold-=claimPrice
 n.claims.push(id)
 n.log=[siteTypes[n.resourceSites[id]].name+(seizing?' seized':' claimed')+' at '+id+' · −'+claimPrice+' gold.',...n.log].slice(0,30)
 return n
}

export function openPlot(s:State,t:Tile){
 if(t.terrain!=='waste'||t.resource||t.name||!s.explored.includes(t.id)||!influence(s,t)||
    s.resourceSites[t.id]||s.realm.villages[t.id]||s.campaign.camps[t.id]||s.campaign.sites[t.id]||
    s.legacy?.sites[t.id]||s.outposts.includes(t.id)||s.jobs.some(j=>j.tile===t.id)||forceAt(s,t.id))return false
 return [CAPITAL,...s.realm.cities,...Object.keys(s.realm.villages).filter(key=>{
   const v=s.realm.villages[key]
   return v.level&&v.status==='Claimed'
 })].some(key=>distance(tileById(key,s)!,t)===1)
}
export function developPlot(s:State,id:string,kind:SiteKind){
 const t=tileById(id,s)
 if(!t||s.battle||s.incoming?.length||s.campaign.result||!Object.hasOwn(siteTypes,kind)||!openPlot(s,t)||
    !hasTechnology(s,'roads')||s.stock.materials<developmentPrice)return s
 const n=structuredClone(s)
 n.stock.materials-=developmentPrice
 n.resourceSites[id]=kind
 n.claims.push(id)
 n.log=[siteTypes[kind].name+' built at '+id+' · −'+developmentPrice+' materials.',...n.log].slice(0,30)
 return n
}

export const extractionRate=(s:State)=>15+10*s.tech
export const facilityRate=(s:State,kind:'Laboratory'|'Foundry')=>kind==='Foundry'?5:hasTechnology(s,'mathematics')?15:8
export const roadPercent=(s:State)=>hasTechnology(s,'roads')?25:10
// Pay whole resources. Even a small gold mine should benefit from its first road.
export const roadIncrease=(s:State,base:number)=>base>0?Math.max(1,Math.round(base*roadPercent(s)/100)):0

// A road crossing the site counts too. Cutting it only removes the bonus.
export function siteRate(s:State,id:string,base:number){
 return base+(roadBonus(s,id)?roadIncrease(s,base):0)
}
export function claimIncome(s:State){
 const income={materials:0,supplies:0,gold:0,data:0}
 for(const id of s.claims){
   const kind=s.resourceSites[id]
   if(kind&&!forceAt(s,id)?.occupation)income[kind]+=siteRate(s,id,siteTypes[kind].base)
 }
 return income
}

export function siteProduction(s:State,id:string){
 const t=tileById(id,s)!,kind=facility(t),poi=s.resourceSites[id]
 const lines:{name:string,resource:SiteKind|'production',base:number}[]=[]
 if(poi&&s.claims.includes(id))lines.push({...siteTypes[poi],resource:poi})
 if(t.resource&&s.extractors.includes(id))lines.push({name:improvements[t.resource],resource:t.resource,base:extractionRate(s)})
 if(kind&&s.city.online.includes(id))lines.push({name:kind,resource:kind==='Laboratory'?'data':'production',base:facilityRate(s,kind)})
 return lines
}
