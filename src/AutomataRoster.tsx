import {automata,automatonKinds,automatonHP,type Automaton} from './automata'
import {roles} from './battle'
import {maxHP} from './roster'
import './automata.css'

export function AutomatonPiece({model}:{model:Automaton}){
 const [x,y,w,h]=automata[model].frame
 return <span aria-hidden="true" data-automaton={model} className="piece automaton-piece" style={{
   backgroundSize:`${1536/w*100}% ${1024/h*100}%`,
   backgroundPosition:`${100*x/(1536-w)}% ${100*y/(1024-h)}%`,
 }}/>
}

export function AutomataRoster(){
 return <details className="automata-roster">
   <summary>Automata · cyborg unit roster</summary>
   <p>Salvaged machines with grafted muscle and stolen armor. Each chassis uses its human counterpart's attack, armor, movement and AP, with roughly 30% less health.</p>
   <div className="automata-cards">{automatonKinds.map(model=>{
     const unit=automata[model],spec=roles[unit.role]
     return <article key={model}>
       <div className="automata-art"><AutomatonPiece model={model}/></div>
       <div><h4>{unit.name}</h4><small>{unit.title}</small><p>{automatonHP(model)} HP · {spec.power} base attack · {spec.ap} AP</p>
       <p>{spec.name}: {maxHP[unit.role]} HP</p><p>{unit.description}</p>
       <small>{spec.tip}</small></div>
     </article>
   })}</div>
   <p>Automata guard salvage sites and raid from scrap camps. Clear a camp to stop its future raids; parties already on the march keep moving.</p>
   <a href="?battle=automata" target="_blank" rel="noreferrer">Practice against Automata →</a>
 </details>
}
