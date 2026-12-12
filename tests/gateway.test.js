import {expect,it,vi,afterEach} from 'vitest'
import handler from '../api/council.js'
afterEach(()=>{vi.unstubAllGlobals();vi.unstubAllEnvs()})
const request={method:'POST',headers:{'content-type':'application/json'},body:{message:'build roads'}}
function response(){
 return {setHeader(){},status(code){return {end:()=>code}},json(value){return value}}
}
it('sends just the player message to the gateway and parses its proposal',async()=>{
 vi.stubEnv('AI_GATEWAY_API_KEY','test')
 const send=vi.fn(async()=>Response.json({choices:[{message:{content:'{"steward":"towns"}'}}]}))
 vi.stubGlobal('fetch',send)
 expect(await handler(request,response())).toEqual({steward:'towns'})
 const body=JSON.parse(send.mock.calls[0][1].body)
 expect(body.messages[1]).toEqual({role:'user',content:'build roads'})
})
it('rejects oversized input and signals local fallback on service failure',async()=>{
 vi.stubEnv('AI_GATEWAY_API_KEY','test')
 vi.stubGlobal('fetch',async()=>new Response('',{status:503}))
 expect(await handler({...request,body:{message:'x'.repeat(301)}},response())).toBe(400)
 expect(await handler(request,response())).toBe(503)
})
