import {bounds} from './worldSize'
import {industries} from './provinces'
import {CAPITAL,distance,tileById,world,type State,type Tile} from './game'
import {bearing,reachableLand} from './legacy'
import {seededRandom} from './random'

const names=['Latch','Coppergate','Selby','Shale','Mere','Ashwick','Linden','Crosswind','Cinderford',
 'Hazel','Eastmere','Duskport','Flint','Marsh End','Greywater','Hollow','Ferry Hill','Bellforge']

// The original sites, expeditions and landmarks take precedence, including on
// older maps. A village needs a walkable approach and room to go around it.
export function settleFrontier(s:State){
 if(s.frontierSettled)return
 s.frontierSettled=true
 const villages=s.realm.villages,home=tileById(CAPITAL,s)!
 const unavailable=new Set([...s.explored,...Object.keys(s.resourceSites),...Object.keys(s.campaign.camps),...s.outposts,...s.extractors,...s.jobs.map(j=>j.tile),
   ...Object.keys(s.campaign.sites),...Object.keys(s.legacy?.sites??{}),...Object.keys(s.realm.frontier),
   ...s.campaign.forces.flatMap(f=>[f.tile,f.goal]),...s.realm.armies.map(a=>a.tile)])
 const land=reachableLand(s)
 const placed=Object.keys(villages).map(id=>tileById(id,s)!)
 const rng=seededRandom(s.seed^0x73ba4)
 const axes=[[1,0],[0,1],[-1,1],[-1,0],[0,-1],[1,-1]]
 const candidates=world(s).filter(t=>land.has(t.id)&&!unavailable.has(t.id)&&t.terrain==='waste'&&!t.name&&!t.resource&&
   distance(home,t)>=(s.compact?4:5)&&distance(home,t)<=(s.compact?11:20)&&
   axes.filter(([q,r])=>land.has((t.q+q)+','+(t.r+r))).length>=5)
   .map(tile=>({tile,order:rng()})).sort((a,b)=>a.order-b.order).map(c=>c.tile)
 const open=(t:Tile)=>placed.every(p=>distance(t,p)>=(s.compact?3:4))
 // Aim for six different directions around the opening and twelve further out.
 // One corridor towards each rival and one frontier between neighboring empires.
 const capitals=s.campaign.rivals.map(r=>tileById(r.home,s)!)
 const middle=(a:Tile,b:Tile)=>({q:(a.q+b.q)/2,r:(a.r+b.r)/2})
 const targets=s.rivalWars?[...capitals.map(c=>middle(home,c)),...capitals.map((c,i)=>middle(c,capitals[(i+1)%capitals.length]))]:[7,13,17].flatMap((radius,i)=>axes.map(([q,r],k)=>{
   const [x,y]=axes[(k+1)%6],offset=i===1?6:0
   return {q:home.q+q*(radius-offset)+x*offset,r:home.r+r*(radius-offset)+y*offset}
 }))
 for(const [i,target] of targets.entries()){
   if(placed.length>=(s.rivalWars?bounds(s).villages:36))break
   let best:Tile|undefined,nearest=Infinity
   for(const t of candidates){
     const d=distance(t,target)
     if(d<nearest&&open(t)){best=t;nearest=d}
   }
   if(!best)break
   placed.push(best)
   villages[best.id]={name:names[i],status:'Neutral',defense:16+Math.floor(rng()*21)}
 }
 const camps=s.campaign.camps
 for(const [i,[q,r]] of (s.compact?[axes[0],axes[2],axes[3],axes[5]]:s.rivalWars?[...axes,axes[1],axes[4]]:axes).entries()){
   const radius=i>=6?16:6+i
   const target={q:home.q+radius*q,r:home.r+radius*r}
   let best:Tile|undefined,nearest=Infinity
   for(const t of candidates){
     // Keep the first, lone raider close enough for the starting company to intercept.
     const d=distance(t,i===0?home:target)
     if(d>=nearest||placed.some(p=>distance(t,p)<(s.compact?2:3))||
        Object.keys(camps).some(id=>distance(t,tileById(id,s)!)<5))continue
     best=t;nearest=d
   }
   if(!best)break
   const tile=best.id
   camps[tile]={camp:true,id:-1-i,tile,goal:tile,owner:'',count:i%2?20:15,kind:i%2?'Automata':'Raiders'}
 }
}

// Only charted villages have a name and a map destination. Give the nearest
// unexplored settlement a broad bearing from the player's closest settlement.
export function expansionTargets(s:State){
 const known=new Set(s.explored)
 const bases=[CAPITAL,...s.realm.cities,...Object.keys(s.realm.villages).filter(id=>s.realm.villages[id].status==='Claimed')]
   .map(id=>tileById(id,s)!)
 const found:{id:string,name:string,from:string,range:number,direction:string}[]=[]
 let hint:{from:string,range:number,direction:string}|undefined
 for(const [id,v] of Object.entries(s.realm.villages)){
   if(v.status!=='Neutral')continue
   const t=tileById(id,s)!
   const origin=bases.reduce((a,b)=>distance(t,a)<=distance(t,b)?a:b)
   const from=origin.name??s.realm.villages[origin.id].name
   const range=distance(origin,t),direction=bearing(origin,t)
   if(known.has(id))found.push({id,name:v.name,from,range,direction})
   else if(!hint||range<hint.range)hint={from,range,direction}
 }
 return {found:found.sort((a,b)=>a.range-b.range),hint}
}

// Rotate the three regions with the seed. Each has an inner opportunity
// and two more distant prizes. Save their identities independently of borders.
export function seedRegions(s:State){
 if(s.campaign.regions)return
 const origin=tileById(CAPITAL,s)!,rng=seededRandom(s.seed^0x768a57)
 const rotation=rng()*Math.PI*2
 const sites=Object.entries(s.realm.villages).flatMap(([id,v])=>{
   const t=tileById(id,s)!
   const radius=distance(origin,t)
   if(v.status!=='Neutral'||v.level||v.installation||radius<(s.compact?4:5))return []
   const y=t.r-origin.r,x=t.q-origin.q+y/2
   return [{v,radius,angle:Math.atan2(y*Math.sqrt(3)/2,x)}]
 })
 for(const range of s.compact?[5,9]:[7,13,18]){
   for(const [index,kind] of industries.entries()){
     const axis=rotation+index*2*Math.PI/3
     const score=(site:typeof sites[number])=>Math.abs(site.radius-range)+range*(1-Math.cos(site.angle-axis))
     const best=sites.filter(p=>!p.v.installation&&(s.rivalWars||Math.cos(p.angle-axis)>.5))
       .sort((a,b)=>score(a)-score(b))[0]
     if(best)best.v.installation=kind
   }
 }
 s.campaign.regions=true
}

// Bearings give a scouting lead without making fogged locations actionable.
export function regionalLeads(s:State){
 const home=tileById(CAPITAL,s)!,known=new Set(s.explored)
 return industries.map(kind=>{
   const sites=Object.entries(s.realm.villages).filter(([,v])=>v.installation===kind)
   const charted=sites.filter(([id])=>known.has(id))
   const next=sites.filter(([id])=>!known.has(id)).map(([id])=>tileById(id,s)!)
     .sort((a,b)=>distance(home,a)-distance(home,b))[0]
   return {kind,charted,direction:next?bearing(home,next):undefined}
 })
}
