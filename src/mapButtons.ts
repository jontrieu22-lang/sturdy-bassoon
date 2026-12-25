import {pieceStyle} from './Piece'
import {roles} from './battle'
import {unitLabel} from './roster'
import type {markers} from './markers'
import type {Controls} from './movement'

type Marks=ReturnType<typeof markers>
function button(label:string,click:()=>void){
 const node=document.createElement('button')
 node.type='button'
 node.title=label
 node.setAttribute('aria-label',label)
 node.onclick=click
 return node
}

// Both maps project the same keyboard-accessible tutorial button.
export function objectiveButton(id:string,move:string|undefined,march:boolean,select:(id:string)=>void,village?:string){
 const attack=march&&move==='Encounter'
 const node=button(attack?'Engage at '+(village??id):march?'Move company beside village':move?'Move Pioneer to alloy mine':'Select Pioneer for alloy mine',()=>select(id))
 node.className='guide-marker'
 if(attack){
   const swords=document.createElement('b')
   swords.textContent='⚔'
   node.append(swords)
 }
 node.dataset.tile=id
 const caption=document.createElement('span')
 caption.textContent=attack?'Review '+(village??'battle'):move?'Move here':'Alloy mine'
 node.append(caption)
 return node
}

// Both maps use the same independent targets. Settlement clicks never issue a march.
export function settlementButton(id:string,place:NonNullable<Marks['settlement']>,open:Controls['onSettlement']){
 const label=(place.panel==='Sector'?'Inspect ':'Manage ')+place.name
 const node=button(label,()=>open(id,place.panel))
 node.className='hex-mark settlement'
 node.dataset.settlement=id
 const name=document.createElement('span')
 name.textContent=place.name
 node.append(name)
 return node
}

export function formationBadge(id:string,marks:Marks,select:Controls['onToken']){
 const node=document.createElement('span')
 node.className='hex-mark formation'
 if(marks.lead?.veteran)node.classList.add('decorated')
 if(marks.armored)node.classList.add('armored')
 if(marks.pioneer){
   const count=marks.workers.length
   const label=count>1?'Choose from '+count+' Pioneers':'Select Pioneer '+(1-marks.workers[0].unit)
   const worker=button(label+(marks.automated?' · Auto':''),()=>select(id,true))
   worker.dataset.tile=id
   worker.dataset.unit=count>1?'pioneers':String(marks.workers[0].unit)
   worker.className='worker'
   if(count>1)worker.textContent=String(count)
   if(marks.automated)worker.classList.add('managed')
   node.append(worker)
 }
 const lead=marks.lead
 if(lead){
   const action=marks.companyCount>1?'Choose from '+marks.companyCount+' companies':'Select company'
   const label=[action,unitLabel(marks.unitCount),lead.nickname||lead.designation,roles[lead.kind].name,lead.rank,lead.xp+' XP'].join(' · ')
   const army=button(label+(marks.delegated?' · Marshal auto '+marks.delegated+'/'+marks.companyCount:''),()=>select(id,false))
   army.dataset.tile=id
   army.dataset.unit='army'
   army.className='companies'
   if(marks.delegated)army.classList.add('managed')
   const portrait=document.createElement('span')
   portrait.className='army-portrait'
   portrait.dataset.kind=lead.kind
   portrait.setAttribute('aria-hidden','true')
   const art=document.createElement('span')
   art.className=lead.kind==='sapper'?'piece sapper':'piece'
   if(lead.kind==='walker'||lead.kind==='guard')art.className='piece machine '+lead.kind
   else if(lead.kind!=='sapper')Object.assign(art.style,pieceStyle(lead.kind))
   portrait.append(art)
   army.append(portrait)
   if(marks.companyCount>1){
     const stack=document.createElement('span')
     stack.className='company-count'
     stack.textContent=String(marks.companyCount)
     army.append(stack)
   }
   const count=document.createElement('span')
   count.className='troops'
   count.textContent=String(marks.unitCount)
   army.append(count)
   node.append(army)
 }
 return node
}
