import {expect,it} from 'vitest'
import {district,growthRate,income,newWorld,serialize,storedFood} from '../src/game'
import {goldRate} from '../src/realm'
import {advanceResearch,researchTarget,startDiscovery} from '../src/research'
import {changePolicy,policies} from '../src/tax'
import {budgetExample,practiceLesson,studyExample} from '../src/tutorials'

it('opens standalone lessons only in temporary worlds outside combat',()=>{
 const lesson=(search:string)=>practiceLesson(new URLSearchParams(search))
 expect(lesson('fresh=1&tutorial=economy')).toBe('economy')
 expect(lesson('fresh=1&tutorial=research')).toBe('research')
 expect(lesson('tutorial=economy')).toBeUndefined()
 expect(lesson('battle=1&fresh=1&tutorial=research')).toBeUndefined()
 expect(lesson('fresh=1&tutorial=other')).toBeUndefined()
})

it('compares the same income, growth and production as adopting each policy without locking taxes',()=>{
 const s=newWorld('quick',42),before=serialize(s)
 policies.forEach((_,i)=>{
   const budget=budgetExample(s,i)
   const actual=changePolicy(s,i)
   const rate=income(actual)
   expect(budget.revenue-budget.cost).toBe(budget.net)
   expect(budget.net).toBe(goldRate(actual))
   expect(budget.stored).toBe(storedFood(rate.supplies))
   expect(budget.growth).toBe(growthRate(actual,rate.supplies))
   expect(budget.production).toBe(district(actual).production)
 })
 expect(serialize(s)).toBe(before)
})

it('previews a discovery accurately without spending banked points or starting research',()=>{
 const s=newWorld('quick',42)
 s.research.bank=4
 s.campaign.cachePoints=3
 const before=serialize(s)
 expect(studyExample(s)).toBeUndefined()
 for(const id of s.research.offers){
   const preview=studyExample(s,id)!
   expect(preview.progress).toBe(4)
   expect(preview.cache).toBe(3)
   const started=startDiscovery(s,id)
   expect(studyExample(started)).toEqual(preview)
   advanceResearch(started,[])
   expect(preview.projected).toBe(started.research.active?.progress)
 }
 expect(serialize(s)).toBe(before)
})

it('caps research at its cost for immediate discoveries and cache-assisted completion',()=>{
 const s=newWorld('quick',42),id=s.research.offers[0],total=researchTarget(s,id)
 s.campaign.cachePoints=100
 expect(studyExample(s,id)?.projected).toBe(total)
 s.research.bank=total+5
 expect(studyExample(s,id)).toMatchObject({progress:total,projected:total,cache:0})
 expect(s.research.completed).toEqual([])
 expect(startDiscovery(s,id).research.completed).toContain(id)
})
