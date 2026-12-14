import {CAPITAL,distance,tileById,visibleTiles,type State} from './game'
import {factionAt,siegeLimit} from './provinces'
import type {Rival} from './rivalIndustry'
import {forceStrength,ownerName,removeForce,survivingForce,truce,type Force} from './campaign'
import {remember} from './legacy'
import {seededRandom} from './random'

const range=(s:State,a:string,b:string)=>distance(tileById(a,s)!,tileById(b,s)!)
const active=(s:State,r:Rival)=>!r.overlord&&!s.realm.cities.includes(r.home)
export const holdings=(s:State,home:string)=>Object.values(s.realm.villages).filter(v=>v.patron===home).length+
  2*s.campaign.rivals.filter(r=>r.overlord===home).length
export function leadingEmpire(s:State){
 const ranking=s.campaign.rivals.filter(r=>active(s,r)).map(r=>({home:r.home,score:holdings(s,r.home)}))
   .sort((a,b)=>b.score-a.score)
 const [first,second]=ranking
 return first&&first.score>=2&&first.score>(second?.score??0)?first.home:undefined
}

// Only a weaker empire will join a coalition. The normal eight-turn treaty
// pays for the expedition and protects Ironhaven while its ally is marching.
export function coalition(s:State,home:string){
 const target=leadingEmpire(s)
 if(!s.rivalWars||!target||home===target||s.campaign.rivals.some(r=>r.home===target&&r.pact))return s
 const n=truce(s,home)
 if(n===s)return s
 const ally=n.campaign.rivals.find(r=>r.home===home)!
 ally.allyTarget=target
 for(const f of n.campaign.forces)if(f.owner===home&&f.kind==='Legion')f.goal=target
 remember(n,{tile:CAPITAL,title:'Alliance with '+ownerName(home),detail:'Joint offensive against '+ownerName(target)+' for eight turns.',rival:home})
 return n
}

// The first columns compete for useful ground. Later expeditions can
// counter a dominant state, press a siege, or threaten the player's interests.
export function warGoal(s:State,r:Rival,from:string,usual:string){
 const home=r.home,{prize:kind,style}=factionAt(home)!
 if(r.allyTarget)return r.allyTarget
 const defensive=style==='Isolationist'
 const assignments=s.campaign.forces.filter(f=>f.owner===home&&f.kind==='Legion'&&f.tile!==from)
 const taken=(id:string)=>assignments.some(f=>f.goal===id)
 const score=holdings(s,home)
 const rivals=s.campaign.rivals.filter(x=>active(s,x)&&x!==r)
 const leader=leadingEmpire(s)
 const player=Object.values(s.realm.villages).filter(v=>v.status==='Claimed').length+2*s.realm.cities.length
 const attackers=s.campaign.forces.filter(f=>f.owner&&f.kind==='Legion'&&f.goal===CAPITAL).length
 const choices:{id:string,value:number}[]=[]
 const add=(id:string,weight:number)=>{
   if(taken(id))return
   choices.push({id,value:weight-range(s,from,id)-.35*range(s,home,id)})
 }
 for(const [id,v] of Object.entries(s.realm.villages)){
   if(v.patron===home||v.status!=='Neutral'&&v.status!=='Claimed')continue
   const playerSite=v.status==='Claimed'||v.protected||v.trade
   const prize=v.installation===kind?7:v.installation?4:0
   const contested=range(s,id,CAPITAL)<=8?3:0
   const pressure=v.patron&&v.patron===leader?5:playerSite&&player>=2?4:0
   if(defensive&&range(s,home,id)>6)continue
   const preference=style==='Expansionist'&&!playerSite&&!v.patron?7:
     style==='Technologist'&&v.installation==='relay'?6:
     style==='Industrial'&&v.installation==='arsenal'?5:
     defensive&&playerSite?5:0
   add(id,preference+prize+contested+pressure+(playerSite&&usual===id?4:0))
 }
 if(defensive)return choices.sort((a,b)=>b.value-a.value)[0]?.id??home
 const opening=style==='Opportunist'?(s.realm.armies.some(a=>a.tile===CAPITAL)?-9:4):0
 if(r.located&&s.turn>=14&&attackers<(s.turn>=32?2:1))add(CAPITAL,Math.min(18,s.turn-9)+Math.min(5,player*2)+opening)
 if(score&&usual!==CAPITAL&&!s.realm.villages[usual])add(usual,style==='Industrial'?16:11)
 for(const enemy of rivals){
   const weakened=!!enemy.siege||!s.campaign.forces.some(f=>f.kind==='Legion'&&f.owner===enemy.home)
   if(s.turn>=15&&score>0){
     add(enemy.home,8+Math.min(5,score)+(weakened?(style==='Opportunist'?11:4):0)+(leader===enemy.home?6:0)+(enemy.siege??0)/5)
   }
 }
 return choices.sort((a,b)=>b.value-a.value)[0]?.id??home
}

function wound(s:State,f:Force,hit:number){
 f.units=survivingForce(f,hit,false)
 f.count=f.units.reduce((n,u)=>n+u.crew,0)
 if(!f.count)removeForce(s,f.id)
}
function bulletin(s:State,news:string[],tile:string,title:string,detail:string,rival:string){
 news.push(title+'. '+detail)
 remember(s,{tile,title,detail,rival})
}

// Resolve contact once per turn. Rosters carry their actual losses forward
// into later fights, including any encounter the player commands.
export function fieldClashes(s:State,news:string[]){
 const engaged=new Set<number>()
 const allies=new Map(s.campaign.rivals.map(r=>[r.home,r.allyTarget]))
 const legions=s.campaign.forces.filter(f=>f.kind==='Legion'&&f.owner&&!f.occupation&&
   !s.incoming?.some(a=>a.force===f.id))
 const seen=visibleTiles(s)
 for(const a of legions){
   if(engaged.has(a.id))continue
   const coalitionTarget=allies.get(a.owner)
   const b=legions.find(f=>!engaged.has(f.id)&&f.owner!==a.owner&&
     (!coalitionTarget||allies.get(f.owner)!==coalitionTarget)&&range(s,a.tile,f.tile)===1)
   if(!b)continue
   engaged.add(a.id);engaged.add(b.id)
   const powerA=forceStrength(a),powerB=forceStrength(b)
   const roll=seededRandom(s.seed^Math.imul(a.id,31337)^Math.imul(b.id,971)^s.turn)()
   wound(s,a,powerB*(.44+.22*roll))
   wound(s,b,powerA*(.66-.22*roll))
   const tile=seen.has(a.tile)?a.tile:seen.has(b.tile)?b.tile:undefined
   const title=ownerName(a.owner)+' clashed with '+ownerName(b.owner)
   const detail=!a.count||!b.count?'A legion was destroyed.':'Both columns suffered losses.'
   if(tile)bulletin(s,news,tile,title,detail,a.owner)
   else news.push(title+' beyond sight.')
 }
}

function absorb(s:State,winner:string,loser:Rival,news:string[]){
 const home=loser.home
 loser.overlord=winner
 loser.pact=0
 delete loser.training;delete loser.allyTarget;delete loser.siege
 for(const r of s.campaign.rivals){
   if(r.overlord===home)r.overlord=winner
   if(r.allyTarget===home)delete r.allyTarget
 }
 for(const [id,owner] of Object.entries(s.realm.frontier))if(owner===home)s.realm.frontier[id]=winner
 for(const v of Object.values(s.realm.villages))if(v.patron===home)v.patron=winner
 s.campaign.forces=s.campaign.forces.filter(f=>f.owner!==home)
 bulletin(s,news,home,ownerName(winner)+' conquered '+ownerName(home),'Its villages and frontier now answer to '+ownerName(winner)+'.',winner)
}

// Returns true if a rival engagement consumed the legion’s action.
export function rivalEngagement(s:State,f:Force,r:Rival,news:string[]){
 const v=s.realm.villages[f.goal],capital=s.campaign.rivals.find(x=>x.home===f.goal)
 const next=()=>{f.goal=warGoal(s,r,f.tile,CAPITAL)}
 if(v?.patron===f.owner||capital&&!active(s,capital)||v&&['Subjugated','Raided'].includes(v.status)){
   next();return true
 }
 if(range(s,f.tile,f.goal)>1)return false
 if(capital===r){next();return true}
 if(capital){
   const strike=Math.max(1,Math.floor(forceStrength(f)*.6))
   capital.siege=(capital.siege??0)+strike
   wound(s,f,9)
   if(capital.siege>=siegeLimit&&f.count){
     absorb(s,f.owner,capital,news)
     next()
   }else{
     capital.siege=Math.min(siegeLimit-1,capital.siege)
     news.push(ownerName(f.owner)+' besieges '+ownerName(capital.home)+' · '+(siegeLimit-capital.siege)+' defenses left.')
   }
   return true
 }
 if(!v||v.protected||v.status==='Claimed')return false
 const old=v.patron
 const defense=Math.ceil(v.defense*(old ? .46 : .28))
 if(forceStrength(f)<defense){
   removeForce(s,f.id)
   if(s.explored.includes(f.goal))news.push(v.name+' repelled '+ownerName(f.owner)+'.')
   return true
 }
 wound(s,f,Math.ceil(defense*.65))
 if(!f.count)return true
 v.patron=f.owner;v.trade=false;v.trust=0
 if(!old)v.defense+=5
 const title=ownerName(f.owner)+(old?' seized ':' took ')
 if(s.explored.includes(f.goal)){
   const detail=(old?'Taken from '+ownerName(old)+'. ':'')+(v.installation?'Controls the '+v.installation+'.':'A garrison holds the village.')
   bulletin(s,news,f.goal,title+v.name,detail,f.owner)
 }else if(old)news.push(ownerName(f.owner)+' seized a village from '+ownerName(old)+'.')
 next()
 return true
}
