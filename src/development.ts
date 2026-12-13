// Local residents supply construction labor independently of staffed districts.
export const residentsPerPoint=60
export const populationWork=(population:number)=>Math.floor(population/residentsPerPoint)

// Plots are local to a settlement. Plan indices remain stable across old saves.
type Improvement={plot:number,level:number,work?:number}
export type Development={queue?:number[],lots:Record<number,Improvement>,staff:number[]}
export type Site={development?:Development,progress:number[],active:number}
export type Plan=readonly [string,number,string]
export const emptyDevelopment=():Development=>({lots:{},staff:[]})
export const capitalPlots=[0,1,2,3,4,5,6]
export const townPlots=[0,2,5,6]
// Upper projects follow the original plans so ground plots keep their save IDs.
export const deckCost={gold:60,materials:180,production:48}
export const centerPlot=capitalPlots.length
export const upperPlot=(plot:number)=>centerPlot+1+plot
export const upperFloor=(ground:number[])=>[centerPlot,...ground.map(upperPlot)]
export const streetPlot=(plot:number)=>plot>centerPlot?plot-centerPlot-1:plot
export const deckPlan:Plan=['Upper deck',deckCost.production,'Opens a central industry and another ring of street plots.']
export const upperPlans:readonly Plan[]=[
 ['Glasshouse',36,'+16 food per turn'],
 ['Steelworks',46,'+12 materials and +2 production per turn'],
 ['Observatory',44,'+10 knowledge per turn'],
 ['Sky market',48,'+6 gold per turn']
]
// Keep the existing four industry IDs. Regular buildings have one ID per floor.
export const ringStart=(deck:number)=>deck+1+upperPlans.length
export const catalog=(base:readonly Plan[])=>[...base,deckPlan,...upperPlans,...base.map(([name,cost,benefit]):Plan=>[
 name,cost,name==='Survey office'?'Third ring of territory and +1 Pioneer move per turn':
 name==='Barracks'?'+1 training point in Ironhaven. The recruitment discount applies once.':benefit
])]
export const hasDeck=(c:Site,base:number)=>c.progress[base]===deckCost.production
export function elevated(city:Site|undefined,capital:boolean){
 return !!city&&hasDeck(city,capital?capitalPlots.length:townPlots.length)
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
// Each second copy contributes the same base yield plus its own crews and upgrades.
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
 return c.progress[i]>=plans[i][1]?c.development?.lots[i]?.level||1:0
}
export function plotLayout(c:Site,plots:number[]){
 const layout=plots.map(()=>-1)
 for(const [key,lot] of Object.entries(c.development?.lots??{})){
   const slot=plots.indexOf(lot.plot)
   if(slot>=0)layout[slot]=Number(key)
 }
 // Include buildings commissioned by older versions, including paused construction.
 c.progress.slice(0,plots.filter(p=>p<centerPlot).length).forEach((n,i)=>{
   if((n>0||c.active===i)&&!layout.includes(i))layout[layout.indexOf(-1)]=i
 })
 return layout
}
export function reservePlot(c:Site,plots:number[],i:number,plot?:number){
 const layout=plotLayout(c,plots)
 if(layout.includes(i))return plot===undefined||plots[layout.indexOf(i)]===plot
 const slot=plot===undefined?layout.indexOf(-1):plots.indexOf(plot)
 if(layout[slot]!==-1)return false
 const dev=c.development??=emptyDevelopment()
 dev.lots[i]={plot:plots[slot],level:0}
 return true
}
export function output(c:Site,plans:readonly Plan[],workers:number){
 const extra:Yield={food:0,materials:0,production:0,knowledge:0,gold:0,training:0}
 const staff=c.development?.staff.slice(0,workers)??[]
 for(const [key,lot] of Object.entries(c.development?.lots??{})){
   const i=Number(key),level=levelAt(c,plans,i)
   if(!level)continue
   const assigned=staff.filter(j=>j===i).length
   const rate=rates[plans[i][0]]
   for(const k of bonusNames)extra[k]+=(rate[k]??0)*(level-1+assigned+Number(lot.plot===centerPlot))
   if(lot.plot>centerPlot){
     const base=(plans.length===ringStart(capitalPlots.length)+capitalPlots.length?capitalYield:townYield)[plans[i][0]]
     for(const k of bonusNames)extra[k]+=base[k]??0
   }
   const district=districts[streetPlot(lot.plot)]
   if(assigned)extra[district.bonus]+=district.amount
 }
 return {...extra,staff}
}
export function workOrder(c:Site,plans:readonly Plan[],i:number){
 const level=levelAt(c,plans,i)
 const cost=upgradeCosts[level-1]
 const work=c.development?.lots[i]?.work
 return {level,total:level?cost?.production??0:plans[i][1],done:level?work??0:c.progress[i],paid:work!==undefined}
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
     else {lot.level++;delete lot.work}
   }else{
     c.progress[i]=work
     if(work===total&&c.development?.lots[i])c.development.lots[i].level=1
   }
   if(work!==total)break
   finished.push({index:i,name:plans[i][0]+(level?' level '+(level+1):'')})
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
 const deck=base.length,plans=catalog(base),extended=c.progress.length===plans.length
 const plots=hasDeck(c,deck)?[...ground,...upperFloor(ground)]:ground
 if((!extended&&c.progress.length!==deck)||
    !c.progress.every((v,i)=>Number.isSafeInteger(v)&&v>=0&&v<=plans[i][1]))throw Error('Invalid construction progress')

 const used=new Set<number>()
 for(const [key,lot] of Object.entries(dev.lots)){
   const i=Number(key)
   if(!Number.isInteger(i)||String(i)!==key||!plans[i]||i===deck||!lot||!plots.includes(lot.plot)||used.has(lot.plot)||
      (i>deck)!==(lot.plot>=centerPlot)||(i>=ringStart(deck))!==(lot.plot>centerPlot)||
      !Number.isInteger(lot.level)||lot.level<0||lot.level>3||!!lot.level!==(c.progress[i]>=plans[i][1])||
      (lot.work!==undefined&&(!upgradeCosts[lot.level-1]||!Number.isInteger(lot.work)||lot.work<0||lot.work>=upgradeCosts[lot.level-1].production)))throw Error('Invalid building')
   used.add(lot.plot)
 }
 if(dev.staff.some(i=>!Number.isInteger(i)||!dev.lots[i]||dev.staff.filter(j=>j===i).length>dev.lots[i].level))throw Error('Invalid staffing')
 const waiting=dev.queue??[]
 // A pre-plot save can have an active site with no explicit lot. Pin it
 // before a change of priority could otherwise move the scaffold.
 if(c.active>=0&&c.active<deck&&plans[c.active]&&!dev.lots[c.active]&&!levelAt(c,plans,c.active)){
   const slot=plotLayout(c,plots).indexOf(c.active)
   if(slot>=0)dev.lots[c.active]={plot:plots[slot],level:0}
 }
 if(!Array.isArray(waiting)||waiting.length&&c.active<0||!Number.isInteger(c.active)||c.active< -1||
    waiting.some(i=>!Number.isInteger(i)||i!==deck&&!dev.lots[i])||new Set(buildQueue(c)).size!==buildQueue(c).length||
    buildQueue(c).some(i=>!plans[i]||i>=c.progress.length||i>deck&&!dev.lots[i]||levelAt(c,plans,i)&&dev.lots[i]?.work===undefined))throw Error('Invalid construction queue')
 if(extended&&(!base.every(([,cost],i)=>c.progress[i]===cost)||
   (!hasDeck(c,deck)&&!buildQueue(c).includes(deck))||
   c.progress.some((v,i)=>i>deck&&v>0&&!dev.lots[i])))throw Error('Invalid upper deck')

}
