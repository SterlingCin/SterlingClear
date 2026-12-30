begin;
create table public.cards (
 owner uuid default auth.uid() references auth.users on delete cascade,
 slot int check(slot between 1 and 30),
 balance int not null check(balance between 0 and 99999999),
 apr int not null check(apr between 0 and 10000),
 minimum int not null check(minimum between 0 and 99999999),
 ceiling int not null check(ceiling between 1 and 99999999),
 primary key(owner,slot)
);
create table public.budgets (
 owner uuid primary key default auth.uid() references auth.users on delete cascade,
 monthly int not null check(monthly between 0 and 99999999)
);
create table public.scores (
 owner uuid default auth.uid() references auth.users on delete cascade,
 observed date,
 score int not null check(score between 300 and 850),
 primary key(owner,observed)
);
create table public.payments (
 owner uuid default auth.uid() references auth.users on delete cascade,
 request_id uuid,
 slot int not null,
 amount int not null check(amount between 1 and 99999999),
 posted timestamptz not null default now(),
 primary key(owner,request_id),
 foreign key(owner,slot) references public.cards on delete cascade
);
create index payments_card on public.payments(owner,slot);
create index payments_recent on public.payments(owner,posted desc);
alter table public.cards enable row level security;
alter table public.budgets enable row level security;
alter table public.scores enable row level security;
alter table public.payments enable row level security;
create policy mine on public.cards to authenticated using(owner=(select auth.uid())) with check(owner=(select auth.uid()));
create policy mine on public.budgets to authenticated using(owner=(select auth.uid())) with check(owner=(select auth.uid()));
create policy mine on public.scores to authenticated using(owner=(select auth.uid())) with check(owner=(select auth.uid()));
create policy mine on public.payments for select to authenticated using(owner=(select auth.uid()));
revoke all on public.cards, public.budgets, public.scores, public.payments from public, anon, authenticated;
grant select,insert,update on public.cards,public.budgets,public.scores to authenticated;
grant select on public.payments to authenticated;

create schema sterling_private;
revoke all on schema sterling_private from public,anon,authenticated;
grant usage on schema sterling_private to authenticated;
create function sterling_private.record_payment(card_slot int, cents int, token uuid)
returns void language plpgsql security definer set search_path='' as $$
declare actor uuid := auth.uid();
begin
 update public.cards set balance=balance-cents
 where owner=actor and slot=card_slot and cents>0 and balance>=cents;
 if not found then raise exception 'Invalid payment'; end if;
 insert into public.payments(owner,request_id,slot,amount) values(actor,token,card_slot,cents);
end;
$$;
revoke all on function sterling_private.record_payment(int,int,uuid) from public,anon;
grant execute on function sterling_private.record_payment(int,int,uuid) to authenticated;

create function public.record_payment(card_slot int, cents int, token uuid)
returns void language sql security invoker set search_path='' as $$
 select sterling_private.record_payment(card_slot,cents,token);
$$;
revoke all on function public.record_payment(int,int,uuid) from public,anon;
grant execute on function public.record_payment(int,int,uuid) to authenticated;
commit;
