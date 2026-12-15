import {memo} from 'react'
import {planAt,floorOf,isCenter,streetPlot,buildQueue,districts,levelAt,type Plan,type Site} from './development'
import './townscape.css'

const parcels=[[205,158],[410,137],[615,158],[156,263],[664,263],[282,358],[538,358],[410,249]]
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
 if(name==='Watchtower')return <g stroke="#36281f" strokeWidth="2" strokeLinejoin="round">
   <ellipse cx="8" cy="-2" rx="60" ry="19" fill="#2b221e66" stroke="none"/>
   {level>=2&&<Spire x={-34} y={0} size={.64}/>}
   {level>=3&&<Spire x={35} y={-4} size={.68}/>}
   <path fill="#b88253" d="M-30 -4L-19 -59H19L30 -4L0 10Z"/>
   <path fill="#5d463e" d="M0 10V-51L19 -59L30 -4Z"/>
   <path fill="none" stroke="#664332" d="M-25 -17L0 -5L25 -17M-23 -35L0 -24L23 -35"/>
   <path fill="#23393c" d="M-12 4V-13L-5 -10V7M6 -28V-40L12 -43V-31"/>
   <path fill="#49605c" d="M-30 -63V-54L0 -41L30 -54V-63Z"/>
   <path fill="#ffda78" d="M-24 -79V-61L0 -51L24 -61V-79Z"/>
   <path d="M-14 -72V-57M0 -69V-51M14 -72V-57" strokeWidth="4"/>
   <path fill="#3d686a" d="M-33 -78L0 -93L33 -78L0 -65Z"/>
   <path fill="#244347" d="M0 -93L33 -78L0 -65Z"/>
   <path stroke="#ffc969" strokeWidth="3" d="M-32 -77L0 -64L32 -77" fill="none"/>
   <path d="M0 -92V-108L28 -104L18 -99L0 -100" fill="#cc4632"/>
 </g>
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
// The lower streets remain visible between the elevated stations.
function HighCity({streets,platforms}:{platforms:number[],streets:{name:string,level:number}[]}){
 const height=floorOf(platforms[0])
 const sky=['#446e79','#385775','#373963','#222e56'][Math.min(height-1,3)]
 return <svg className="town-valley" viewBox="0 0 820 428" aria-hidden="true">
 <defs>
   <linearGradient id="haze" x2="0" y2="1"><stop stopColor={sky}/><stop offset=".27" stopColor={height>2?'#ca998d':'#f4c98c'}/><stop offset=".65" stopColor="#897960"/><stop offset="1" stopColor="#152e39"/></linearGradient>
   <linearGradient id="copper" x2="1" y2="0"><stop stopColor="#563628"/><stop offset=".24" stopColor="#f1ba71"/><stop offset=".48" stopColor="#96643c"/><stop offset="1" stopColor="#45262a"/></linearGradient>
   <pattern id="gallery" width="21" height="20" patternUnits="userSpaceOnUse"><path d="M0 1H21M2 3L18 19M2 19L18 3" stroke="#c5995c" strokeWidth="2"/></pattern>
   <pattern id="windows" width="13" height="17" patternUnits="userSpaceOnUse"><path d="M5 3v7" stroke="#ffdc94" strokeWidth="4"/></pattern>
   <g id="spire-city"><path fill="#364647" d="M-22 0v-122h8v-26h8l6-58 6 58h8v26h8V0Z"/><path fill="url(#windows)" d="M-18 -114h36V0h-36Z"/><path fill="#1c3033" d="M0 0v-200l6 52h8v26h8V0Z"/><path stroke="#ca9152" strokeWidth="4" d="M-26-120h52M-16-146h32M-25-76h50"/></g>
   <g id="sky-pier" stroke="#1a2526" strokeWidth="3">
    <path d="M-43 0h86l-10 240h-66Z" fill="#253739"/>
    <path d="M-30 0h60v241h-60Z" fill="url(#gallery)"/>
    {[-39,39].map(x=><rect key={x} x={x-7} width="14" height="246" fill="url(#copper)"/>)}
    <path d="M-113 0l65 65h96l65-65M-96 9l48 85h96L96 9" stroke="#273535" strokeWidth="14" fill="none"/>
    <path d="M-107 0l59 61h96l59-61M-49 100h98M-49 186h98" stroke="#d89852" strokeWidth="6" fill="none"/>
    <path d="M0 0v252" stroke="#132b33" strokeWidth="25"/>
    <path d="M-10 0v252M10 0v252" stroke="#78cbba" strokeWidth="2"/>
    <g className="deck-lift"><rect x="-12" width="24" height="30" rx="4" fill="#c87938"/><path stroke="#fff2b9" d="M-7 8h14M-7 15h14"/></g>
    <path d="M-127 0v23L0 72l127-49V0Z" fill="#385150"/>
    <path d="M-127 13L0 64l127-51" fill="none" stroke="#eca854" strokeWidth="5"/>
    <path d="M-130 0L0-49 130 0 0 50Z" fill="#cea677" strokeWidth="5"/>
    <path d="M-118 0L0-43 118 0 0 44Z" fill="#826946" stroke="#f4ce83" strokeWidth="2"/>
    {[-1,1].map(sign=><g key={sign} transform={'scale('+sign+' 1)'}><path d="M107 7v-21h9V3Z" fill="#384747"/><circle cx="111" cy="-16" r="5" fill="#ffeb9b"/></g>)}
   </g>
 </defs>
 <rect width="820" height="428" fill="url(#haze)"/>
 <circle cx="568" cy={77+Math.min(height-1,4)*12} r="49" fill="#ffe6a6"/>
 {height>1&&each(Math.min(height*10,60),i=><circle cx={i*137%820} cy={i*47%82} r={i%3?.85:1.4} fill="#fff4ce" opacity=".7"/>)}
 {each(4,i=><path d={'M'+(i*215-60)+' '+(46+i%3*24)+'l180 -5 -80 -4 -12 -7 -32 7Z'} fill="#fff1c7" opacity=".32"/>)}
 {each(28,i=><use href="#spire-city" opacity=".23" transform={'translate('+i*31+' 187) scale('+(0.45+i*7%11*.044)+')'}/>)}
 {each(16,i=><use href="#spire-city" opacity=".58" transform={'translate('+i*54+' 264) scale('+(0.66+i*5%7*.073)+')'}/>)}
 <path d="M0 250Q294 163 820 274" fill="none" stroke="#403a33" strokeWidth="10"/>
 {each(12,i=><use href="#spire-city" transform={'translate('+i*74+' 407) scale('+(0.6+i*3%8*.11)+')'}/>)}
 {each(29,i=><House x={i*30} y={290+i*13%82} w={.68} h={.85+i%4*.12} roof={i%2?'#395963':'#964d36'}/>)}
 <path d="M0 313Q409 252 820 305V428H0Z" fill="#132b36" opacity=".38"/>
 <path d="M-30 353Q409 251 850 353" stroke="#202b28" strokeWidth="17" fill="none"/>
 <path d="M-30 346Q409 244 850 346" stroke="#f1ba6d" strokeWidth="3" fill="none"/>
 <g className="deck-tram"><rect x="-34" y="-16" width="68" height="16" rx="6" fill="#924737" stroke="#1d2829" strokeWidth="3"/><path d="M-28 -9h56" strokeDasharray="6 3" strokeWidth="6" stroke="#ffedaa"/></g>
 {streets.map(({name,level},i)=><g key={i} transform={'translate('+(65+i*690/Math.max(1,streets.length-1))+' '+(414-i%2*17)+') scale(.83)'}><Building name={name} level={level}/></g>)}
 {each(15,i=><House x={i*60} y={454-i%3*8} w={1.06} h={1.1} roof={i%3?'#344950':'#943e32'}/>)}
 {platforms.filter(p=>!isCenter(p)).map(p=><g key={p}>
   {[16,10,5].map((width,i)=><path key={i} d={'M410 249L'+parcels[streetPlot(p)].join(' ')} stroke={['#172929','#cf9351','#465a56'][i]} strokeWidth={width}/>)}
 </g>)}
 {[...platforms].sort((a,b)=>parcels[streetPlot(a)][1]-parcels[streetPlot(b)][1]).map(p=>
   <use key={p} href="#sky-pier" transform={'translate('+parcels[streetPlot(p)].join(' ')+') scale('+(isCenter(p)?'.87':'.74')+')'}/>)}
 </svg>
}

function ElevatedBuilding({name,level}:{name:string,level:number}){
 const type=name==='Glasshouse'?'Granary':name==='Steelworks'?'Workshop':name==='Observatory'?'Archive':'Exchange'
 return <>
  <g transform="translate(0 3) scale(.92)"><Building name={type} level={level}/></g>
  {name==='Glasshouse'&&<g stroke="#e0d4a5" strokeWidth="2">
    <path d="M-59-8a59 64 0 0 1 118 0Q0 20-59-8Z" fill="#3eaca8" fillOpacity=".68"/>
    <path d="M-35-2Q-35-72 0-72T35-2M0-72V6M-52-38Q0-20 52-38" fill="none"/>
    {each(5,i=><path fill="#799642" stroke="#24423b" d={'M'+(i*17-36)+' 2l-9 -20 9 4 5 -12 6 12Z'}/>)}
   </g>}
  {name==='Observatory'&&<g transform="translate(23 -48)" stroke="#282e34" strokeWidth="2">
   <path d="M-27 0a27 28 0 0 1 54 0Z" fill="#4ea3a3"/><path d="M-31 0h62" stroke="#e6ac56" strokeWidth="6"/>
   <path d="M-4 -23l41 -29 9 13L3 -13Z" fill="#ce8b41"/><path d="M34-56l16 21" strokeWidth="7"/>
  </g>}
  {name==='Steelworks'&&<g transform="translate(32 -6)"><path d="M-12 1v-41h27V1Z" fill="#493d39" stroke="#191e20" strokeWidth="3"/><path d="M-7-3v-19H9v19Z" fill="#ff8232"/><path d="M-2-3v-14H5v14Z" fill="#ffe37a"/></g>}
  {name==='Sky market'&&<g><Spire x={-38} y={-6} size={.8}/><Spire x={38} y={-6} size={.8}/><path d="M-37 -66Q0 -42 37 -66" fill="none" stroke="#ffd483" strokeWidth="4" strokeDasharray="4 3"/></g>}
 </>
}
export function Townscape({powered,c,plans,plots,layout,selected,choose,workers,local,view,upper,raised,raising}:{powered:boolean,upper:boolean,raised:boolean,raising:boolean,view:boolean,c:Site,plans:readonly Plan[],plots:number[],layout:number[],selected:number,choose:(plot:number)=>void,workers:number,local:boolean}){
 const order=buildQueue(c),current=floorOf(selected)
 const buildings=layout.filter(i=>i>=0&&levelAt(c,plans,i))
 const finished=buildings.map(i=>planAt(c,plans,i)[0])
 const growth=buildings.reduce((sum,i)=>sum+levelAt(c,plans,i),0)
 return <div className={'town-view'+(powered?' electrified':'')+(upper?' high-city':'')} role="group" aria-label={upper?'Level '+(current+1)+' plots':'Building plots'}>
 {upper?<HighCity platforms={plots.filter(p=>floorOf(p)===current)} streets={layout.filter((_,j)=>floorOf(plots[j])===current-1&&!isCenter(plots[j])).map(i=>({name:planAt(c,plans,i)[0],level:levelAt(c,plans,i)}))}/>:
 <Valley buildings={finished.join()} growth={growth} population={Math.min(12,workers)} local={local}/>}
 {!upper&&(raised||raising)&&<svg className="skyline-works" viewBox="0 0 820 428" aria-hidden="true">
   {[0,1].map(i=><g key={i} transform={i?'translate(820) scale(-1 1)':''}>
     <path d="M15 0V310H43V0M0 6L135 0 33 87Z" stroke="#2d3636" strokeWidth="6" fill="#8b633e"/>
     {each(8,j=><path d={'M14 '+j*38+'l30 38m-30 0 30 -38'} stroke="#f5bd6f" strokeWidth="3"/>)}
     {raised&&<path d="M29 15V302" stroke="#81e4d7" strokeWidth="4"/>}
   </g>)}
   {raised?<path d="M0 0H820L700 29H120Z" fill="#244448" stroke="#ce9450" strokeWidth="5"/>:<path d="M0 0Q410 96 820 0" fill="none" stroke="#33281e" strokeWidth="4"/>}
 </svg>}
 {plots.map((plot,slot)=>{
 if(floorOf(plot)!==current)return null
 const i=layout[slot],level=i<0?0:levelAt(c,plans,i),active=i>=0&&c.active===i
 const name=i<0?'':planAt(c,plans,i)[0],label=i<0?'Open plot':name+(level?' · '+['','I','II','III'][level]:'')
 if(view&&i<0)return null
 const [x,y]=parcels[streetPlot(plot)]
 return <button type="button" key={plot} aria-label={label+' · '+districts[streetPlot(plot)].name} aria-pressed={!view&&selected===plot} title={name||districts[streetPlot(plot)].name}
  className={'parcel'+(isCenter(plot)?' centerpiece':'')+(active?' constructing':'')} style={{left:x/8.2+'%',top:y/4.28+'%'}} onClick={()=>choose(plot)}>
 <svg viewBox="-96 -110 192 158" aria-hidden="true">
 {!view&&<path className="lot-face" d="M-86 0L0 -38L86 0L0 38Z"/>}
 {i<0?<g><circle r="16" fill="#162f2a" stroke="#ffde91" strokeWidth="2"/><path fill="none" d="M-9 0H9M0 -9V9" stroke="#ffe4a6" strokeWidth="4"/></g>:level?isCenter(plot)?<ElevatedBuilding name={name} level={level}/>:<Building name={name} level={level}/>:<Scaffold progress={c.progress[i]/planAt(c,plans,i)[1]}/>}
 {powered&&level>0&&<g className="electric-lamp" transform="translate(-54 9)">
   <path stroke="#332920" strokeWidth="4" d="M0 0v-28h8"/>
   <path stroke="#ffd47b" strokeWidth="1.3" d="M0 0v-28h8"/>
   <circle cx="8" cy="-25" r="4" fill="#abfffa" stroke="#307981"/>
 </g>}
 {active&&level>0&&<g transform="translate(49 -10) scale(.64)"><Scaffold progress={0}/></g>}
 </svg>
 {!view&&isCenter(plot)&&i<0&&<span>Center</span>}
 {!view&&i>=0&&<span>{active?'⚒ ':order.includes(i)?(order.indexOf(i)+1)+' · ':''}{label}</span>}
 </button>
 })}
 </div>
}
