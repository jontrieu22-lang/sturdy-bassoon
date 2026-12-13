import {factionAt} from './provinces'
import {influence,rivalLand,rivalOwner,tileById,type State,type Tile} from './game'

export function allegiance(s:State,t:Tile){
  return influence(s,t)?'home':rivalLand(s,t)?'rival':undefined
}
const sides=[[1,0],[0,1],[-1,1],[-1,0],[0,-1],[1,-1]]
export function territory(s:State){
  const ownership=new Map<string,string>()
  for(const id of s.explored){
    const owner=allegiance(s,tileById(id,s)!)
    if(owner)ownership.set(id,owner==='home'?owner:rivalOwner(s,tileById(id,s)!)??owner)
  }
  return [...ownership].map(([id,owner])=>{
    const t=tileById(id,s)!
    const edges=sides.flatMap(([dq,dr],i)=>{
      const neighbor=ownership.get(`${t.q+dq},${t.r+dr}`)
      return neighbor===owner?[]:[i]
    })
    return {t,owner:owner==='home'?'home':'rival',side:owner,edges}
  })
}

// Both boards use point-up axial hexes. Project a single continuous perimeter
// above the relief so cliffs and buildings cannot interrupt a boundary.
export function borderLayer(host:HTMLElement){
  const canvas=document.createElement('canvas')
  canvas.className='territory-layer'
  canvas.setAttribute('aria-hidden','true')
  host.append(canvas)
  const ctx=canvas.getContext('2d')!
  let last:State|undefined
  let tiles:ReturnType<typeof territory>=[]
  function draw(s:State,center:(tile:Tile)=>{x:number,y:number},radius:number,vertical:number){
    if(last!==s){tiles=territory(s);last=s}
    const ratio=Math.min(devicePixelRatio,2),w=host.clientWidth,h=host.clientHeight
    if(canvas.width!==Math.round(w*ratio)||canvas.height!==Math.round(h*ratio)){
      canvas.width=Math.round(w*ratio);canvas.height=Math.round(h*ratio)
    }
    ctx.setTransform(ratio,0,0,ratio,0,0)
    ctx.clearRect(0,0,w,h)
    ctx.lineCap='round'
    const width=Math.max(2.4,Math.min(5,radius*.068))
    for(const side of new Set([...tiles.map(t=>t.side).filter(key=>key!=='home'),'home'])){
      const area=new Path2D(),outline=new Path2D()
      for(const {t,side:owner,edges} of tiles){
        if(owner!==side)continue
        const {x,y}=center(t)
        if(x < -radius||y < -vertical||x>w+radius||y>h+vertical)continue
        const points=sides.map((_,i)=>{
          const a=(i-.5)*Math.PI/3
          return [x+radius*Math.cos(a),y+vertical*Math.sin(a)] as const
        })
        area.moveTo(...points[0])
        for(const p of points.slice(1))area.lineTo(...p)
        area.closePath()
        for(const i of edges){
          outline.moveTo(...points[i]);outline.lineTo(...points[(i+1)%6])
        }
      }
      const home=side==='home',color=factionAt(side)?.color??'#ff7960'
      ctx.fillStyle=home?'rgba(30,117,255,.21)':color+'31'
      ctx.fill(area)
      ctx.strokeStyle=home?'#102c53':'#571913'
      ctx.lineWidth=width+2.5;ctx.stroke(outline)
      ctx.strokeStyle=home?'#6ecaff':color
      ctx.lineWidth=width;ctx.stroke(outline)
    }
  }
  return {draw,remove:()=>canvas.remove()}
}
