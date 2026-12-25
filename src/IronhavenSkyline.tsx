// A small, self-contained engraving for the opening dispatch.
export function IronhavenSkyline(){
 return <svg className="ironhaven-skyline" viewBox="0 0 720 178" aria-hidden="true" preserveAspectRatio="xMidYMid slice">
  <defs>
   <linearGradient id="dawn" x2="0" y2="1">
    <stop stopColor="#376165"/><stop offset=".66" stopColor="#d79962"/><stop offset="1" stopColor="#efbb75"/>
   </linearGradient>
   <pattern id="windows" width="11" height="12" patternUnits="userSpaceOnUse"><path fill="#ffd084" d="M2 2h3v5H2z"/></pattern>
   <pattern id="engraving" width="5" height="5" patternUnits="userSpaceOnUse"><path stroke="#203834" strokeWidth=".9" d="M0 5 5 0"/></pattern>
   <g id="works">
    <path d="M0 0v-26l21-12v12l21-12v12l22-12v38zM9-26 12-68h7l2 42M28-27l3-57h8l2 57"/>
    <path fill="url(#windows)" d="M6-23h52v20H6z"/>
    <path d="M10-64h10m10-14h10m-29 19h9m10-14h10" stroke="#d69456" strokeWidth="2"/>
   </g>
   <g id="spire">
    <path d="M-10 0v-55h-4l5-9v-15l4-4 5-29 5 29 4 4v15l5 9h-4V0Z"/>
    <path d="M-6-53H6v41H-6z" fill="url(#windows)"/><path stroke="#ecc98d" d="M-9-64H8M-4-76h8"/>
   </g>
   <g id="viaduct"><path fill="none" stroke="currentColor" strokeWidth="11" d="M0 52V30a23 23 0 0 1 46 0v22"/><path d="M-1 0h48v12H-1z"/></g>
  </defs>
  <path fill="url(#dawn)" d="M0 0h720v178H0z"/>
  <circle cx="358" cy="98" r="89" fill="none" stroke="#ffd78f" strokeWidth=".8"/>
  <circle cx="358" cy="98" r="81" fill="none" stroke="#f6cc86" strokeWidth="3" strokeDasharray="1 5"/>
  <circle cx="358" cy="98" r="74" fill="#ffe3a2"/>
  <g stroke="#ffdb9f" opacity=".46"><path d="M0 58h184m-115-8h178m97 4h200m-90-5h164M572 40h148M13 86h306m109-8h292M190 32h80"/></g>
  <path fill="#8c7662" d="M0 39 76 82l45-19 64 45 61-21 28 17 89 14 102-23 32-24 42 18 63-44 44 26 74-29v136H0z"/>
  <path fill="#455b53" d="M0 82 95 94l31 27 60-21 25 12 44-11 50 37 114-32 22 6 84-23 60 15 77-43 58 9v108H0z"/>
  <g fill="#334e49">
   {Array.from({length:34},(_,i)=><rect key={i} x={i*22} y={118-i*17%23} width={18+i%8} height="65"/>)}
   <use href="#works" transform="translate(227 133) scale(.73)"/><use href="#works" transform="translate(495 129) scale(.81)"/>
   <use href="#spire" transform="translate(390 127) scale(.59)"/><use href="#spire" transform="translate(277 132) scale(.49)"/>
  </g>
  <g fill="none" stroke="#2b4845" opacity=".58" strokeLinecap="round">
   <path d="M177 58q-11-17-40-12T90 30 20 20M484 53q17-16 42-16t49-17 81-6" strokeWidth="10"/>
   <path d="M176 50q-16-15-39-13T95 23 54 14M482 44q17-14 43-15t46-16" strokeWidth="4"/>
  </g>
  <g fill="#162f2e">
   <use href="#works" x="141" y="145"/><use href="#works" x="450" y="140"/>
   <path d="M288 156v-45h13v-9h14v-7h13V71h6a24 24 0 0 1 48 0h6v24h13v7h14v9h13v45Z"/>
   <use href="#spire" x="312" y="147"/><use href="#spire" x="404" y="147"/>
   <path fill="#d49a54" d="M334 70a24 24 0 0 1 48 0h-2a22 22 0 0 0-44 0zM328 75h60v2h-60z"/>
   <path d="M358 46V14" stroke="#172e2e" strokeWidth="2"/><path fill="#aa492b" d="M359 15q14 9 34 4l-10 7 5 5q-18 2-29-5z"/>
   <path d="M324 104h68v24h-68z" fill="url(#windows)"/>
   <circle cx="358" cy="90" r="9" fill="#f8c66d"/><path stroke="#463b2d" strokeWidth="2" d="M358 84v6l5 2"/>
   <path stroke="#162f2e" fill="none" d="M180 74Q260 153 310 68M405 75q45 64 83-4M176 91Q260 138 310 77M405 83q42 69 83 2"/>
   <path d="M0 120h76v-12h36v16h70v16h121v38H0zm720-6h-87v-14h-40v27h-68v5h-118v46h313z"/>
  </g>
  <g color="#0a2221" fill="currentColor">
   {Array.from({length:16},(_,i)=><use key={i} href="#viaduct" x={i*46-8} y="136"/>)}
   <use href="#works" x="67" y="170"/><use href="#works" x="563" y="157"/>
   <path d="M0 141h720" stroke="#c58f53" strokeWidth="2"/>
  </g>
  <path fill="url(#engraving)" opacity=".32" d="M0 0h720v178H0z"/>
 </svg>
}
