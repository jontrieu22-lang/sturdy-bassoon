// Local residents supply construction labor independently of staffed districts.
export const residentsPerPoint=60
export const populationWork=(population:number)=>Math.floor(population/residentsPerPoint)

// Plots are local to a settlement. Plan indices remain stable across old saves.
type Improvement={plot:number,level:number,work?:number,copyOf?:number,recovery?:number,towerHP?:number[]}
export type Development={floors?:number,queue?:number[],lots:Record<number,Improvement>,staff:number[]}
export type Site={development?:Development,progress:number[],active:number}
export type Plan=readonly [string,number,string]
export const emptyDevelopment=():Development=>({lots:{},staff:[]})
export const capitalPlots=[0,1,2,3,4,5,6]
export const townPlots=[0,2,5,6]
// Upper projects follow the original plans so ground plots keep their save IDs.
export const legacyDeckCost={gold:60,materials:180,production:48}
export function expansionCost(floors:number){
 return {gold:180+90*(floors-1),materials:600+300*(floors-1),production:120+60*(floors-1)}
}
export const deckCost=expansionCost(1)
export const centerPlot=capitalPlots.length
const stride=centerPlot+1
export const floorOf=(plot:number)=>Math.floor((plot+1)/stride)
export const streetPlot=(plot:number)=>plot%stride
export const isCenter=(plot:number)=>streetPlot(plot)===centerPlot
export const upperPlot=(plot:number)=>stride+plot
export const upperFloor=(ground:number[],floor=1)=>[floor*stride-1,...ground.map(p=>floor*stride+p)]
// Saves with no floor count may have an old 48-work order, paid at the original price.
export const floorCount=(c:Site,deck:number)=>c.development?.floors??(c.progress[deck]===legacyDeckCost.production?2:1)
export function cityFloors(c:Site,ground:number[]){
 const count=floorCount(c,ground.length)
 return Array.from({length:count},(_,k)=>k?upperFloor(ground,k):ground)
}
export const deckPlan:Plan=['Upper deck',legacyDeckCost.production,'Opens a central industry and another ring of street plots.']
export const upperPlans:readonly Plan[]=[
 ['Glasshouse',36,'+16 food per turn'],
 ['Steelworks',46,'+12 materials and +2 production per turn'],
 ['Observatory',44,'+10 knowledge per turn'],
 ['Sky market',48,'+6 gold per turn']
]
// Preserve the first project ID of each type on each floor for existing saves.
export const ringStart=(deck:number)=>deck+1+upperPlans.length
export const catalog=(base:readonly Plan[])=>[...base,deckPlan,...upperPlans,...base]
// Extra projects use a separate ID per plot, beyond the legacy catalog.
// The lot keeps the recipe, while progress, crews and queue entries use the ID.
export const copyStart=(deck:number)=>ringStart(deck)+deck
// Shared recipes outside the legacy catalogs always use plot-based project IDs.
// Skip the reserved recipe ID even on very tall cities.
export const watchtower=100
function copyIndex(deck:number,plot:number){
 const id=copyStart(deck)+plot
 return id>=watchtower?id+1:id
}
export const towerMaterials=100,towerUpkeep=2,guardTurns=2
export const towerMax=(level:number)=>10+2*(level-1)
export const repairPerHP=5
const towerPlan:Plan=['Watchtower',40,'2 fixed towers · Musketeer fire with +1 range · '+towerUpkeep+' gold upkeep per turn']
export const recipe=(c:Site,i:number)=>c.development?.lots[i]?.copyOf??i
export function planAt(c:Site,plans:readonly Plan[],i:number):Plan{
 if(plans[i]===deckPlan&&c.development?.floors){
   const floors=c.development.floors
   return ['City level '+(floors+1),expansionCost(floors).production,deckPlan[2]]
 }
 const plan=recipe(c,i)
 return plan===watchtower?towerPlan:plans[plan]
}
export function buildingType(c:Site,i:number,deck:number){
 const plan=recipe(c,i)
 return plan!==watchtower&&plan>=ringStart(deck)?plan-ringStart(deck):plan
}
// A plot owns two separate structures. Old guard recovery timers finish
// normally until that plot first takes part in a fixed-tower defense.
export function watchtowers(c?:Site){
 return Object.entries(c?.development?.lots??{}).flatMap(([key,lot])=>{
   if(lot.copyOf!==watchtower||!lot.level)return []
   const max=towerMax(lot.level),turns=lot.recovery??0
   const legacyReady=lot.level+1-Math.ceil(turns/guardTurns)
   const hp=lot.towerHP??[legacyReady>0?max:0,legacyReady>1?max:0]
   return [{lot,source:-2-lot.plot,hp,max,ready:hp.filter(Boolean).length,next:turns?(turns-1)%guardTurns+1:0,key:Number(key)}]
 })
}
export function recoverGuards(c?:Site){
 for(const {lot} of watchtowers(c)){
   if(!lot.recovery)continue
   lot.recovery--
   if(!lot.recovery)delete lot.recovery
 }
}
export function buildingCount(c:Site,base:readonly Plan[],type:number){
 if(type===watchtower)return watchtowers(c).length
 return c.progress.filter((work,i)=>work>=base[type][1]&&buildingType(c,i,base.length)===type).length
}
// Limit the silhouette on the world map so the tallest city fits its tile.
export function visibleDecks(city:Site|undefined,capital:boolean){
 return city?Math.min(3,floorCount(city,capital?capitalPlots.length:townPlots.length)-1):0
}
export const upgradeCosts=[{gold:35,materials:100,production:36},{gold:75,materials:240,production:64}]
export const districts=[
 {name:'North bank',bonus:'food',amount:4},
 {name:'High street',bonus:'gold',amount:1},
 {name:'Railhead',bonus:'materials',amount:4},
 {name:'Orchard',bonus:'food',amount:4},
 {name:'Signal hill',bonus:'knowledge',amount:3},
 {name:'Quayside',bonus:'gold',amount:1},
 {name:'Coal yard',bonus:'materials',amount:4},
 {name:'Upper center',bonus:'knowledge',amount:4}
] as const
export const bonusNames=['food','materials','production','knowledge','gold','training'] as const
type Yield=Record<typeof bonusNames[number],number>
const rates:Record<string,Partial<Yield>>={
 Granary:{food:16},Workshop:{materials:12,production:2},Archive:{knowledge:8},
 'Survey office':{knowledge:5,production:2},Exchange:{gold:4},'Trading Post':{gold:3},
 Barracks:{training:1},Glasshouse:{food:16},Steelworks:{materials:12,production:2},
 Observatory:{knowledge:10},'Sky market':{gold:6}
}
// Street-level base yields live in district(), income(), ledger() and localEconomy().
// Further copies contribute the same base yield plus their own crews and upgrades.
const capitalYield:Record<string,Partial<Yield>>={
 Granary:{food:20},Workshop:{production:4,materials:10},Archive:{knowledge:12},
 'Survey office':{},Exchange:{gold:10},'Trading Post':{gold:5},Barracks:{training:1}
}
const townYield:Record<string,Partial<Yield>>={
 Granary:{food:12},Workshop:{production:3,materials:8},Archive:{knowledge:8},Exchange:{gold:10}
}
export function bonusText(name:string){
 return Object.entries(rates[name]).map(([k,n])=>'+'+n+' '+k).join(' · ')
}
export function levelAt(c:Site,plans:readonly Plan[],i:number){
 return c.progress[i]>=planAt(c,plans,i)?.[1]?c.development?.lots[i]?.level||1:0
}
export function plotLayout(c:Site,plots:number[]){
 const layout=plots.map(()=>-1)
 for(const [key,lot] of Object.entries(c.development?.lots??{})){
   const slot=plots.indexOf(lot.plot)
   if(slot>=0)layout[slot]=Number(key)
 }
 // Include buildings commissioned by older versions, including paused construction.
 c.progress.slice(0,plots.filter(p=>p<centerPlot).length).forEach((n,i)=>{
   if((n>0||c.active===i)&&!layout.includes(i)){
     const slot=layout.findIndex((key,j)=>key===-1&&plots[j]<centerPlot)
     if(slot<0)throw Error('Invalid street capacity')
     layout[slot]=i
   }
 })
 return layout
}
export function reservePlot(c:Site,plots:number[],plan:number,deck:number,plot?:number){
 const layout=plotLayout(c,plots)
 const existing=layout.indexOf(plan)
 if(existing>=0&&(plot===undefined||plots[existing]===plot))return plan
 const slot=plot===undefined?layout.indexOf(-1):plots.indexOf(plot)
 if(layout[slot]!==-1)return
 const parcel=plots[slot],dev=c.development??=emptyDevelopment()
 if(existing<0&&plan!==watchtower&&floorOf(parcel)<2){
   dev.lots[plan]={plot:parcel,level:0}
   return plan
 }
 const i=copyIndex(deck,parcel)
 while(c.progress.length<=i)c.progress.push(0)
 dev.lots[i]={plot:parcel,level:0,copyOf:buildingType(c,plan,deck)}
 return i
}
export function output(c:Site,plans:readonly Plan[],workers:number,automated=false){
 let workshopCrews=0
 const extra:Yield={food:0,materials:0,production:0,knowledge:0,gold:0,training:0}
 const staff=c.development?.staff.slice(0,workers)??[]
 for(const [key,lot] of Object.entries(c.development?.lots??{})){
   const i=Number(key),level=levelAt(c,plans,i)
   if(!level||lot.copyOf===watchtower)continue
   const name=planAt(c,plans,i)[0],rate=rates[name]
   const assigned=automated&&name==='Workshop'?level:staff.filter(j=>j===i).length
   if(name==='Workshop')workshopCrews+=assigned
   for(const k of bonusNames)extra[k]+=(rate[k]??0)*(level-1+assigned+Number(isCenter(lot.plot)))
   if(!isCenter(lot.plot)&&(lot.plot>centerPlot||lot.copyOf!==undefined)){
     const base=(plans.length===copyStart(capitalPlots.length)?capitalYield:townYield)[name]
     for(const k of bonusNames)extra[k]+=base[k]??0
   }
   const district=districts[streetPlot(lot.plot)]
   if(assigned)extra[district.bonus]+=district.amount
 }
 return {...extra,staff,workshopCrews}
}
export function workOrder(c:Site,plans:readonly Plan[],i:number){
 const level=levelAt(c,plans,i)
 const cost=upgradeCosts[level-1]
 const work=c.development?.lots[i]?.work
 return {level,total:level?cost?.production??0:planAt(c,plans,i)[1],done:level?work??0:c.progress[i],paid:work!==undefined}
}
// The active project stays in its original save field. Only waiting projects
// are stored in the queue, so old active and paused sites retain their work.
export function buildQueue(c:Site){
 return c.active<0?[]:[c.active,...(c.development?.queue??[])]
}
export function queueBuilding(c:Site,i:number){
 if(c.active<0)c.active=i
 else {
   const dev=c.development??=emptyDevelopment()
   const pending=dev.queue??=[]
   pending.push(i)
 }
}
export function advanceConstruction(c:Site,plans:readonly Plan[],production:number){
 const finished:{index:number,name:string}[]=[]
 while(c.active>=0&&production>0){
   const i=c.active
   const {level,total,done}=workOrder(c,plans,i)
   const used=Math.min(production,total-done)
   const work=done+used
   production-=used
   if(level){
     const lot=c.development!.lots[i]
     if(work<total)lot.work=work
     else {
       if(lot.towerHP)lot.towerHP=lot.towerHP.map(hp=>hp?hp+towerMax(level+1)-towerMax(level):0)
       lot.level++
       delete lot.work
     }
   }else{
     c.progress[i]=work
     if(work===total&&c.development?.lots[i])c.development.lots[i].level=1
   }
   if(work!==total)break
   finished.push({index:i,name:planAt(c,plans,i)[0]+(level?' level '+(level+1):'')})
   // Reuse the expansion slot. Its progress only tracks the current order.
   if(plans[i]===deckPlan&&c.development?.floors){
     c.development.floors++
     c.progress[i]=0
   }
   c.active=c.development?.queue?.shift()??-1
 }
 return finished
}
// Migrate the original three-platform deck once. Keep its middle industry
// (or the first occupied platform), converting the others to their local peers.
function migratePlatforms(c:Site,base:readonly Plan[],ground:number[]){
 const deck=base.length,first=ringStart(deck),dev=c.development!
 if(c.progress.length!==first)return
 c.progress.push(...base.map(()=>0))
 const entries=Object.entries(dev.lots).filter(([key])=>Number(key)>deck)
   .sort(([,a],[,b])=>Math.abs(a.plot-8)-Math.abs(b.plot-8)||a.plot-b.plot)
 const oldPlots=new Set<number>()
 for(const [key,lot] of entries){
   const i=Number(key)
   if(!Number.isInteger(i)||i>=first||![7,8,9].includes(lot.plot)||oldPlots.has(lot.plot))throw Error('Invalid legacy platform')
   oldPlots.add(lot.plot)
 }
 entries.forEach(([key,lot],position)=>{
   if(!position){lot.plot=centerPlot;return}
   const i=Number(key),kind=i-deck-1
   const j=base.findIndex(p=>p[0]===['Granary','Workshop','Archive','Exchange'][kind])
   const next=first+j
   dev.lots[next]={...lot,plot:upperPlot(ground[lot.plot===7?0:ground.length-1])}
   delete dev.lots[i]
   c.progress[next]=Math.floor(c.progress[i]*base[j][1]/upperPlans[kind][1])
   c.progress[i]=0
   if(c.active===i)c.active=next
   if(dev.queue)dev.queue=dev.queue.map(n=>n===i?next:n)
   dev.staff=dev.staff.map(n=>n===i?next:n)
 })
}
export function validateDevelopment(c:Site,base:readonly Plan[],ground:number[]){
 if(!Array.isArray(c.progress))throw Error('Invalid construction progress')
 const dev=c.development??=emptyDevelopment()
 if(!dev.lots||typeof dev.lots!=='object'||Array.isArray(dev.lots)||!Array.isArray(dev.staff))throw Error('Invalid town layout')
 migratePlatforms(c,base,ground)
 const deck=base.length,plans=catalog(base)
 const length=c.progress.length,count=floorCount(c,deck)
 // Every floor below the top must have buildings. Bound the count before allocating.
 if(!Number.isSafeInteger(count)||count<1||count>length||dev.floors===null)throw Error('Invalid city height')
 const raised=count>1,raising=buildQueue(c).includes(deck)
 const floors=cityFloors(c,ground),plots=floors.flat()
 if(length===deck?raised||raising:length<plans.length||length>copyIndex(deck,plots[plots.length-1])+1)throw Error('Invalid construction progress')
 const used=new Set<number>()
 for(const [key,lot] of Object.entries(dev.lots)){
   const i=Number(key)
   if(!Number.isInteger(i)||String(i)!==key||i<0||i>=length||i===deck||!lot||!plots.includes(lot.plot)||used.has(lot.plot))throw Error('Invalid building plot')
   if(i>=plans.length){
     const kind=lot.copyOf!
     const allowed=isCenter(lot.plot)?floorOf(lot.plot)>1&&kind>deck&&kind<ringStart(deck):kind===watchtower||!!base[kind]
     if(i!==copyIndex(deck,lot.plot)||!Number.isInteger(kind)||!allowed)throw Error('Invalid building copy')
   }else if(floorOf(lot.plot)>1||lot.copyOf!==undefined||(i>deck)!==(lot.plot>=centerPlot)||(i>=ringStart(deck))!==(lot.plot>centerPlot))throw Error('Invalid building floor')
   if(!Number.isInteger(lot.level)||lot.level<0||lot.level>3||!!lot.level!==(c.progress[i]>=planAt(c,plans,i)[1])||
      (lot.work!==undefined&&(!upgradeCosts[lot.level-1]||!Number.isInteger(lot.work)||lot.work<0||lot.work>=upgradeCosts[lot.level-1].production)))throw Error('Invalid building')
   if(lot.recovery!==undefined&&(lot.copyOf!==watchtower||!lot.level||!Number.isInteger(lot.recovery)||
      lot.recovery<1||lot.recovery>(lot.level+1)*guardTurns))throw Error('Invalid tower recovery')
   if(lot.towerHP!==undefined&&(lot.copyOf!==watchtower||!lot.level||lot.recovery!==undefined||
      !Array.isArray(lot.towerHP)||lot.towerHP.length!==2||lot.towerHP.some(hp=>!Number.isInteger(hp)||hp<0||hp>towerMax(lot.level))))throw Error('Invalid tower health')
   used.add(lot.plot)
 }
 if(!c.progress.every((v,i)=>Number.isSafeInteger(v)&&v>=0&&(v===0||
   (i<=deck||dev.lots[i])&&v<=planAt(c,plans,i)[1])))throw Error('Invalid construction progress')
 if(dev.staff.some(i=>!Number.isInteger(i)||!dev.lots[i]||dev.lots[i].copyOf===watchtower||dev.staff.filter(j=>j===i).length>dev.lots[i].level))throw Error('Invalid staffing')
 const waiting=dev.queue??[]
 const layout=plotLayout(c,ground)
 // Pin a pre-plot active site before any change of priority.
 if(c.active>=0&&c.active<deck&&!dev.lots[c.active]&&!levelAt(c,plans,c.active)){
   const slot=layout.indexOf(c.active)
   if(slot>=0)dev.lots[c.active]={plot:ground[slot],level:0}
 }
 if(!Array.isArray(waiting)||waiting.length&&c.active<0||!Number.isInteger(c.active)||c.active< -1||
    waiting.some(i=>!Number.isInteger(i)||i!==deck&&!dev.lots[i])||new Set(buildQueue(c)).size!==buildQueue(c).length||
    buildQueue(c).some(i=>i<0||i>=length||!planAt(c,plans,i)||levelAt(c,plans,i)&&dev.lots[i]?.work===undefined))throw Error('Invalid construction queue')
 if(!raising&&c.progress[deck]&&(!raised||dev.floors!==undefined))throw Error('Invalid upper deck progress')
 const required=floors.slice(0,raising?count:count-1).flat()
 if(plotLayout(c,required).some(i=>i<0||!levelAt(c,plans,i)))throw Error('Unfinished floor')
}
