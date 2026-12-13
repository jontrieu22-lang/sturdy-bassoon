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
 if(marks.army.startsWith('★'))node.classList.add('decorated')
 if(marks.armored)node.classList.add('armored')
 if(marks.pioneer){
   const worker=button('Select Pioneer',()=>select(id,true))
   worker.dataset.tile=id
   worker.dataset.unit='0'
   worker.className='worker'
   worker.textContent='⚒'
   node.append(worker)
 }
 if(marks.army){
   const army=button(marks.companyCount>1?'Choose from '+marks.companyCount+' companies':'Select company',()=>select(id,false))
   army.dataset.tile=id
   army.dataset.unit='army'
   army.className='companies'
   army.textContent=marks.army
   const count=document.createElement('span')
   count.className='troops'
   count.textContent=String(marks.unitCount)
   army.append(count)
   node.append(army)
 }
 return node
}
