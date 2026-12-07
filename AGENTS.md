<!-- BEGIN:nextjs-agent-rules -->

# This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

# Rojmel

A petrol pump's daily book: shift meter readings, credit (udhaar) customers,
monthly billing, stock, expenses, staff and bank deposits. Next.js + Supabase.
Real software for a family business, not a demo — see README.md.

## Rules that must not be broken

**Credit sales are already inside meter sales.** The nozzle meter counts every
litre that leaves the pump. A credit sale is the slice of that which went out on
udhaar, so `cash expected = meter sales − credit sales`. Never add the two.

**A named customer paying cash is still worth knowing, but it is not udhaar.**
The pump's own instinct is to track every regular customer — a transporter who
always pays cash on the spot is still one of "our customers," and "what has
this customer taken from us" should have one honest answer regardless of how
it was paid. But recording it in `credit_sales` would feed it straight into
the rule above: the cash is already in the cash box, so subtracting it out
again as if it were owed would be the exact double-count that rule exists to
prevent. `cash_sales` is the second table that rule demands — same shape as
`credit_sales`, written from the same slip form with a "Paid now" choice
beside "On udhaar," but read by nothing that balance, ageing, billing or the
day's arithmetic reads. It exists only so a customer's page can show
`everythingTaken` — udhaar and paid, side by side — separately from the
ledger, which only ever shows what still affects the balance.

**Three fuels, two units.** `fuel_types.unit` is `L` or `kg`. Petrol and diesel
live in tanks with dips and arrive by tanker; CNG comes on its own truck and is
weighed in kilograms — the same unit the dispensers sell in, so it needs no
conversion and has no tank, no dip, no decanting. Its sales still fold into
`day_summary`, because the pump's day must tally as one day whatever the fuel
was measured in. CNG lives at `/cng` under Stock; its readings are entered with
the shift, beside the nozzles, and a truck may come twice in a day. An udhaar
slip can be written for it exactly like petrol or diesel — the counter's fuel
picker reads off `v_fuel_rates`, which prices every fuel, not off the nozzle
list, which structurally never could: a nozzle is petrol or diesel by
definition, so a picker built from nozzles alone silently had no way to offer
CNG at all. The quantity box relabels to kilograms and drops the nozzle field
once CNG is picked, since neither litres nor a nozzle means anything for it.

**The money log is the book.** `/moneylog` puts the two halves of the manager's
page side by side, per shift: what the meters say left the pump, fuel by fuel,
priced at that day's rate — against the five ways money arrives. The totals must
meet, and the difference belongs to the **shift**, not the day, because that is
the shift whose filler has to explain it. `v_shift_fuel_sales` and
`v_shift_money` do the arithmetic; `record_shift_variance()` writes the agreed
figure onto the shift with a note, recomputed in SQL so it cannot drift.

**Four ways money arrives.** cash · ATM (the card machine) · UPI · BPCL card — and **udhaar** is the fifth
way value leaves the pump, so `sold = cash + ATM + UPI + BPCL + udhaar`.
The BPCL card is a prepaid card BPCL issues to a customer, so the fuel is paid
for — it is a collection, never udhaar — but it settles to the bank and never
reaches the cash box. Only `cash_amount` does.

**A Save button sleeps until there is something to save.** `ActionForm` tracks
whether anything has been typed since the form loaded or last saved, and
`SubmitButton` is disabled until then — a button lit with nothing behind it
invites people to press it and wonder whether anything happened. It goes back
to sleep the moment a save lands, which is how the screen says the change is
in. A form with nothing to type into — a delete, a toggle, a cancellation —
passes `alwaysReady`, because pressing it *is* the change. Custom forms that
are not `ActionForm` (the counter's meter sheet) do the same by hand.

**A filler starts the shift; the clock only says which one is due.** Nothing
is running until somebody on the forecourt presses start, and `start_shift()`
writes down the hour it really began and the filler who began it — so a
handover at ten past seven reads as ten past seven, and a night nobody opened
does not appear retrospectively under the first slip written. The clock keeps
the two jobs it is good at: naming the shift that is due, as an offer on the
start sheet, and stamping the working day. Pressing start twice is not two
shifts, and pressing it on a shift handed in early reopens it, which is the
filler's own right until the office agrees the figures. The counter resting
with nothing open is a screen in its own right — "No shift is running" — and
the Udhaar and Who-is-on tabs are dead until one is.

**The device says which shift it is writing to, and can be moved.** Two pills
under the pump's name name the working day's two shifts and their state; the
⇄ beside them opens the picker, which reaches the working day and the one
before it — exactly as far as the counter's policies do. Being on a shift that
is not the one being worked is legitimate, because a slip written at 7.05
belongs to the shift that has just gone, but it must never happen quietly: the
screen says so in red and offers the way back.

**The device can always be handed back.** The forecourt stays signed in as
the pump on purpose — a filler should never meet a password between a lorry
and a slip — but staying signed in is not the same as being unable to leave,
and for a while it was: signed in as the counter there was no sign out, and
every other route redirects back to `/counter`, so the only way to the login
page was clearing the browser. The header carries the way out, and it differs
by who is standing there: the office is visiting and goes back to its own
pages, the forecourt signs the device out through a sheet of its own that says
nothing is lost and warns that signing back in needs the office's password.

**A form that saved must get out of the way.** `ActionForm` closes whatever
disclosure it sits in — `Collapsible` or `EditableRow` provide the close through
`DisclosureContext` — about a second after a save, long enough to read "Saved".
A form still sitting open with its fields full reads as "nothing happened",
which is the one thing it must not say. `stayOpen` opts out, for a form that is
meant to be used again straight away.

**The shift has hours, and they are the pump's own setting.** 7am and 7pm are
only what a new pump starts with: `stations.day_starts_at` and
`night_starts_at` hold them and the owner edits them under Settings → Pump
details. `pump_day()` and `pump_shift()` read those columns, so RLS, the
`business_date` defaults and every screen move together — a setting that only
changed one of them would be a bug. In TS the hours come off
`session.station`, `pumpToday(session)` is the dated default on every page,
and the client components that need it are handed it as a prop. `shiftAt()` is
what the clock *suggests* on the counter's start sheet, never what it decides.
The office still sees both on `/shifts`.

**The pump's working day rolls when the day shift starts, not at midnight.** At 2am the forecourt
is still working the shift that started last evening, and what it sells belongs
to that day's book; without this a slip written at 2am lands on tomorrow and
splits one night's takings across two days so neither tallies. `pump_day()` in
SQL and `businessDateAt()` in TS, and they must agree. The counter's RLS asks
`pump_day()`, not `current_date` — pinning it to the calendar meant the device
could see its own shift and not write to it between midnight and 7am, and a
blocked insert says nothing. `credit_sales.business_date` and
`expenses.business_date` default to it too.

**What the forecourt records, the office sees.** The counter writes who worked
a shift (`shift_fillers`), who started it and who handed it in
(`shifts.opened_by_staff`, `closed_by_staff`) and the cash each filler counted
— and for a while none of it reached an office screen, which made the counter
work invisible to the people it was for. `/shifts` names them; `/shifts/[id]`
draws its cash boxes from the shift's **own** fillers rather than the whole
payroll, keeping anyone the office already recorded cash against so a figure
can never be orphaned.

**A shift has several fillers, and the meter belongs to the shift.** Any one of
them reads it, so the counter does not ask who is holding the device before it
will show anything. It asks only where the answer matters: an udhaar slip goes
against whoever served the lorry, so that form asks "Who is serving?" at the
moment it counts, with the fillers on this shift as the answers. Who is on it
is settled when the shift is started, because 6.55 on the forecourt is when it
is known; `shift_fillers` can still be changed all shift from the Who-is-on
tab.

**Nothing on the counter is written in the first person.** The device is
shared by everybody on the shift, so "My shift is finished" was a button
claiming the shift belonged to whoever happened to press it. It is *the* shift
— the shift is finished, the shift is running — and anyone standing there can
start it or close it. Same in the code: `finishShift`, not `closeMyShift`.

**The counter is three tabs, because it is three errands.** *Shift* — read the
meters, see the hissab, count the cash, hand it in, in that order and shown as
four steps with what is left to do. *Udhaar* — the slips written during it,
each one correctable while the shift is still the filler's. *Who is on* — the
fillers standing there. The tabs sit along the bottom, where a thumb reaches
them; starting a shift is not a tab, because it is what you do before there is
anything to put in one.

**The counter is read outdoors, so it is bigger and darker than the office.**
Buttons around 60px, meter and cash boxes at 22px and up, and no grey lighter
than `neutral-700` on the warm ground — `neutral-600` is 3.6:1 and fails.
Nothing on it is `Card`-shaped office furniture: it is bands, steps and chips.

**One reading per nozzle, taken at the end of the shift, by whoever is
finishing it.** A filler going off has to settle their own hissab and be
gone — they cannot wait for whoever is coming on next to show up and walk
the forecourt with them, so the reading is theirs to take, not the next
shift's. `record_shift_closing()` writes only this shift's own closing;
`start_shift()` copies that straight in as the next shift's opening the
moment it is created, since nothing can have moved through an unstaffed
pump. `closing_reading` cannot be null and may not be below opening, and a
reading with nothing to inherit from — a nozzle just installed, or the
pump's very first shift on it with no baseline typed either — starts life
as closing = opening: nothing sold yet. `confirmed` tells inherited apart
from actually closed — true only once a person has written a real number,
never on the copy `start_shift()` made.

**A pump that did not start at zero gets to say so, once — on the counter,
not in a form filled in beforehand.** Most nozzles inherit their opening
from whatever the shift before them closed at, but the very first shift a
nozzle is ever read in this app has nothing to inherit — and for a pump
fifteen years into trading before anybody typed anything in here, that is
not the same as actually reading zero. The owner is not tending to be at
the pump when any shift starts, so this is not equipment to set up in
advance: a meter showing "Not set yet" on the Opening tab becomes
editable right there, for whoever is actually standing at the pump when
the first-ever shift on it begins. `record_shift_opening()` is the one
door in — it only ever adds a row that is not there yet (`on conflict do
nothing`), so it can never overwrite a real inherited reading, and once
that row exists `record_shift_closing()`'s own upsert does the rest
exactly as always: it updates `closing_reading` and leaves the typed
opening alone. Left untyped, nothing changes — a nozzle nobody has read
yet still opens on nothing, same as always.
Inherited is not the same as invisible, though: opening and closing are one
page, a tab apart, not two screens — the instant a shift starts it lands on
the Opening tab, a read-only review of what every meter opened at, so that
figure is seen rather than sitting unlooked-at until somebody happens to
flip to Closing. Nothing to type on Opening, nothing to wait for; the
Closing tab is the editable walk, and whichever one a filler lands on, the
other stays a tap away on the same page, not a different screen to navigate
to. `v_shift_meters` is the walk, pumps first and then the CNG island.
`record_meter_reading()` (0035) is the old one-walk-at-the-start version,
still there and unbroken for anything that calls it directly, but nothing in
the app does any more.

**Who is on a shift is two facts, not one.** `staff.default_shift` is the
roster the office keeps; `shift_fillers` is who actually worked a given shift,
seeded from the roster by a trigger when the shift opens and then belonging to
the shift — changing the roster later does not rewrite who was standing there.
Somebody covering a colleague is added on the device and marked `covering`,
because that is decided on the forecourt at 6.55am, not in the office.

**A roster can rotate instead of being fixed.** Some pumps swap their fillers
between day and night every week rather than keeping each on one shift
forever, so `staff.rotates` carries that in place of a fixed `default_shift` —
`rotation_role` and `rotation_set_on` say what shift they were on as of one
week, and `rotation_effective_role()` works out every other week from that by
counting weeks and flipping on the odd ones. The swap happens on Sunday, and
not by both crews changing places cleanly: the crew finishing the week on
days works Sunday's night shift too, and that shift already belongs to their
new week, not their old one — so the outgoing night crew has that Sunday off
rather than working it, and `staff_is_rostered()` is the one place both the
seeding trigger and `start_shift()`'s `covering` flag ask, so they cannot
disagree about it. `rotationRoleOn()` and `rosterIncludes()` mirror the same
rule in TypeScript, purely so the counter's start sheet can suggest the right
names — the trigger is still what actually decides who is on a shift.

**The dip is per tank, not per nozzle.** Nozzles have meters; tanks have dips.

**The shift is the filler's until the office agrees it.** A filler starts and
closes their own shift on the counter (`start_shift`, `close_shift`,
`reopen_shift`) — they are the one who handed the money over, and the shift
records both names in `opened_by_staff` and `closed_by_staff`, which are staff
rows and not `profiles`: the counter login is one shared row for the whole
forecourt and names nobody. A slip written wrong is theirs to correct too
(`credit_counter_update`), until the office agrees the shift or the slip goes
on a bill. Their readings and their handover stay theirs
to correct while the shift is anything but `approved`; the counter's RLS reads
that status, not `open`. `approve_shift()` is the office's act and the line: past it
only an owner or manager can reopen. Approving is a shift, not a day — the day
lock in `day_closings` is separate and still applies on top.

**Accounts are made for people, never by them.** There is no sign-up, and
there must not be. The chain is: a **super admin** (`platform_admins`, outside
every station, deliberately not a `user_role`) creates a pump and its first
owner with `admin_create_pump()`; the **owner** adds and removes the office
accounts with `add_office_account()` / `set_account_active()`; the owner or
manager adds the **fillers**, who have no login at all and are `staff` rows.
Removing somebody sets `is_active` false — their name is on shifts, slips and
the audit trail — and `getSession()` refuses an inactive profile, so the login
stops working immediately. Everyone with an account changes their own password
on `/account`, which checks the current one first.

**A pump is retired, not deleted.** Every table in this app cascades off
`stations.id`, so a real delete would wipe a pump's entire history — the one
thing the app exists to keep. `stations.is_active` is the same soft-delete
pattern as staff and office accounts, just one level up, and
`auth_station_id()` is the one place it has to be taught: it stops returning
a retired station the moment `is_active` is false, which is what actually
cuts off every login at it, through the same `getSession()` null-check that
already handles a removed account — nothing else needed to change. The super
admin who creates a pump can also come back to it: `admin_update_pump()` edits
what `admin_create_pump()` typed in, `admin_set_pump_active()` retires and
restores it, and a lost password at any pump is handed back the same way
`resetAccountPassword()` already does it for an owner's own station, just
scoped to any station instead of one. A platform admin has no `profiles` row,
so `admin_pump_accounts()` and `admin_account_exists()` exist only because no
RLS policy on `profiles` or `auth.users` would otherwise let one read an
account's name, email or existence at all.

**The service key stays on the server.** Creating a login is Supabase's admin
API, so `SUPABASE_SERVICE_ROLE_KEY` is read only inside `src/lib/supabase/admin.ts`
and never given a `NEXT_PUBLIC_` prefix. It bypasses every RLS policy, so every
caller proves who is asking through the ordinary session client first, and the
station boundary is re-checked in the action. The station and profile rows go in
through SQL functions as the real user, so the audit trail names who did it —
only `auth.users` is touched with the key.

**An audited actor is a login, not one of a pump's people.** `audit_log.actor_id`
references `auth.users`, not `profiles`: the super admin has no profile, and
pointing it at `profiles` meant the one act they exist for failed on its own
audit trigger. `v_audit` says "Super admin" where there is no profile to name.

**Whose job is whose.** The fillers do the day as it happens — meters, slips,
the cash they hand over, and starting and finishing their own shift. The
manager checks it and hands it to the owner. The owner looks it over and
closes the day, and `approve_day()` refuses anyone else. Owner and manager can
both still edit anything; the split is about what each is *shown* first, so
neither sits waiting on a step that is not theirs. Today's rhythm tags each
step with whose it is, and the quick actions differ by role. Do not implement
this by hiding pages — every back-office page stays reachable through the tabs.

**Two shifts: day and night.** `src/lib/shifts.ts` names them once, and the
shift opener, the counter device and every slip form offer the same two — a
third name typed on one screen would be a shift the money log could never
reconcile. `ensure_day_shifts()` opens a day's pair; `shiftLabel()` turns the
stored name ('Day') into what the screen says ('Day shift', 'દિવસ શિફ્ટ').

**Every slip names its shift.** The udhaar written in front of a filler belongs
to their half of the day, so both slip forms require a shift and open it if the
day has not got to it yet — there is no blank option. A slip left off a shift
makes that shift look short by exactly the amount written during it, so
`attach_slip_to_shift()` falls back to the day's last shift rather than to
nothing. `v_unattached_udhaar` still exists for slips written before this rule.

**Customers are office-written, except the one door the counter gets for a
lorry nobody has met yet.** `customers` stays owner/manager-write, same
boundary as equipment — but a slip has to go on somebody now, and the filler
cannot wait for the office to open Customers first. `counter_walkin_customer()`
is that one door: it takes a typed name, not a form, flags the row
`is_walkin`, and reuses it by name rather than erroring on the customer's own
`unique (station_id, name)` if the same name is typed again — a filler has no
idea what a unique constraint is. The office sees every one of these flagged,
on `/customers` and `/credit` alike, never silently mixed into the regular
list.

**A filler answers for cash, and only cash — but the counter still writes the
shift's own card, UPI and BPCL.** The card machine and the UPI code are the
pump's, not the person's, so `shift_collections` rows with a `staff_id` carry
`cash_amount` alone — a check constraint says so; card, UPI and BPCL go on the
shift's own row, the one with no filler against it. That row used to be the
office's alone to fill in, later, off a statement — but whoever is actually
swiping the card or showing the QR knows the shift's own total as it happens,
and "what's owed" cannot subtract what it does not know about. So the counter
writes it too, through the same `shift_collections` upsert the money log's own
form already used — one row, whichever side gets there first, the other only
ever confirms or corrects it. What a filler is answerable for stays cash and
only cash: a shortfall in the card or UPI total is nobody's personal shortfall
the way a cash box coming up short is.

**The cash total is counted, not typed.** A filler does not arrive at a
figure; they count what is in the box — so many 500s, so many 100s, down to
the coins — and the total is whatever that comes to. `shift_cash_denominations`
holds the count per note and coin, and `record_shift_cash_count()` is the only
way in: it adds them up itself and writes that onto `shift_collections.
cash_amount`, so the figure everything else already reads (the money log, day
close, `v_staff_work`) can never be a number nobody's notes and coins actually
add to. A shift counted before this existed carries a plain total with no
denominations behind it — real money, just not yet broken down — and the
counter says so rather than showing it as nothing counted.

**Test fuel goes back in the tank.** `litres = closing − opening − test`, and
test litres are not deducted from stock.

**The manager must never see purchase cost or margin.** Cost lives in
`fuel_purchase_costs`, which has an owner-only RLS policy, and margin comes only
from `margin_report()`, `margin_by_fuel()` and `fuel_cost_flow()`, which raise
for anyone else. Keep them there — do not denormalise a rate onto
`fuel_purchases`, `fuel_prices` or any view.

**What the fuel sold cost is not what this month's tankers cost.** Sixteen or
seventeen tankers arrive a month, on no schedule, because they come when the
tanks need them — so the litres that arrive in a window and the litres that
leave in it are never the same. Subtracting one from the other made a month
that caught two extra loads read as a catastrophe, a day with a tanker in it
worse, and a day without one show no margin at all. `fuel_cost_flow()` carries
a running cost per fuel, moved at each arrival by
`(stock × old cost + litres in × rate paid) ÷ (stock + litres in)`, and values
the litres **sold** at the cost of the stock they came out of. Tanker spend
stays in the report as `purchase_cost`, labelled as the cash it is, and is
never subtracted from sales.

**Money adds across the fuels; quantity does not.** Petrol and diesel are
litres and CNG is kilograms, so a rate per "unit" that has added the two
together is a number about nothing. `sales_value`, `cost_of_sales` and
`gross_profit` cover all three; `litres_sold` and every per-litre rate cover
the liquid fuels, and `kg_sold` sits beside them.

**A cost nobody has recorded is unknown, not zero.** A fuel with no priced
tanker behind it reports `cost_of_sales` null and `cost_known` false, and is
counted in `fuels_without_cost` so the screen can name it. Zero would report
the whole sale as profit, which is the most flattering lie the report could
tell.

**Money is computed in Postgres, never in the client.** Amounts are generated
columns or SQL functions. The client formats; it does not calculate what is owed.

**A delivery is a tanker, not a tankful.** One trip from the depot brings
petrol and diesel in different compartments. The compartments are never logged;
what each of our own tanks received is. So `fuel_deliveries` is the trip — date,
tanker number, seal, who received it, typed once — and a `fuel_purchases` row
hangs off it per tank. A tanker with nothing decanted off it is deleted with its
last line.

**The owner receives the tanker.** A delivery is the one entry that adds stock
and it arrives with a depot invoice worth several lakh, so `fuel_deliveries` and
`fuel_purchases` are owner-write and back-office-read (0029). The manager reads
every delivery — she cannot check a day against stock she cannot see — but gets
no form and no pencil. Dips are untouched: they are taken every shift, by
whoever is there.

**The depot's invoice reads in kilolitres, and has two taxes.** Modelled from a
real BPCL tax invoice (0030), and the arithmetic is asserted against it to the
paisa in `test:db`:

- The rate is printed **per kilolitre** (`rate_per_kl`), not per litre.
- **The basic amount is copied off the paper, never recomputed from the rate.**
  5 KL at the printed 81,326.69/KL is 406,633.45; the invoice says 406,633.46,
  because the depot bills a per-litre rate carried further than it prints.
- There is a `delivery_charge` (DLY/TAXABLE CHARGE) per product, taxed with it.
- **CESS is charged on the basic plus the delivery charge plus the VAT**, not on
  the basic alone. Getting that wrong understates a 20 KL load by ~₹2,000.
- VAT differs by product (13.7% petrol, 14.9% diesel), so it is per line.
- The invoice covers the whole tanker, so its number, date and rounding line sit
  on `fuel_deliveries`; only the amounts stay in the owner-only cost table.

`purchase_invoice_line()` does the arithmetic and `record_purchase_invoice()` is
the only way in. `src/lib/invoice.ts` mirrors it in TypeScript purely so the
owner can check the total against the paper before saving — Postgres remains the
authority, and the two must stay in step.

**No tax rate is ever assumed.** Both `vat_rate` and `cess_rate` are columns on
the line with no default: VAT differs by product on a single invoice and both
rates move when the state moves them. CNG goes through the same function
(`record_cng_invoice()`, 0031) so the gas and the liquid cannot drift apart.
`v_last_purchase_tax` shows what was typed last time per fuel **as a hint beside
an empty box, never as a default** — a rate that fills itself in is a rate
nobody checks. `test:db` runs the function through five different rate pairs,
including a load with no cess at all, to prove nothing is baked in.

**Stock follows what reached the tank.** A delivery line keeps three quantities
apart — `ordered_litres` indented, `invoice_litres` on the challan, and `litres`
actually decanted. Only the last moves stock. The tanker's own dip is taken once
with the product at rest, before decanting. The date lives on the trip and a
trigger mirrors it onto every line, because the stock arithmetic reads it there
— the trip is the authority, so the two can never disagree.

**The rate is set once, for the pump, on Today.** Every figure downstream is
priced off it — litres times rate is the day's sale, and the day's sale minus
udhaar is the cash the fillers owe. So the shift form *shows* the rate and never
asks for it: two nozzles disagreeing would make a filler look short for someone
else's typo. `v_fuel_rates` carries the rate in force and whether it was set
today.

**The equipment is the owner's; the price is the manager's.** `fuel_types`,
`tanks`, `nozzles` and `cng_dispensers` are owner-write, back-office-read, and
a trigger refuses to delete one that has already priced a sale — retire it with
`is_active`. `fuel_prices` stays writable by the manager, because pump prices
move daily. The equipment lives at `/settings/equipment`; `/settings` is the
pump itself — its name, what it prints on a bill, and when its shifts change
over. They were one page of six unrelated ideas, and a door whose contents do
not match its name is the junk drawer this app already split once.

**Every write is audited by a trigger, not by the app.** `audit_write()` is
attached to every business table, so a new screen cannot forget to log. Updates
store only the fields that moved, as `[was, now]`; PINs are redacted; only an
owner can read `v_audit` back.

**Rates are append-only.** Changing a price inserts a new `fuel_prices` row with
its own `effective_from`. Never update an existing rate. `created_by` defaults to
`auth.uid()` in the database, so the history page can always say who set it
without a screen having to remember to pass it.

**Every UPDATE and DELETE must prove it changed something.** Postgres row level
security answers a forbidden write by matching no rows and returning 204, not by
raising. Chain `.select('id')` and pass the result through `changed()` in
`src/lib/actions.ts`; without it the app reports "Saved" while nothing happened.
The same applies to the day lock, which refuses writes via a trigger.

## The design

The look comes from the Claude Design project *Rojmel petrol pump mockups*
(`RojMel App - All Screens.dc.html`) and its "organic" design system. Tokens in
`src/app/globals.css` are copied from that system's `styles.css` — warm ground,
terracotta accent, olive for anything settled or tallied, Caprasimo headings on
Figtree body. Retune colour there, not in components.

The shell groups all pages behind five doors — **Today, Customers, Stock,
Money, Setup** (`src/lib/nav.ts`). A door is named for what is behind it, not
for the trade's word for it, and never shares its name with a page inside it —
hence "All customers", "Petrol & diesel", "Running costs" as the pills. Each
door holds one idea: Today is the day's work; Customers is everything udhaar,
slips included; Money is money going out plus the owner's Reports; Setup is
what is done once, the people and logins, and your own password. It used to be
"Expense" (which held Staff and Bank, neither an expense) and "More" (eight
unrelated pages with Reports lost among them). Each door's contents must match
its name; if one starts holding two ideas, split it rather than widening the
label. A door's tab lands on its first visible page, so Money opens on Reports
for the owner and Running costs for the manager. Staff is split the same way:
the roster at `/staff` under Setup, what they are paid at `/staff/pay` under
Money. A path belongs to the longest href it sits under (`itemForPath()`).

On a phone the doors are a bar along the bottom (`BottomTabBar`), like the
counter's tabs; along the top the fifth door fell off the edge of the screen
and nothing said the row scrolled. Desktop keeps them along the top.

**Getting started** (`/start`, first under Setup) is where a new owner or
manager finds out what is there. It has three parts: the setup checklist, what
each role does every day, and a map of every page. The checklist is never
ticked by hand. `setupSteps()` in `src/lib/setup.ts` reads each step off the
data it is about. Today shows a one-line banner pointing there until every
required step is done. The map is drawn from `TABS`, so every `NavItem` carries
a `hint`, and a page cannot be added without one line saying what it is for.
`/setup` is taken: it is the page that connects Supabase.

One date control in the header governs every dated page — arrows for yesterday
and tomorrow, and the label itself is a date input so any day is one tap away.
Individual pages must not grow their own date picker. `/daybook` lays the month
out as a calendar over `v_day_book`; picking a date opens that day's money log.

The `PROPOSAL` badges from the design review are gone from the running app — it
is in daily use and the word means nothing to a pump owner.

## Paper

A bill is the only thing in here a customer ever sees. `BillDocument` is shared
by the screen and by `/invoices/[id]/print`, so glass and paper can never
disagree; the print route has no app shell and opens the print sheet itself.
Anything printable needs `print-plain`, and `@media print` forces white — the
warm ground is for phones, not for a customer's toner. A bill carries the amount
in words and a line to sign, as an Indian bill is expected to.

## Words

This is read by people who are not fluent in English, and Gujarati is a toggle
rather than a translation of jargon. Prefer what the pump actually says:
**bill** not invoice, **still owed** not outstanding, **money handed over** not
handover, **to collect** not counter sales, **less than expected** not short
collection, **account history** not ledger, **change history** not audit trail,
**should be in tank** not book stock, **running costs** not operating expenses.
Local words that are already the plainest available — udhaar, challan, dip —
stay.

On the counter device, never the first person. It is shared by everyone on the
shift, so "my", "mine" and "yours" all claim something for whoever is holding
it. The shift is *the* shift.

## Conventions

- Business dates are Indian — `today_ist()` in SQL, `todayIST()` in TS. The
  database timezone is `Asia/Kolkata` (migration 0005).
- `station_id` defaults to `auth_station_id()`; inserts should omit it.
- Every user-facing string goes through `src/lib/i18n/dict.ts`. `gu` is typed
  against `en`, so a missing Gujarati string fails the build.
- Server components fetch; mutations are server actions returning `FormState`.

## Tests

`supabase/test/run.sh` globs `supabase/migrations/*.sql` — never list them by
hand, or a new migration silently goes untested.

```bash
npm run test:db    # schema, RLS, arithmetic — throwaway Postgres
npm run test:api   # the same through the real API (needs `supabase start`)
npm run test:e2e   # drives the real UI; needs the app running
```

Any change to the money rules above needs an assertion in `test:db` and
`test:api`. Any new create/edit/delete needs one in `test:e2e`, which asserts a
change shows without a reload *and* survives one.
