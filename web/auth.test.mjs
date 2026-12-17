import { chromium } from 'playwright-core'
import assert from 'node:assert/strict'

const browser = await chromium.launch({channel:'msedge'})
try {
  const page = await browser.newPage({viewport:{width:360,height:800}})
  page.setDefaultTimeout(5000)
  const calls=[]
  const email='planner@example.test'
  const password='test account passphrase'
  const user={id:'11111111-1111-4111-8111-111111111111',email}
  const session={user,access_token:'test.access.token',token_type:'bearer',refresh_token:'mock',expires_in:3600}
  await page.route('**/config',route=>route.fulfill({json:{url:'https://mock.supabase.co',key:'public-test'}}))
  await page.route('**/api/plan',route=>route.fulfill({status:503}))
  await page.route('https://mock.supabase.co/**',route=>{
    const path=new URL(route.request().url()).pathname
    const body=route.request().postDataJSON()
    if(path.startsWith('/rest'))return route.fulfill({json:[]})
    calls.push({path,body})
    if(path.endsWith('signup')||path.endsWith('/user'))return route.fulfill({json:user})
    if(path.endsWith('/otp'))return route.fulfill({json:{}})
    if(body?.token==='000000')return route.fulfill({status:400,json:{message:'Invalid code'}})
    return route.fulfill({json:session})
  })
  const click=name=>page.getByRole('button',{name,exact:true}).click()
  const fill=(name,value)=>page.locator('input[name="'+name+'"]').fill(value)
  const open=async()=>{
    await page.goto('http://127.0.0.1:5080/')
    await fill('email',email)
  }
  await open()
  await click('Create account')
  await fill('password','short')
  await fill('repeat','short')
  await click('Create account')
  await page.getByText(/Use at least 15/).waitFor()
  await fill('password',password)
  await click('Create account')
  await page.getByText('Passwords do not match.').waitFor()
  assert.equal(calls.length,0)
  await fill('repeat',password)
  await click('Create account')
  await fill('code','123456')
  assert.equal(calls.at(-1).path,'/auth/v1/signup')
  await click('Confirm email')
  await page.getByText('Account security').waitFor()
  await open()
  await fill('password',password)
  await click('Sign in')
  await page.getByText('Account security').waitFor()
  assert.equal(calls.at(-1).path,'/auth/v1/token')
  await open()
  await click('Use an email code')
  await click('Send email code')
  await fill('code','000000')
  assert.equal(calls.at(-1).body.create_user,false)
  await click('Unlock account')
  await page.getByText(/Could not verify/).waitFor()
  await fill('code','123456')
  await click('Unlock account')
  await page.getByText('Account security').click()
  await fill('password',password+' updated')
  await fill('repeat',password+' updated')
  await click('Save new password')
  await page.getByText('Password updated.').waitFor()
  assert.equal(calls.at(-1).body.password,password+' updated')
  console.log('Account browser checks passed')
} finally {
  await browser.close()
}
