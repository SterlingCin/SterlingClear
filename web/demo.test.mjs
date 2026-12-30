import {chromium} from 'playwright-core'
import assert from 'node:assert/strict'
import {fileURLToPath} from 'node:url'

const origin = new URL(process.env.DEMO_URL ?? 'http://127.0.0.1:5090').origin
const browser = await chromium.launch({channel:'msedge'})
try {
  const page = await browser.newPage({viewport:{width:390,height:844},reducedMotion:'reduce'})
  const external = new Set()
  await page.route('**/*',route=>{
    const host = new URL(route.request().url()).origin
    if(host===origin) return route.continue()
    external.add(host)
    return route.abort()
  })
  assert.equal((await page.request.get(origin+'/health')).status(),200)
  const config = await (await page.request.get(origin+'/config')).json()
  assert.deepEqual(Object.keys(config).sort(),['cards','demo','monthly'])
  assert.equal(config.demo,true)
  await page.goto(origin)
  const chart=page.locator('.comparison')
  await chart.waitFor()
  assert.equal(await page.locator('article').count(),3)
  assert.equal(await page.locator('h1').innerText(),'$7,250.00')
  assert.equal(await page.locator('[type=password]').count(),0)
  assert.equal(await page.locator('polyline').count(),2)
  assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth))
  const capture = async (name,options)=>{
    if(process.argv.includes('--screenshots')){
      const path=fileURLToPath(new URL('../docs/screenshots/'+name+'.png',import.meta.url))
      await page.screenshot({path,animations:'disabled',fullPage:true,...options})
    }
  }
  const cards=await page.locator('section').nth(1).boundingBox()
  await capture('dashboard',{clip:{x:0,y:0,width:390,height:cards.y+cards.height+16}})
  const slider=chart.getByRole('slider')
  const original=Number(await slider.getAttribute('max'))
  await page.setViewportSize({width:940,height:950})
  await slider.focus()
  for(let step=0;step<12;step++) await slider.press('ArrowRight')
  await slider.evaluate(element=>element.blur())
  const clip=await chart.evaluate(element=>{
    const box=element.getBoundingClientRect()
    const bottom=element.querySelector('h3').getBoundingClientRect().top
    return {x:box.left,y:box.top+scrollY,width:box.width,height:bottom-box.top}
  })
  await capture('payoff',{clip})
  async function simulate(value){
    await page.getByLabel('What if').fill(value)
    await page.getByRole('button',{name:'Simulate'}).click()
  }
  await simulate('550')
  await page.waitForFunction(max=>Number(document.querySelector('.comparison input')?.max)<max,original)
  await simulate('100')
  await page.getByText(/Increase the monthly budget/).first().waitFor()
  assert.equal(await chart.count(),0)
  await page.getByRole('button',{name:'Reset'}).click()
  await chart.waitFor()
  assert.equal(Number(await slider.getAttribute('max')),original)
  assert.deepEqual([...external],[])
  console.log('Demo dashboard, simulation, shortfall, reset and network isolation passed')
} finally {
  await browser.close()
}
