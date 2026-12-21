# Launch Readiness, Revenue Rules & Remaining Work

## Current launch position

TakeAChefHome is beyond concept stage. The platform has a public production site, customer inquiry infrastructure, provider architecture, Talent recruiting, Jobs/Shifts concepts, Prep Your Shift, category architecture, geographic structure and defined marketplace economics.

It is not yet a fully automated, monetized marketplace.

Operational assessment from the associated launch audit:

| Area | Approximate readiness |
| --- | ---: |
| Public website | 95% |
| Customer inquiry/intake | 90% |
| Private Chef/Catering discovery | 85% |
| Talent recruiting | 80% |
| Provider onboarding | 75% |
| Jobs & Shifts | 70% |
| Prep Your Shift | 70% |
| Classes | 55% |
| Kitchen Exchange / Cold Grid | 45% |
| Chef Gear commerce | 30% |
| Payment automation | 35% |
| Fully automated marketplace | ~65% |
| Ready to start acquiring users | YES |

These percentages are operating judgments, not automated test scores.

## Two-system reality

TakeAChefHome has had two real implementation surfaces:

### Original application
- Next.js / Vercel
- GitHub repository: SoulfireSystems/Takeachefhome
- Supabase-backed features
- main public domain: TakeAChefHome.com
- Talent, jobs, kitchens, shop and other original-domain routes

### Sites marketplace
- separate OpenAI Sites marketplace
- deeper request/provider/jobs/prep/class workflows
- separate data and identity system from the original app

The systems are connected by navigation, not one unified backend.

Do not wholesale-merge old branches over current production.

Selective recovery/reconciliation is the governing approach.

## Customer marketplace already represented

Core food-service lanes include:
- Private Chef
- Catering
- Meal Prep
- Food Trucks
- Dinner Experiences
- Cooking Classes
- Find a Pro / The Roster
- Post a Need / Board
- Talent / Jobs / ALL DAY
- Prep Your Shift
- Kitchen Exchange
- Cold Grid
- Chef Gear

## Customer request flow

The marketplace request system was designed to support:
- service selection
- city
- dates
- headcount
- requirements
- customer contact
- consent
- resumable request
- provider responses
- quotes/messages
- customer reply
- provider selection

Remaining production proof:
a real customer/provider journey across separately authorized accounts should be verified end to end.

## Provider identity status

Founding provider work:
- #001 Chef Gregg
- #002 Chef Ki

Important production gap at the time of the audit:
the deeper preserved /providers roster experience was not the same provider-discovery surface serving production.

This is a reconciliation task, not a reason to restart the cards.

## Talent status

Existing Talent work includes:
- category/role selection
- secondary roles
- city/state/ZIP
- service/travel radius
- experience
- work history
- bio
- skills
- cuisine specialties
- opportunity preferences
- availability
- earliest start
- compensation expectations
- transportation
- certifications
- resume
- headshot
- portfolio
- consent
- source tracking
- referral source
- profile completion
- application status
- talent ID
- referral code

Admin filtering includes:
- city
- role
- opportunity
- availability

## Jobs and ALL DAY

Regular Jobs and ALL DAY shifts must stay separate.

### Jobs
- Full-time
- Part-time
- Seasonal
- Temporary
- Contract
- 30-day listing lifecycle
- FILLED/CLOSED removed immediately

### ALL DAY
- short-duration culinary staffing
- Call Sheet
- date
- call time
- end time
- role
- workers needed
- pay
- duties
- uniform
- requirements
- arrival / parking notes
- open / filling / filled / closed

Workers apply free.

## Prep Your Shift

Prep Your Shift is outsourced production, not labor staffing.

Core order concepts:
- ingredients
- quantity/unit
- cuts
- portions
- SOPs/recipes
- ingredient ownership
- allergens
- packaging
- labels
- expected yield
- deadline
- pickup/delivery
- partner quote
- capacity confirmation
- quote acceptance
- production status
- collection
- discrepancy
- buyer acceptance

Approved fee model:
- Buyer fee: 7%
- Prep Partner fee: 5%

## Revenue rules captured in the product work

### Public client lead tiers

Quick — $2
- includes 2 client follow-up messages

Standard — $7
- includes 4 client follow-up messages

Priority — $12
- includes 8 client follow-up messages

Rules:
- the initial lead does not count against the allowance
- chef/provider replies are free
- remaining client message allowance should be visible
- a public paid lead is distinct from a free private provider inquiry

### Request a Call

- $5 client fee
- only after the provider accepts the call request
- declined or expired requests are not charged
- phone numbers stay private until the accepted/paid private sharing state
- the call fee is separate from the provider's service quote

### Workers
- workers apply free

### Prep
- 7% buyer fee
- 5% partner fee

## Payment work still required

Public lead:
payment verified server-side
→ lead publication
→ message balance stored
→ allowance enforced

Request a Call:
provider accepts
→ $5 checkout
→ payment success
→ private sharing becomes available

Prep:
fee collected
→ partner fee recorded
→ partner net calculated
→ reversal/refund behavior tested

Jobs:
posting economics must be reconciled against the approved workforce rules before checkout is activated.

## Supply is a launch priority

Technical features do not create a marketplace without real inventory.

Recruit:
- chefs
- caterers
- food trucks
- meal-prep providers
- workers
- Prep Partners
- instructors
- kitchen owners

Early operating targets discussed:
- 10 real providers
- 25–50 real Talent profiles
- 5 real customer requests
- 3 real jobs/shifts
- 1 real Prep Partner transaction

## P0 / P1 / P2 / P3 execution

### P0
- keep Supabase active and healthy
- recruit real provider supply
- expose founding providers in the real public discovery surface
- run customer → provider → response → quote → customer acceptance test
- run Talent join/upload/edit-return test

### P1
- activate $2/$7/$12 lead checkout
- enforce 2/4/8 message allowances
- activate accepted-call $5 payment
- finish employer → worker → selection → confirmation
- finish Prep buyer → partner → quote → acceptance → completion with fees

### P2
- reconcile Pro Card and Crew Pass identity into production
- bring The Weekly, Food Trucks and Experiences cleanly into main navigation

### P3
- mature Cold Grid inventory
- mature Kitchen Exchange inventory
- Gear checkout
- class seats/ticketing
- other expansion commerce

## Launch principle

Do not delay customer acquisition waiting for:
- Chef Gear
- complete Cold Grid supply
- full class ticketing
- experience ticketing
- perfect card design
- every city
- mobile app
- every monetization lane

The five important loops are:

CUSTOMER — I need food service.  
PROVIDER — I want clients.  
TALENT — I want work.  
BUSINESS — I need workers.  
PREP — I need production help.

Those are the core loops to prove.
