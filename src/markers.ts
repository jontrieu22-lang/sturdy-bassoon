import {facility,type State,type Tile} from './game'

export function occupants(s:State,id:string){
  const companies=s.realm.armies.filter(a=>a.tile===id)
  const troops=companies.reduce((sum,a)=>sum+a.count,0)
  const pioneer=s.scout.tile===id
  return {companies,troops,pioneer,count:companies.length+Number(pioneer)}
}

export function markers(s:State,t:Tile){
  const {companies,troops,pioneer}=occupants(s,t.id)
  const site=facility(t),post=s.outposts.includes(t.id),job=s.jobs.find(j=>j.tile===t.id)
  const deposit=t.resource&&{data:'Knowledge',supplies:'Food',materials:'Materials'}[t.resource]
  const name=site?(site==='Laboratory'?'Lab':'Foundry'):t.name||(post?'Post':deposit)
  const state=site?(s.city.online.includes(t.id)?'✓':'○'):''
  const base=[post?'⚑':'',state,name,s.extractors.includes(t.id)?'◆':'',job?job.remaining+'T':''].filter(Boolean).join(' ')
  const army=companies.length?'⚔'+companies.length:''
  const units=[pioneer?'⚒':'',army,troops?String(troops):''].filter(Boolean).join(' ')
  return {base,units,army,pioneer,troops,important:!!(site||post||t.name||job)}
}
