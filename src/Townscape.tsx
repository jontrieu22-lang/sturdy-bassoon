import {memo} from 'react'
import {buildQueue,districts,levelAt,type Plan,type Site} from './development'
import './townscape.css'

const parcels=[[205,158],[410,137],[615,158],[156,263],[664,263],[282,358],[538,358]]
const roofs={
 Granary:'#bb5932',Workshop:'#435465',Archive:'#397575','Survey office':'#365677',
 Exchange:'#468977','Trading Post':'#b74d37',Barracks:'#863a2d',Hall:'#356f6a'
}
const each=(n:number,draw:(i:number)=>React.ReactNode)=>Array.from({length:n},(_,i)=><g key={i}>{draw(i)}</g>)
function House({x=0,y=0,w=1,h=1,roof='#a14c32'}:{x?:number,y?:number,w?:number,h?:number,roof?:string}){
 return <g transform={'translate('+x+' '+y+') scale('+w+' '+h+')'} stroke="#3c3025" strokeWidth="1.4" strokeLinejoin="round">
 <path fill="#e7ba78" d="M-34 -12V-41L7 -28V2Z"/>
 <path fill="#956342" d="M7 2V-28L21 -47L35 -38V-10Z"/>
 <path fill={roof} d="M-39 -42L-20 -62L23 -49L7 -27Z"/>
 <path fill="#4c3229" d="M7 -27L23 -49L40 -38L37 -35L23 -43L10 -25Z"/>
 <path stroke="#f6c486" fill="none" d="M-38 -42L-20 -62L23 -49M-37 -42L6 -29"/>
 {each(5,i=><path stroke="#271d1880" strokeWidth="1" d={'M'+(-33+i*8)+' '+(-42+i*2.6)+'l16 -18'}/>)}
 <path fill="#4e3428" d="M-9 -3v-19l9 3V0Z"/>
 <path fill="#ffce68" d="M-29 -29l6 2v8l-6 -2ZM-18 -25l5 2v8l-5 -2ZM15 -20l6 -3v8l-6 3ZM26 -24l5 -2v7l-5 2Z"/>
 <path fill="none" stroke="#4a382c" d="M-34 -36l41 13 28 -12M-34 -15L7 -1 35 -13M7 -27V1"/>
 </g>
}
function Spire({x,y,size=1,clock=false}:{x:number,y:number,size?:number,clock?:boolean}){
 return <g transform={'translate('+x+' '+y+') scale('+size+')'} stroke="#443428" strokeLinejoin="round" strokeWidth="1.6">
 <path fill="#ce9657" d="M-14 0V-62H14V0L0 6Z"/>
 <path fill="#875538" d="M0 6V-57L14 -62V0Z"/>
 <path fill="#345f60" d="M-19 -64L-10 -73L0 -98L10 -74L19 -64L0 -56Z"/>
 <path fill="#66a095" d="M-19 -64L-10 -73L0 -98V-56Z"/>
 <path d="M0 -109V-94M-17 -61L0 -54L17 -61M-14 -34L0 -29L14 -34M-12 -7L0 -2L12 -7" fill="none" stroke="#ffce75" strokeWidth="3"/>
 {clock?<><circle cx="-1" cy="-44" r="11" fill="#ffecab"/><path d="M-1 -51v7l6 3" fill="none"/></>:<path fill="#533625" d="M-10 -50h6v12h-6ZM4 -50h6v12H4Z"/>}
 <path fill="#482d25" d="M-10 -14v-10l6 2v10ZM4 -12v-10l6 -2v10Z"/>
 <path fill="#cf482c" d="M0 -109l21 2 -7 4 6 4 -20 -2Z"/>
 </g>
}
function Chimney({x,y}:{x:number,y:number}){
 return <g transform={'translate('+x+' '+y+')'}>
 <path d="M-8 0L-5 -67H5L8 0Z" fill="#743e2c" stroke="#382a24" strokeWidth="2"/>
 <path d="M-5 -63L-7 0" stroke="#d89355" strokeWidth="3"/>
 <path d="M-6 -48H6M-6 -55H6M-7 -67H7" stroke="#e0c482" strokeWidth="4"/>
 {each(3,i=><circle className="town-smoke" cy="-72" r="8" fill="#ebdec0" style={{animationDelay:-i*1.3+'s'}}/>)}
 </g>
}
function Building({name,level}:{name:string,level:number}){
 const roof=roofs[name as keyof typeof roofs]
 const factory=name==='Workshop',tower=name==='Survey office'||name==='Archive',market=name==='Trading Post'||name==='Exchange'
 const hall=name==='Hall',grain=name==='Granary',fort=name==='Barracks'
 return <>
 <ellipse rx="66" ry="19" cx="10" cy="-4" fill="#2a281e55"/>
 {level>1&&<House x={-35} y={-10} w={.8} h={.9} roof={roof}/>}
 {level>2&&<Spire x={38} y={-12} size={.86}/>}
 {factory&&<><Chimney x={28} y={-27}/><Chimney x={10} y={-18}/></>}
 {(tower||fort)&&<Spire x={-20} y={-16} size={fort?.72:1}/>}
 {grain&&each(2,i=><g transform={'translate('+(-28+i*23)+' -12)'} stroke="#5c3b24" strokeWidth="1.5">
 <rect x="-12" y="-48" width="24" height="48" rx="5" fill="#d2a15e"/><path d="M-16 -47L0 -63L16 -47Z" fill={roof}/>
 <path d="M-12 -33H12M-12 -12H12" strokeWidth="4"/></g>)}
 <House x={grain||tower?13:0} y={5} w={hall||fort?1.34:1.04} h={hall||tower?1.18:.92} roof={roof}/>
 {hall&&<><Spire x={7} y={-10} clock size={1.16}/><House x={-33} y={13} w={.75} h={.76} roof={roof}/></>}
 {market&&each(7,i=><path d={'M'+(-38+i*7)+' -28l7 2 -8 10 -7 -2Z'} fill={i%2?'#f7dfa4':'#cd5130'} stroke="#642d22" strokeWidth=".65"/>)}
 {grain&&<g stroke="#e7be6c" strokeWidth="4">{each(6,i=><path d={'M'+(-60+i*6)+' 0l32 13'}/>)}</g>}
 {factory&&<g transform="translate(-17 -15)" stroke="#483326" fill="#d0984b">
 {each(8,i=><rect x="-3" y="-18" width="6" height="10" transform={'rotate('+45*i+')'}/>)}
 <circle r="13"/><circle r="6" fill="#42372a"/></g>}
 {fort&&<Spire x={38} y={4} size={.68}/>}
 {level===3&&<House x={-42} y={6} w={.48} h={.52} roof={roof}/>}
 </>
}
function Scaffold({progress}:{progress:number}){
 return <g strokeWidth="3" strokeLinejoin="round">
 <path fill="#654635" stroke="#392c22" d="M-47 -8L0 -29L47 -8L0 13Z"/>
 {progress>.25&&<path d="M-42 -9V-22L0 -4L42 -22V-9L0 10Z" fill="#b4723e" stroke="#583626"/>}
 {progress>.6&&<House y={5} w={.9} h={.66} roof="#695042"/>}
 <path d="M-42 -7v-38M0 10v-38M42 -7v-38M-42 -7L0 -24L42 -7M-42 -41L0 10L42 -41M-42 -42L0 -25L42 -42M-42 -25L0 -8L42 -25" fill="none" stroke="#e1b171"/>
 <path d="M-21 -31v-48l59 10M-21 -46L8 -74M-21 -77l-16 8h16" fill="none" stroke="#623f21" strokeWidth="5"/>
 <path stroke="#372d20" d="M32 -71v32" strokeWidth="2"/><path fill="#a25b2c" stroke="#ac6a38" d="M21 -39h21v9H21Z"/>
 </g>
}
const Valley=memo(function Valley({population,local,buildings,growth}:{population:number,local:boolean,buildings:string,growth:number}){
 const rail=buildings.includes('Workshop'),market=buildings.includes('Trading Post')||buildings.includes('Exchange')
 const houses=population+growth*2
 const paved=growth>=4
 return <svg className="town-valley" viewBox="0 0 820 428" aria-hidden="true">
 <defs>
 <linearGradient id="valleySky" x2="0" y2="1"><stop stopColor="#739295"/><stop offset="1" stopColor="#ffe4ab"/></linearGradient>
 <linearGradient id="valleyLand" x2="0" y2="1"><stop stopColor="#727348"/><stop offset=".54" stopColor="#ae8e50"/><stop offset="1" stopColor="#655131"/></linearGradient>
 <pattern id="stones" width="38" height="26" patternUnits="userSpaceOnUse"><path d="M0 8l8 -2M22 21l5 2M29 1l4 1" stroke="#ffdc8677" strokeWidth="2"/><path d="M11 17l5 -3M32 9l5 -1" stroke="#4d432766" strokeWidth="2"/></pattern>
 <g id="fir"><ellipse rx="13" ry="4" fill="#2b302680"/><path d="M0 -48L-10 -23L-6 -24L-15 -10L-9 -12L-16 -4L0 1L16 -4L10 -12L15 -10L6 -24L10 -23Z" fill="#28463b"/><path d="M0 -48L-10 -23L-6 -24L-15 -10L-9 -12L-16 -4L-1 -5L-5 -12L0 -11L-5 -21L0 -20Z" fill="#64753e"/></g>
 <path id="paths" d="M50 432L396 249L774 91M50 72L413 251L772 425M0 249L412 251L820 249M252 431L405 250L555 88M103 182Q400 257 722 181M90 330Q400 249 734 329"/>
 <path id="rail" d="M480 445Q840 325 741 213L681 89"/>
 </defs>
 <rect width="820" height="120" fill="url(#valleySky)"/>
 <circle cx="559" cy="45" r="30" fill="#ffe9ac"/>
 <path fill="#79847d" d="M0 0L54 32L111 4L188 61L250 32L283 51L332 22L421 63L447 46L522 73L616 43L692 6L758 37L820 8V121H0Z"/>
 <path fill="#eeddb3" d="M80 21L111 4L148 33L116 20L109 26L102 16ZM656 23L692 6L733 26L700 16L692 28L683 15Z"/>
 <path fill="#526562" d="M0 35L102 66L151 45L254 79L370 45L534 87L700 36L746 48L820 26V131H0Z"/>
 {paved&&each(33,i=><rect x={i*26} y={52+i*31%35} width={6+i*13%23} height="58" fill="#414e47" opacity=".6"/>)}
 <path fill="url(#valleyLand)" d="M0 78Q202 112 415 81T820 95V428H0Z"/>
 <rect y="95" width="820" height="333" fill="url(#stones)"/>
 <path d="M213 80C213 101 24 107 61 209S-13 287 48 353Q86 391 220 444" stroke="#483f2e" fill="none" strokeWidth="55"/>
 <path d="M213 80C213 101 24 107 61 209S-13 287 48 353Q86 391 220 444" stroke="#498587" fill="none" strokeWidth="43"/>
 {each(48,i=><use href="#fir" transform={'translate('+i*18+' '+(86+i*13%23)+') scale('+(0.48+i%6*.08)+')'}/>)}
 {buildings.includes('Granary')&&<g stroke="#e7b34b" strokeWidth="6">
 {each(10,i=><path d={'M'+(107+i*9)+' 307l54 24'}/>)}
 {each(8,i=><path d={'M'+(201+i*9)+' 202l49 -22'}/>)}
 </g>}
 <use href="#paths" stroke="#795334" strokeWidth={paved?19:10} fill="none"/>
 <use href="#paths" stroke={paved?'#c7b18a':'#cfac70'} strokeWidth={paved?14:7} fill="none"/>
 <use href="#paths" stroke="#957447" strokeWidth="2" strokeDasharray="6 4" fill="none"/>
 <g transform="translate(21 236)">
 <rect fill="#704628" width="72" height="25"/>
 {each(12,i=><path stroke="#c78f53" strokeWidth="5" d={'M'+(3+i*6)+' 3v19'}/>)}
 <path stroke="#483122" strokeWidth="4" d="M0 0H72M0 23H72"/>
 </g>
 {rail&&<>
 <use href="#rail" stroke="#463428" strokeWidth="22" fill="none"/>
 <use href="#rail" stroke="#be8653" strokeWidth="18" strokeDasharray="5 4" fill="none"/>
 <use href="#rail" stroke="#bdb7a2" strokeWidth="12" fill="none"/>
 <use href="#rail" stroke="#443629" strokeWidth="7" fill="none"/>
 <g className="little-train">
 <rect x="-49" y="-10" width="29" height="20" rx="3" fill="#864835" stroke="#3e271c" strokeWidth="3"/>
 <rect x="-17" y="-12" width="38" height="24" rx="4" fill="#283b40" stroke="#2e2420" strokeWidth="2"/>
 <rect x="-16" y="-10" width="15" height="20" fill="#a56132"/>
 <circle cx="12" r="5" fill="#302e26" stroke="#d2a462" strokeWidth="2"/>
 <circle cx="21" r="3" fill="#ffca69"/>
 </g>
 </>}
 {market&&each(6,i=><g transform={'translate('+(323+i*34)+' '+(310-Math.abs(3-i)*4)+')'}>
 <rect width="26" height="15" y="-5" fill="#703f2d"/>
 {each(5,k=><path d={'M'+k*5+' -13h5l-3 12h-5Z'} fill={k%2===0?'#ffe3ac':'#ae5233'}/>)}
 </g>)}
 {each(36,i=><use href="#fir" transform={'translate('+(i%2?788+i*13%51:10+i*23%32)+' '+(123+i*71%318)+') scale('+(0.6+i%6*.12)+')'}/>)}
 {[[115,122],[289,128],[499,114],[664,113],[263,223],[535,221],[113,355],[678,354],[380,393],[440,393],[191,407],[666,410]].map(([x,y],i)=><g key={i} transform={'translate('+x+' '+y+')'}>
 <use href="#fir" x="-17" y="4"/>{i*7%12<houses+1?<House w={.52} h={.56} roof={i%2?'#49616a':'#ac5033'}/>:<use href="#fir" x="5" y="10"/>}
 {i<houses-8&&<House x={21} y={14} w={.44} h={.45}/>}</g>)}
 {local&&[1,3,4].map(i=><g key={i} transform={'translate('+parcels[i].join(' ')+')'}><House x={-28}/><House x={26} y={15} roof="#485862"/><use href="#fir" x={-49} y={20}/></g>)}
 {buildings.includes('Barracks')&&<g>
 <path d="M166 426L408 406L648 426" fill="none" stroke="#534432" strokeWidth="17"/>
 {each(12,i=><path d={'M'+(170+i*42)+' '+(400+Math.abs(i-6)*3)+'v14'} stroke="#ad8d62" strokeWidth="20"/>)}
 <Spire x={351} y={437} size={.69}/><Spire x={469} y={437} size={.69}/>
 </g>}
 <g transform="translate(410 264)"><path d="M-97 0L0 -40L97 0L0 40Z" fill="#be9e6c" stroke="#765235" strokeWidth="5"/>{growth===0?<><House w={1.18} h={1.1} roof="#356f6a"/><path d="M0 -58V-89l21 7 -21 4" fill="#b7452b" stroke="#643820" strokeWidth="2"/></>:<Building name="Hall" level={growth>=6?3:growth>=3?2:1}/>}</g>
 </svg>
})
export function Townscape({c,plans,plots,layout,selected,choose,workers,local,view}:{view:boolean,c:Site,plans:readonly Plan[],plots:number[],layout:number[],selected:number,choose:(plot:number)=>void,workers:number,local:boolean}){
 const order=buildQueue(c)
 const finished=plans.filter((_,i)=>levelAt(c,plans,i)).map(p=>p[0])
 const growth=plans.reduce((sum,_,i)=>sum+levelAt(c,plans,i),0)
 return <div className="town-view" role="group" aria-label="Building plots">
 <Valley buildings={finished.join()} growth={growth} population={Math.min(12,workers)} local={local}/>
 {plots.map((plot,slot)=>{
 const i=layout[slot],level=i<0?0:levelAt(c,plans,i),active=i>=0&&c.active===i
 const name=i<0?'':plans[i][0],label=i<0?'Open plot':name+(level?' · '+['','I','II','III'][level]:'')
 if(view&&i<0)return null
 const [x,y]=parcels[plot]
 return <button type="button" key={plot} aria-label={label+' · '+districts[plot].name} aria-pressed={!view&&selected===plot} title={name||districts[plot].name}
  className={'parcel'+(active?' constructing':'')} style={{left:x/8.2+'%',top:y/4.28+'%'}} onClick={()=>choose(plot)}>
 <svg viewBox="-96 -110 192 158" aria-hidden="true">
 {!view&&<path className="lot-face" d="M-86 0L0 -38L86 0L0 38Z"/>}
 {i<0?<g><circle r="16" fill="#162f2a" stroke="#ffde91" strokeWidth="2"/><path fill="none" d="M-9 0H9M0 -9V9" stroke="#ffe4a6" strokeWidth="4"/></g>:level?<Building name={name} level={level}/>:<Scaffold progress={c.progress[i]/plans[i][1]}/>}
 {active&&level>0&&<g transform="translate(49 -10) scale(.64)"><Scaffold progress={0}/></g>}
 </svg>
 {!view&&i>=0&&<span>{active?'⚒ ':order.includes(i)?(order.indexOf(i)+1)+' · ':''}{label}</span>}
 </button>
 })}
 </div>
}
