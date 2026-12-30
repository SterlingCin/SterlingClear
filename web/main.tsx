import React, {useState, useEffect, FormEvent} from 'react'
import {createRoot} from 'react-dom/client'
import {createClient, Session} from '@supabase/supabase-js'
import './style.css'

const root = createRoot(document.getElementById('root')!)
const config = await fetch('/config').then(response=>response.json())
const {url,key,demo} = config
const db = demo ? null : createClient(url,key,{auth:{persistSession:false,detectSessionInUrl:false}})
type Card = {slot:number,balance:number,apr:number,minimum:number,ceiling:number}
type Row = {month:string,balance:number,interest:number,paid:Record<string,number>}
type Plan = {status:string,payoff:string|null,interest:number|null,rows:Row[],gap:number}
type Report = {debt:number,minimumDue:number,suggestedBudget:number,usage:number|null,individual:Record<string,number>,avalanche:Plan,snowball:Plan}
type Payment = {slot:number,amount:number,posted:string}
type Score = {observed:string,score:number}
const money = (value:number)=> (value/100).toLocaleString('en-US',{style:'currency',currency:'USD'})
const month = (value:string)=>new Date(value+'T00:00').toLocaleDateString('en-US',{month:'short',year:'numeric'})
const now = new Date()
const start = new Date(Date.UTC(now.getFullYear(),now.getMonth()+1,1)).toISOString().slice(0,10)
const units = (data:FormData,name:string)=> {
  const raw = String(data.get(name))
  if(!/^\d{1,6}(\.\d{1,2})?$/.test(raw)) throw Error()
  const [whole,fraction=''] = raw.split('.')
  return Number(whole+fraction.padEnd(2,'0'))
}
function Amount({name,label,value,min=0,max=999999.99}:{name:string,label:string,value?:number,min?:number,max?:number}) {
  return <label>{label}<input required type="number" inputMode="decimal" step=".01" name={name} min={min} max={max} defaultValue={value===undefined?'':value/100}/></label>
}
type Mode = 'login' | 'register' | 'send' | 'verify' | 'confirm' | 'change'
const actions = {
  login:'Sign in', register:'Create account', send:'Send email code',
  verify:'Unlock account', confirm:'Confirm email', change:'Save new password'
}
function Account({signedIn=false}:{signedIn?:boolean}){
  const [mode,setMode]=useState<Mode>(signedIn?'change':'login')
  const [email,setEmail]=useState('')
  const [busy,setBusy]=useState(false)
  const [message,setMessage]=useState('')
  const [visible,setVisible]=useState(false)
  const setup = mode==='register'||mode==='change'
  const code = mode==='verify'||mode==='confirm'
  const configured = new URL(url).hostname!=='example.invalid' && !key.startsWith('sb_publishable_test')
  function switchTo(next:Mode){
    setMode(next)
    setMessage('')
    setVisible(false)
  }
  async function submit(event:FormEvent<HTMLFormElement>){
    event.preventDefault()
    if(busy || !configured || !db) return
    const form=event.currentTarget
    const data=new FormData(form)
    const password=String(data.get('password')??'')
    const address=email.trim()
    if(setup){
      if(Array.from(password).length<15 || new TextEncoder().encode(password).length>72){
        setMessage('Use at least 15 characters and at most 72 bytes. Some characters use multiple bytes.')
        return
      }
      if(password!==data.get('repeat')){
        setMessage('Passwords do not match.')
        return
      }
    }
    setBusy(true)
    setMessage('')
    try {
      if(mode==='change'){
        const {error}=await db.auth.updateUser({password})
        if(error) throw error
        form.reset()
        setVisible(false)
        setMessage('Password updated.')
      } else if(mode==='register'){
        const {data:result,error}=await db.auth.signUp({email:address,password})
        if(error) throw error
        if(!result.session) switchTo('confirm')
      } else if(mode==='login'){
        const {error}=await db.auth.signInWithPassword({email:address,password})
        if(error) throw error
      } else if(mode==='send'){
        const {error}=await db.auth.signInWithOtp({email:address,options:{shouldCreateUser:false}})
        if(error && (error.status===429 || !error.status || error.status>=500)) throw error
        switchTo('verify')
      } else {
        const {error}=await db.auth.verifyOtp({email:address,token:String(data.get('code')).trim(),type:'email'})
        if(error) throw error
      }
    } catch(error){
      if(error && typeof error==='object' && 'status' in error && error.status===429)
        setMessage('Too many attempts. Wait before trying again.')
      else if(code) setMessage('Could not verify this code. Check it or request a fresh one.')
      else if(mode==='login') setMessage('Sign-in failed. Check your email and password or use an email code.')
      else if(setup) setMessage('Unable to save. Try a different passphrase or sign in again with an email code.')
      else setMessage('Unable to send a code. Please try again later.')
    } finally {setBusy(false)}
  }
  return <section className={signedIn?'account':'hero account'}>
    {!signedIn && <><small>FREE DEBT PLANNER</small><h1>Find your<br/>payoff path.</h1></>}
    <h2>{actions[mode]}</h2>
    {!configured && <p role="alert">Authentication is offline. Connect Sterling Clear to Supabase to enable accounts and email delivery.</p>}
    {mode==='send' && <p>Enter your account email to sign in without a password. You can then change your password in Account security.</p>}
    {code && <p>{mode==='confirm'?'Check your inbox for a confirmation code.':'If your account is eligible, a one-time code will arrive by email.'}</p>}
    <form key={mode} onSubmit={submit}>
      {!signedIn && <label>Email address<input required name="email" type="email" autoComplete="username" readOnly={code}
        value={email} onChange={event=>setEmail(event.target.value)}/></label>}
      {code && <label>Email code<input required name="code" autoComplete="one-time-code" inputMode="numeric" pattern="[0-9]{6,10}"/></label>}
      {(setup||mode==='login') && <>
        {setup && <span>Use a unique passphrase with at least 15 characters. A password manager can generate one.</span>}
        <label>{setup?'New password':'Password'}<input required name="password" type={visible?'text':'password'}
          autoComplete={setup?'new-password':'current-password'}/></label>
        {setup && <label>Confirm password<input required name="repeat" type={visible?'text':'password'} autoComplete="new-password"/></label>}
        <button className="link" type="button" onClick={()=>setVisible(!visible)}>{visible?'Hide password':'Show password'}</button>
      </>}
      <button disabled={busy||!configured}>{busy?'Please wait...':actions[mode]}</button>
    </form>
    <div role="status">{message}</div>
    {!signedIn && <nav aria-label="Account options">
      {mode!=='login' && <button disabled={busy} className="link" onClick={()=>switchTo('login')}>Back to sign in</button>}
      {mode==='login' && <button disabled={busy} className="link" onClick={()=>switchTo('register')}>Create account</button>}
      {mode!=='send' && <button disabled={busy} className="link" onClick={()=>switchTo('send')}>{code?'Request another code':'Use an email code'}</button>}
    </nav>}
  </section>
}
async function api(path:string,body?:unknown){
  const headers=new Headers({'Content-Type':'application/json'})
  if(db) headers.set('Authorization','Bearer '+(await db.auth.getSession()).data.session?.access_token)
  const result=await fetch('/api/'+path,{method:body?'POST':'GET',headers,body:JSON.stringify(body)})
  if(!result.ok) throw Error()
  return result.json()
}
function Comparison({report}:{report:Report}){
  const [index,setIndex]=useState(0)
  const {avalanche,snowball,debt}=report
  const paths=[avalanche,snowball]
  const count=Math.max(...paths.map(plan=>plan.rows.length))
  if(!count) return null
  const ceiling=Math.max(debt,...paths.flatMap(plan=>plan.rows.map(row=>row.balance)))
  const x=(step:number)=>4+step/count*312
  const y=(value:number)=>156-value/ceiling*148
  const balance=(plan:Plan,step:number)=>step===0?debt:
    plan.rows[step-1]?.balance ?? (plan.payoff?0:null)
  const date=(step:number)=>step===0?'Today':month((avalanche.rows[step-1]??snowball.rows[step-1]).month)
  const labels=['Avalanche','Snowball']
  const allocations=paths.map(plan=>plan.rows[0]?.paid)
  const slots=Object.keys(allocations[0]??{})
  const largest=Math.max(1,...allocations.flatMap(paid=>Object.values(paid??{})))
  function bars(title:string,values:number[],scale:number){
    return <div className="metric"><strong>{title}</strong>
      {values.map((value,path)=><div className="bar" key={path}>
        <span>{labels[path]}</span><div aria-hidden="true"><i style={{width:value/scale*100+'%'}}/></div>
        <b>{money(value)}</b>
      </div>)}
    </div>
  }
  return <section className="comparison" aria-label="Strategy comparison">
    <small>Projected debt</small>
    <h2>Balance over time</h2>
    <div className="legend"><span>Avalanche</span><span>Snowball</span></div>
    <div>{money(ceiling)}</div>
    <svg viewBox="0 0 320 164" role="img" aria-label="Projected balances from today. Use the month slider for exact amounts.">
      {[8,82,156].map(height=><path key={height} d={'M4 '+height+'h312'} stroke="#ccd6cb"/>)}
      {paths.map((plan,path)=>{
        const end=plan.payoff?count:plan.rows.length
        const points=Array.from({length:end+1},(_,step)=>x(step)+','+y(balance(plan,step)!))
        return <polyline key={path} points={points.join(' ')} fill="none" stroke={path?'#ac450d':'#086653'}
          strokeWidth={path?2:3.5} strokeDasharray={path?'6 4':undefined}/>
      })}
      <path d={'M'+x(index)+' 4v156'} stroke="currentColor" strokeDasharray="2 2"/>
      {paths.map((plan,path)=>{
        const amount=balance(plan,index)
        return amount===null?null:<circle key={path} cx={x(index)} cy={y(amount)} r={path?2:4} fill={path?'#ac450d':'#086653'}/>
      })}
    </svg>
    <div>$0</div>
    <input type="range" aria-label="Projection month" aria-valuetext={date(index)} min={0} max={count}
      value={index} onChange={event=>setIndex(event.target.valueAsNumber)}/>
    <div className="ends"><span>Today</span><span>{date(count)}</span></div>
    <div className="readout" aria-live="polite">
      <strong>{date(index)}</strong>
      {paths.map((plan,path)=>{
        const amount=balance(plan,index)
        return <div key={path}>{labels[path]} <b>{amount===null?'Unavailable':money(amount)}</b></div>
      })}
    </div>
    {paths.map((plan,path)=><div className="line" key={path}>{labels[path]}
      <b>{plan.payoff?'Payoff '+month(plan.payoff):plan.status}</b></div>)}
    {avalanche.interest!==null && snowball.interest!==null &&
      bars('Estimated total interest',[avalanche.interest,snowball.interest],Math.max(1,avalanche.interest,snowball.interest))}
    {allocations.every(Boolean) && <><h3>Payments for {date(1)}</h3>
      {slots.map(slot=><React.Fragment key={slot}>{bars('Card '+slot,allocations.map(paid=>paid[slot]),largest)}</React.Fragment>)}
    </>}
  </section>
}
function Schedule({title,plan}:{title:string,plan:Plan}){
  return <section><small>{title}</small><h2>{plan.payoff?month(plan.payoff):plan.status}</h2>
    {plan.interest!==null && <p>{money(plan.interest)} estimated interest</p>}
    {plan.gap>0 && <p>Increase the monthly budget by {money(plan.gap)} to cover minimums.</p>}
    {plan.rows.length>0 && <>
      <details><summary>Monthly projections</summary><div className="scroll">
      {plan.rows.map(row=><div key={row.month}><p>{month(row.month)} &middot; {money(row.balance)} left</p>
        <meter max={Math.max(1,...plan.rows.map(item=>item.balance))} value={row.balance}/>
        <div>Interest {money(row.interest)}</div>
        {Object.entries(row.paid).filter(([,value])=>value).map(([slot,value])=><div key={slot}>Card {slot} &middot; {money(value)}</div>)}</div>)}
      </div></details></>}
  </section>
}
const lessons={
  avalanche:'Avalanche sends extra money to the highest APR after covering minimums.',
  snowball:'Snowball targets the smallest balance first after covering minimums.',
  utilization:'Utilization compares balances with available credit limits. The overall figure uses the totals across all cards.'
}
const tips:Record<string,string>={
  cost:'With the same balance, a higher rate adds more interest. Compare projected interest across both plans.',
  motivation:'Closing out a small balance can make progress easier to see. The freed payment can go toward the next card.',
  ratio:'A card can exceed its limit. Its utilization can then rise above 100%.'
}
function Learn(){
  const [text,setText]=useState('')
  async function explain(topic:keyof typeof lessons){
    setText(lessons[topic])
    try {
      const {choice}=await api('learn/'+topic)
      if(Object.hasOwn(tips,choice)) setText(lessons[topic]+' AI-selected note: '+tips[choice])
    } catch { setText(lessons[topic]) }
  }
  return <section><h2>Learn the basics</h2>{(Object.keys(lessons) as (keyof typeof lessons)[]).map(topic=>
    <button key={topic} onClick={()=>explain(topic)}>{topic}</button>)}<p role="status">{text}</p></section>
}
function Dashboard(){
  const [cards,setCards]=useState<Card[]>([])
  const [payments,setPayments]=useState<Payment[]>([])
  const [scores,setScores]=useState<Score[]>([])
  const [budget,setBudget]=useState<number|null>(null)
  const [trial,setTrial]=useState<number|null>(null)
  const [report,setReport]=useState<Report>()
  const [busy,setBusy]=useState(true)
  const [error,setError]=useState('')
  const [revision,setRevision]=useState(0)
  async function load(){
    setReport(undefined)
    if(!db){
      setCards(config.cards)
      setBudget(config.monthly)
      setRevision(1)
      return
    }
    const [accounts,settings,history,results]=await Promise.all([
      db.from('cards').select('slot,balance,minimum,ceiling,apr').order('slot').throwOnError(),
      db.from('budgets').select('monthly').throwOnError(),
      db.from('payments').select('slot,posted,amount').order('posted',{ascending:false}).limit(50).throwOnError(),
      db.from('scores').select('observed,score').order('observed',{ascending:false}).limit(12).throwOnError()
    ])
    setCards(accounts.data)
    setBudget(settings.data[0]?.monthly??null)
    setPayments(history.data)
    setScores(results.data)
    setRevision(value=>value+1)
  }
  useEffect(()=>{load().catch(()=>setError('Could not load your data. Reload to retry.')).finally(()=>setBusy(false))},[])
  useEffect(()=>{
    if(!revision) return
    let active=true
    setReport(undefined)
    api('plan',{cards,monthly:trial??budget,start}).then(result=>{if(active)setReport(result)})
      .catch(()=>{if(active)setError('Projection unavailable. Refresh to retry.')})
    return ()=>{active=false}
  },[cards,budget,trial,revision])
  function save(kind:string,slot?:number){
    return async (event:FormEvent<HTMLFormElement>)=>{
      event.preventDefault()
      const data=new FormData(event.currentTarget)
      setBusy(true)
      setError('')
      try{
        if(kind==='trial'){setTrial(units(data,'monthly'));return}
        if(!db) return
        if(kind==='payment'){
          await db.rpc('record_payment',{card_slot:slot,cents:units(data,'amount'),token:crypto.randomUUID()}).throwOnError()
        } else if(kind==='cards'){
          await db.from(kind).upsert({slot,balance:units(data,'balance'),apr:units(data,'apr'),minimum:units(data,'minimum'),ceiling:units(data,'ceiling')}).throwOnError()
        } else if(kind==='scores'){
          await db.from(kind).upsert({observed:data.get('observed'),score:Number(data.get('score'))}).throwOnError()
        } else {
          await db.from('budgets').upsert({monthly:units(data,'monthly')}).throwOnError()
        }
        setTrial(null)
        await load()
      } catch {setError('Could not confirm the change. Check your inputs and refresh before retrying a payment.')}
      finally {setBusy(false)}
    }
  }
  function edit(slot:number,card?:Card){
    return <form onSubmit={save('cards',slot)}>
      <Amount name="balance" label="Balance ($)" value={card?.balance}/>
      <Amount name="apr" label="APR (%)" max={100} value={card?.apr}/>
      <Amount name="minimum" label="Minimum ($)" value={card?.minimum}/>
      <Amount name="ceiling" label="Credit limit ($)" min={0.01} value={card?.ceiling}/>
      <button>Save card {slot}</button></form>
  }
  return <><p role="alert">{error}</p>{busy && <p role="status">Updating...</p>}
    {revision>0 && <fieldset disabled={busy}>
    <section className="hero"><small>{demo?'DEMO / THREE SAMPLE CARDS':'CURRENT BALANCE'}</small><h1>{report?money(report.debt):'...'}</h1>
    {report?.usage!=null && <><meter max="100" value={Math.min(report.usage,100)}/><p>{report.usage}% credit utilization</p></>}
    {report && cards.length>0 && <>
      <h2>{demo?'Demo':budget===null?'Suggested':'Saved'} monthly budget &middot; {money(trial??budget??report.suggestedBudget)}</h2>
      <p>Minimums {money(report.minimumDue)}. {demo?'Try a different monthly payment to see how it changes both payoff dates. Refresh to start over.':'The starting estimate adds 20% to minimums, capped at the projected amount owed. Adjust it to fit your finances.'}</p>
      <a href="#paths" style={{color:'inherit'}}>Compare payoff charts</a>
    </>}
    {!demo && <form key={budget??report?.suggestedBudget} onSubmit={save('budgets')}><Amount name="monthly" label="Monthly budget including minimums ($)" value={budget??report?.suggestedBudget}/><button>Save budget</button></form>}</section>
    <section key={revision}><h2>{demo?'Sample cards':'Your cards'}</h2>{!demo && <p>Enter the balance, purchase APR, minimum payment and limit from your latest statement. Use a numbered slot for each card. Never enter card numbers, SSNs or banking credentials.</p>}
    {cards.map(card=><article key={card.slot}><div className="line"><b>Card {card.slot}</b>{money(card.balance)}</div>
      <p>{card.apr/100}% APR &middot; {money(card.minimum)} minimum &middot; {report?.individual[card.slot]}% used</p>
      {!demo && <details><summary>Update card</summary>{edit(card.slot,card)}</details>}
      {!demo && card.balance>0 && <details><summary>Record payment</summary><form onSubmit={save('payment',card.slot)}>
        <Amount name="amount" label="Already paid ($)" min={0.01} max={card.balance/100}/><button>Record</button></form></details>}</article>)}
    {!demo && cards.length<30 && <details open={!cards.length}><summary>Add a card</summary>{edit(Array.from({length:30},(_,index)=>index+1).find(slot=>!cards.some(card=>card.slot===slot))!)}</details>}</section>
    {cards.length>0 && <><h2 id="paths">Compare payoff paths</h2>
      <p>Starting {month(start)}. Estimates assume monthly interest, fixed APRs and minimums, and no new spending or fees. Actual statements may differ. Update balances to reconcile changes.</p>
      <section><form onSubmit={save('trial')}><Amount label="What if I paid each month ($)" name="monthly"/><button>Simulate</button></form>
      {trial!==null && <p>Previewing {money(trial)} per month <button onClick={()=>setTrial(null)}>Reset</button></p>}</section>
      {report && <><Comparison report={report} key={revision+'-'+trial}/>
        <div className="grid"><Schedule title="Avalanche" plan={report.avalanche}/><Schedule title="Snowball" plan={report.snowball}/></div></>}</>}
    {!demo && <><section><h2>Recent payments</h2>{!payments.length && <p>Record payments from your cards above.</p>}
      {payments.map((item,index)=><div className="line" key={index}>{item.posted.slice(0,10)} &middot; Card {item.slot}<b>{money(item.amount)}</b></div>)}</section>
    <section><h2>Credit score history</h2><form onSubmit={save('scores')}>
      <label>Date<input type="date" required name="observed"/></label><label>Score<input type="number" min="300" max="850" required name="score"/></label><button>Save score</button></form>
      {scores.map(item=><p key={item.observed}>{item.observed} &middot; {item.score}<meter min="300" max="850" value={item.score}/></p>)}</section></>}
    <Learn/></fieldset>}</>
}
function App(){
  const [session,setSession]=useState<Session|null>(null)
  useEffect(()=>{
    if(!db) return
    const {data}=db.auth.onAuthStateChange((_,current)=>setSession(current))
    return ()=>data.subscription.unsubscribe()
  },[])
  if(!db) return <main><header>Sterling Clear</header><Dashboard/></main>
  return <main><header>Sterling Clear {session && <button onClick={()=>{setSession(null);void db.auth.signOut({scope:'local'}).finally(()=>location.reload())}}>Sign out</button>}</header>
    {session?<React.Fragment key={session.user.id}>
      <details><summary>Account security</summary><Account signedIn/></details>
      <Dashboard/>
    </React.Fragment>:<Account/>}</main>
}
root.render(<App/>)
