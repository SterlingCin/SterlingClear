import assert from 'node:assert/strict'
import {chromium} from 'playwright-core'

const origin='http://127.0.0.1:5080'
const project='https://okdpwjfalcdtgwurbjia.supabase.co'
assert.equal((await (await fetch(origin+'/config')).json()).url,project)
assert.equal(process.env.QA_EMAIL,'owner.qa@sterlingclear.test')
assert.ok(process.env.QA_PASSWORD)
const browser=await chromium.launch({channel:'msedge'})
try {
  const page=await browser.newPage({viewport:{width:375,height:812}})
  page.setDefaultTimeout(16000)
  await page.route('**/*',route=>[origin,project].includes(new URL(route.request().url()).origin)
    ?route.continue():route.abort())
  page.on('response',response=>{
    if(response.status()>=400) console.log(new URL(response.url()).pathname,response.status())
  })
  const click=name=>page.getByRole('button',{name,exact:true}).click()
  const chart=page.locator('.comparison')
  const first=page.locator('article').first()
  async function login(){
    await page.goto(origin)
    await page.fill('[name=email]',process.env.QA_EMAIL)
    await page.fill('[name=password]',process.env.QA_PASSWORD)
    await click('Sign in')
    await chart.waitFor()
    assert.equal(await page.locator('article').count(),10)
    assert.equal(await chart.locator('polyline').count(),2)
  }
  async function edit(from,to){
    await first.getByText('Update card').click()
    const balance=first.locator('[name=balance]')
    assert.equal(await balance.inputValue(),from)
    await balance.fill(to)
    await click('Save card 1')
    await first.getByText('$'+Number(to).toLocaleString('en-US',{minimumFractionDigits:2})).waitFor()
    await chart.waitFor()
  }
  await login()
  assert.equal(await page.locator('h1').innerText(),'$28,704.25')
  assert.equal(await page.locator('.hero input[name=monthly]').inputValue(),'1086')
  console.log(await chart.locator('.line').allTextContents(),await chart.locator('.metric').first().innerText())
  if(await page.getByText(/Suggested monthly budget/).count()){
    await click('Save budget')
    await page.getByText(/Saved monthly budget/).waitFor()
  }
  await edit('4280.35','4281.35')
  await page.getByText('$28,705.25',{exact:true}).first().waitFor()
  await click('Sign out')
  await page.locator('[name=email]').waitFor()
  await login()
  await page.getByText(/Saved monthly budget/).waitFor()
  assert.equal(await page.locator('h1').innerText(),'$28,705.25')
  await edit('4281.35','4280.35')
  assert.equal(await page.locator('h1').innerText(),'$28,704.25')
  await click('Sign out')
  await page.locator('[name=email]').waitFor()
  console.log('Owner login, budget, charts, card edits and persistence passed')
} finally {
  await browser.close()
}
