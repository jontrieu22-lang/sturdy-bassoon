import {numberRecruits} from './roster'
import {isRelic,relics} from './legacy'
import {CAPITAL,distance,tileById,world,type State,type Tile} from './game'
import {seededRandom} from './random'
import type {Role} from './battle'

export const finds={
 'Abandoned convoy':'Recover 70 materials and 20 gold.',
 'Refugee camp':'Welcome 45 civilians to Ironhaven.',
 'Data cache':'Bank 18 points for your current or next research project.',
 'Old barracks':'Deploy one free Musketeer unit here.',
 'Derelict machinery':'Add 5 production per turn to Ironhaven for three turns.',
 'Merchant caravan':'Trade 40 food for 20 gold once per turn for three turns.'
}
const names=Object.keys(finds) as (keyof typeof finds)[]
// Keep the stored site names stable so existing maps gain the same access rules.
export function siteKind(site:string){
 switch(site){
   case 'Abandoned convoy':
   case 'Data cache':
   case 'Old barracks':return 'Cache'
   case 'Merchant caravan':
   case 'Refugee camp':return 'Contact'
   default:return 'Anomaly'
 }
}
export const isAnomaly=(site:string)=>siteKind(site)==='Anomaly'
export const siteAccess=(site:string)=>isAnomaly(site)?'Pioneer only':'Any unit'
export function siteDescription(site:string){
 if(isRelic(site))return relics[site].story
 return Object.hasOwn(finds,site)?finds[site as keyof typeof finds]:site==='Vault colony'?'Rescue 60 settlers.':'Search for salvage. A cave-in may end the expedition.'
}

function deploy(s:State,tile:string,roster:Role[]){
 s.realm.armies.push({id:s.realm.serial++,tile,count:roster.length,roster,spent:0,heavy:false,leader:false})
 numberRecruits(s,s.realm.armies.at(-1)!)
}
export function seedExpeditions(s:State){
 deploy(s,CAPITAL,[...Array(10).fill('line'),...Array(5).fill('sapper')])
 const random=seededRandom(s.seed^0x71a90)
 const pick=<T,>(options:T[])=>options[Math.floor(random()*options.length)]
 const home=tileById(CAPITAL,s)!
 const available=world(s).filter(t=>t.terrain==='waste'&&!t.resource&&!t.rival&&!t.name&&!s.realm.villages[t.id])
 const placed:Tile[]=[]
 const place=(t:Tile,site:string)=>{
   s.campaign.sites[t.id]=site
   placed.push(t)
 }
 // Two clearings are guaranteed on the second ring. The Pioneer arrives
 // on turn one and can spend a move investigating on turn two.
 const nearby=available.filter(t=>distance(t,home)===2)
 const first=pick(nearby)
 const separated=nearby.filter(t=>distance(t,first)>=3)
 const second=pick(separated.length?separated:nearby.filter(t=>t!==first))
 place(first,pick(names.filter(name=>!isAnomaly(name))))
 place(second,pick(['Derelict machinery','Vault colony']))
 // Spread hidden finds across the rest of the world without revealing their positions.
 const distant=available.filter(t=>distance(t,home)>=5)
 for(let tries=0;tries<400&&placed.length<(s.compact?12:62);tries++){
   const tile=pick(distant)
   if(tile&&placed.every(other=>distance(tile,other)>=4))place(tile,pick(names))
 }
}

export function collectFind(s:State,id:string,site:string){
 const c=s.campaign
 switch(site){
   case 'Abandoned convoy':s.stock.materials+=70;s.realm.gold+=20;return '+70 materials and +20 gold'
   case 'Refugee camp':s.civilians+=45;return '45 civilians joined Ironhaven'
   case 'Data cache':c.cachePoints+=18;return '18 research points banked'
   case 'Old barracks':s.troops+=5;deploy(s,id,Array(5).fill('line'));return 'Musketeer unit ready here'
   case 'Derelict machinery':c.machinery+=3;return '+5 production for three turns'
   case 'Merchant caravan':c.caravan+=3;return 'Trade food for gold in the Treasury for three turns'
 }
}
export function tradeCaravan(s:State){
 if(s.battle||s.campaign.result||!s.campaign.caravan||s.campaign.traded===s.turn||s.stock.supplies<40)return s
 const n=structuredClone(s)
 n.campaign.traded=n.turn
 n.stock.supplies-=40
 n.realm.gold+=20
 return n
}

// Local buyers share the caravan's once-per-turn trade allowance.
export function sellFood(s:State,amount:number){
 if(s.battle||s.incoming?.length||s.campaign.result||s.campaign.traded===s.turn||
    !Number.isSafeInteger(amount)||amount<40||amount%40||amount>s.stock.supplies)return s
 const n=structuredClone(s)
 n.stock.supplies-=amount
 n.realm.gold+=amount/5
 n.campaign.traded=n.turn
 n.log=['Sold '+amount+' food for '+amount/5+' gold.',...n.log].slice(0,30)
 return n
}
