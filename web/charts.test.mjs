import {chromium} from 'playwright-core'
import {preview} from 'vite'
import {execFileSync} from 'node:child_process'
import assert from 'node:assert/strict'

const fixture = execFileSync('dotnet',['run','--project','../tests','--','--chart-fixtures'],{encoding:'utf8'})
const {cards,plans} = JSON.parse(fixture.trim().split('\n').at(-1))
const server = await preview({build:{outDir:'../api/wwwroot'},preview:{host:'127.0.0.1',port:4180}})
const browser = await chromium.launch({channel:'msedge'})
try {
  const page=await browser.newPage({viewport:{width:360,height:800}})
  page.setDefaultTimeout(6000)
  const email='planner@example.test'
  const user={id:'11111111-1111-4111-8111-111111111111',email}
  const session={user,access_token:'mock.access.token',token_type:'bearer',refresh_token:'mock',expires_in:3600}
  await page.route('**/config',route=>route.fulfill({json:{url:'https://mock.supabase.co',key:'public-test'}}))
  await page.route('https://mock.supabase.co/**',route=>{
    const path=new URL(route.request().url()).pathname
    const data={cards,budgets:[{monthly:5000}]}
    return route.fulfill({json:path.startsWith('/auth/')?session:data[path.split('/').at(-1)]??[]})
  })
  await page.route('**/api/plan',route=>{
    const input=route.request().postDataJSON()
    assert.deepEqual(input.cards,cards)
    return route.fulfill({json:plans[input.monthly]})
  })
  await page.goto(server.resolvedUrls.local[0])
  await page.fill('[name=email]',email)
  await page.fill('[name=password]','test account passphrase')
  await page.getByRole('button',{name:'Sign in',exact:true}).click()
  const chart=page.locator('.comparison')
  await chart.waitFor()
  for(const width of [360,1280]){
    await page.setViewportSize({width,height:800})
    assert.ok(await chart.evaluate(node=>node.scrollWidth<=node.clientWidth && node.getBoundingClientRect().right<=innerWidth))
  }
  assert.equal(await chart.locator('polyline').count(),2)
  assert.deepEqual(await chart.locator('.metric b').allTextContents(),['$1.83','$2.13','$40.00','$20.00','$10.00','$30.00'])
  await chart.getByRole('slider').press('ArrowRight')
  assert.deepEqual(await chart.locator('.readout b').allTextContents(),['$81.00','$81.00'])
  await chart.getByRole('slider').press('ArrowRight')
  assert.deepEqual(await chart.locator('.readout b').allTextContents(),['$31.61','$31.81'])
  async function simulate(amount){
    await page.getByLabel('What if').fill(amount)
    await page.getByRole('button',{name:'Simulate'}).click()
  }
  await simulate('150')
  await page.waitForSelector('.comparison input[max="1"]')
  await simulate('15')
  await page.getByText(/Increase the monthly budget by \$5/).first().waitFor()
  assert.equal(await chart.count(),0)
  await page.getByRole('button',{name:'Reset'}).click()
  await page.waitForSelector('.comparison input[max="3"]')
  console.log('Mobile and desktop chart checks passed')
} finally {
  await browser.close()
  await server.close()
}
