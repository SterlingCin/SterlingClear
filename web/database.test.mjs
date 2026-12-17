import {PGlite} from '@electric-sql/pglite'
import {readFile} from 'node:fs/promises'
import assert from 'node:assert/strict'
const db=new PGlite()
const alice='11111111-1111-4111-8111-111111111111'
const bob='22222222-2222-4222-8222-222222222222'
await db.exec(`create role authenticated;
create role anon;
create schema auth;
create table auth.users(id uuid primary key);
insert into auth.users values ('${alice}'), ('${bob}');
create function auth.uid() returns uuid language sql as $$select current_setting('test.uid')::uuid$$;
grant usage on schema auth to authenticated;`)
await db.exec(await readFile(new URL('../schema.sql',import.meta.url),'utf8'))
await db.exec(`set role authenticated; set test.uid='${alice}';
insert into cards(slot,balance,apr,minimum,ceiling) values(1,10000,1500,500,20000);
insert into budgets(monthly) values(1000);
insert into scores(observed,score) values(current_date,700);`)
const post = amount=>db.query('select record_payment(1,$1,$2)',[amount,alice])
await post(6000)
await assert.rejects(post(1000))
await assert.rejects(post(6000))
assert.equal((await db.query('select balance from cards')).rows[0].balance,4000)
assert.equal((await db.query('select amount from payments')).rows.length,1)
await db.exec(`set test.uid='${bob}'`)
for(const table of ['cards','payments','budgets','scores']){
  assert.equal((await db.query('select * from '+table)).rows.length,0)
}
await assert.rejects(post(100))
await assert.rejects(db.query('insert into budgets(owner,monthly) values($1,500)',[alice]))
await assert.rejects(db.query('insert into payments(request_id,slot,amount) values($1,1,1)',[bob]))
assert.equal((await db.query('update cards set balance=0 returning slot')).rows.length,0)
await db.exec('reset role; set role anon')
await assert.rejects(db.query('select * from cards'))
await db.close()
console.log('Database isolation and payment checks passed')
