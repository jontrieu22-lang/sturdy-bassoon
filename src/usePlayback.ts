import {useLayoutEffect,useRef,useState} from 'react'
import {columns,isAttackBeat,role,squadName,type Beat} from './battle'

export function usePlayback(){
 const [queue,setQueue]=useState<Beat[]>([])
 const board=useRef<HTMLDivElement>(null)
 const beat=queue[0]
 const actor=beat?.before.squads.find(u=>u.id===beat.actor)
 useLayoutEffect(()=>{
   if(!beat||!actor)return
   const grid=board.current!
   const counter=grid.querySelector<HTMLElement>('[data-squad="'+actor.id+'"]')!
   const from=beat.path[0],to=beat.path.at(-1)!
   const reduced=window.matchMedia('(prefers-reduced-motion: reduce)').matches
   const kind=role(actor)
   const dx=(p:number)=>p%columns-from%columns
   const dy=(p:number)=>Math.floor(p/columns)-Math.floor(from/columns)
   const shift=(p:number)=>'translate('+dx(p)*100+'%,'+dy(p)*100+'%)'
   const animations:Animation[]=[]
   const duration=reduced?180:isAttackBeat(beat)?640:(beat.path.length-1)*(kind==='rider'?165:kind==='battery'?290:230)
   if(counter.animate&&!reduced){
     if(!isAttackBeat(beat)){
       // The moving counter stays attached to the origin until this beat finishes.
       const frames=beat.path.map((p,i)=>({
         transform:shift(p),offset:i/(beat.path.length-1),
         easing:i===0?'ease-in':'linear'
       }))
       animations.push(counter.animate(frames,{duration,fill:'forwards'}))
       const piece=counter.querySelector('.piece')!
       animations.push(piece.animate([{translate:'0 0'},{translate:'0 -5%'},{translate:'0 0'}],
         {duration:duration/(beat.path.length-1),iterations:beat.path.length-1,easing:'ease-in-out'}))
     }else{
       const target=grid.children[to].querySelector(beat.wall?'.piece':'.counter')!
       const lunge=kind==='rider'?36:7
       animations.push(counter.animate([{transform:'none'},{transform:'translate('+dx(to)*lunge/Math.max(1,Math.abs(dx(to)))+'%,'+dy(to)*lunge/Math.max(1,Math.abs(dy(to)))+'%)'},{transform:'none'}],{duration:420}))
       animations.push(target.animate([{filter:'brightness(2.7)'},{filter:'brightness(1)'}],{delay:205,duration:330}))
       if(kind!=='rider'){
         const spark=grid.querySelector('.pulse')!
         animations.push(spark.animate([{transform:'none'}, {transform:shift(to)}],{delay:55,duration:160,easing:'ease-in'}))
       }
     }
   }
   const timer=window.setTimeout(()=>setQueue(q=>q.slice(1)),duration+45)
   return ()=>{clearTimeout(timer);animations.forEach(a=>a.cancel())}
 },[beat,actor])
 const caption=actor?squadName(actor)+(beat.wall?' · Wall breached':beat.blocked?' · Juggernaut':beat.lastStand?' · Last Stand':beat.loss?' · Attack':' · Moving'):''
 return {beat,actor,board,caption,play:setQueue,skip:()=>setQueue([])}
}
