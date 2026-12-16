export function TowerArt({damaged=false}:{damaged?:boolean}){
 return <g stroke="#36281f" strokeWidth="2" strokeLinejoin="round">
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
   <path d="M0 -92V-108L28 -104L18 -99L0 -100" fill="#e64e2a"/>
   {damaged&&<path d="M-18 -45L-5 -34L-12 -22L3 -10L0 6" strokeWidth="5" fill="none"/>}
 </g>
}
