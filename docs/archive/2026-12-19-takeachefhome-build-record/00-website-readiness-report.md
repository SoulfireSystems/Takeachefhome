Gregg, I’d build this as **one marketplace with ten independently editable category sites**. TakeAChefHome.com owns the front door. Each category gets its own pages, preview, and GitHub changes, so fixing the Food Trucks inquiry form doesn’t require rebuilding the Talent Passport or touching a Prep Partner’s orders.

The distinction I’d make up front is **separate sites for development, one website for the public**. A customer should be able to go from the main grid to Catering, send a request, and read a reply with the same TakeAChefHome account. They should never have to figure out which site runs the form.

Below is the build brief and the prompts. **For each category, paste the shared prompt first, followed by that category’s prompt.** Start each in its own build conversation so you can return to that conversation when a specific category needs work.

## The site map

These are the **proposed public addresses**. Where the existing build already uses a different path, the prompts tell the builder to preserve old links.

| Site | Public address | What the visitor comes to do |
|---|---|---|
| **TakeAChefHome Marketplace** | `/` | Choose a category, browse by location, post a need, or enter Talent. |
| **1. Private Chefs** | `/private-chefs` | Hire a chef to cook for a home, vacation, retreat, or private gathering. |
| **2. Catering** | `/catering` | Find a caterer for an event, company, celebration, or institution. |
| **3. Meal Prep** | `/meal-prep` | Arrange prepared meals for a household or individual. |
| **4. Food Trucks** | `/food-trucks` | Bring a mobile food business to a location or event. |
| **5. Experiences** | `/experiences` | Find or request a hosted culinary experience. |
| **6. Cooking Classes** | `/classes` | Find an instructor or request a class. |
| **7. Jobs & Shifts** | `/jobs` | Post paid work, apply for a shift, or build a crew. Connects to `/talent`. |
| **8. Prep Your Shift™** | `/prep-your-shift` | Give a Prep Partner ingredients, quantities, specifications, and a deadline. |
| **9. Kitchens & Storage** | `/kitchens` | Find commercial workspace, production space, and Cold Grid™ storage. |
| **10. Chef Gear & Shop** | `/shop` | Browse culinary equipment, tools, and goods. |
| **TakeAChefHome Talent** | `/talent` | Build a Passport, manage a professional identity, find work, or enter the marketplace as a provider. |

**Talent already exists and gets its own connection prompt below.** It serves people who may work across several categories. A chef can teach a class, take a shift, and offer private dining through the same professional identity.

---

## Shared prompt for every category site

```text
Build this category as part of the existing TakeAChefHome.com marketplace. First inspect the existing category pages, source, assets, routes, working forms, and saved integration. Reuse what exists. Identify the gaps specific to this category before writing new code.

TakeAChefHome.com is the public front door. This category needs an independently editable source folder, a working preview, and a defined path on the main domain. Use the existing SoulfireSystems/Takeachefhome GitHub repository and its conventions. Put the work on a category-specific branch and prepare a reviewable pull request. Inspect existing marketplace integration PR #5 for route ownership and conflicts. Keep production publication as a separate decision.

Match the approved TakeAChefHome design: signature Chef Board Blue, blue house mark, compact marketplace grid, readable type, real photography where available, and separate click-through pages. Preserve the approved homepage. Write for the customer, worker, or operator using the page. Keep owner instructions in the admin area.

Provide a category landing page, browse or availability view, detail view, primary request or application flow, confirmation, and a way for the user to return to their record. Adapt these screens to the actual product. Reuse shared marketplace sign-in, account recovery, inbox, location search, and navigation. Public visitors can browse without signing in. Use TakeAChefHome credentials for private actions. Preserve existing saved links and records.

Treat access control as a requirement before launch. Enforce permissions on the server for every private record, message, upload, and admin action. Store private documents outside public media. Keep secrets server-side. Validate submissions and uploads. Limit abusive submissions. Prevent duplicate records on retries. Use test accounts and sample data in the preview, clearly labeled.

Verify the important paths with a visitor, the record owner, a different signed-in user, and an authorized operator. Demonstrate that the owner can retrieve the record, the other user is denied, and a failed save gives an honest error. Check mobile, keyboard navigation, empty results, and the return path to the marketplace.

Deliver the preview URL, GitHub branch or pull request, public route map, shared services used, tests run, and any specific remaining blocker. Distinguish a screen that renders from a workflow verified end to end. If you cannot access the existing source or preview environment, report exactly what is missing.
```

## 1. Private Chefs

```text
Build the Private Chefs category at /private-chefs. Preserve /private-chef as a compatible entry. A customer may want breakfast, brunch, a family meal, a dinner party, a vacation chef, retreat service, or a chef for several days. Give each a clear starting point.

Let clients browse by service area, dates, meal occasion, service style, and cuisine. A chef profile should show the chef’s own menus or examples, photos, service area, service options, and the basis for any displayed pricing.

The inquiry should capture city, date or date range, number of adults and children, meals needed, dietary needs, kitchen access, and budget. For a multi-day request, let the client specify different meals and headcounts by day. Ask for the exact address privately when needed.

Connect the inquiry to the chosen chef or the shared marketplace matching flow, according to the client’s selection and consent. Show the client where to return for replies. Verify one vacation-house inquiry for three breakfasts and two dinners from submission through a provider reply.
```

## 2. Catering

```text
Build the Catering category at /catering for weddings, corporate meals, social events, retreats, community and institutional events, and large-group service.

Let the buyer choose drop-off, staffed buffet, plated service, boxed meals, stations, or cocktail service. Collect the facts a caterer needs to quote: venue city, event date, guest count, meal and service time, budget, dietary needs, venue kitchen access, setup window, staffing, rentals, and cleanup. Support multiple service times for corporate or multi-day events.

Give providers a clear event brief they can review and respond to through the shared inbox. Make guest count, timing, service style, and open questions easy to find. Each caterer controls its own minimums, menus, and pricing.

Verify one 50-person community buffet inquiry and one multi-day corporate inquiry. Confirm that dates, service windows, and headcounts reach the caterer exactly as entered.
```

## 3. Meal Prep

```text
Build the consumer Meal Prep category at /meal-prep. The buyer is arranging finished meals for a person or household.

Support one-time orders and recurring inquiries. Capture household size, number of meals, servings per meal, meal types, preferences, dietary needs, packaging, pickup or delivery area, and preferred schedule. Show providers’ stated delivery areas, minimums, menu style, and how they price the service.

Let the provider propose a menu, schedule, and price. Give the customer a place to review the proposal and request changes. If recurring billing or subscriptions are unavailable, treat recurrence as a requested schedule and show the actual confirmation status.

Verify a household inquiry for two adults requesting five dinners per week. The provider should receive ten portions per week, the requested delivery area, and the schedule. Keep commercial ingredient processing under Prep Your Shift.
```

## 4. Food Trucks

```text
Build the Food Trucks category at /food-trucks and preserve the existing /service/food-trucks destination. Support trucks, trailers, and mobile food operators with real service areas and menus.

Give buyers two clear booking types: the host pays for guests, or guests buy directly from the operator. Capture event location, date, service window, expected attendance, number of vendors requested, venue access, parking footprint, power availability, and any organizer requirements.

Operator profiles should show cuisine, menu, service radius, setup needs, and operator-supplied minimums. Keep event documents and private contact details in the appropriate account views.

Verify a corporate lunch where the host pays and a festival where guests pay individually. The operator must be able to tell which arrangement applies before replying.
```

## 5. Experiences

```text
Build Experiences at /experiences. The existing grid currently opens a private-chef inquiry for this category. Give Experiences its own detail page and inquiry type while reusing the marketplace request and messaging services.

Support chef’s tables, guided tastings, cultural food experiences, supper clubs, destination gatherings, and hosted culinary events. Each listing should explain what guests actually do, who hosts, duration, group size, location type, what is included, accessibility information supplied by the host, and price basis.

Allow a host to offer a scheduled experience or invite requests for a private date. Distinguish a date inquiry from a confirmed reservation. Preserve the experience name and host through inquiry, confirmation, and reply.

Verify a private tasting for eight guests. The host should receive the specific tasting requested, guest count, preferred date, and dietary notes under Experiences.
```

## 6. Cooking Classes

```text
Build Cooking Classes at /classes for people who want to learn and instructors who want to teach. Support private lessons, public class inquiries, family and youth sessions, corporate team building, and professional workshops.

Organize classes by subject, skill level, in-person or virtual format, duration, group size, and location. Include culinary and beverage subjects already in the directory. Let instructors state who supplies ingredients and equipment, what attendees will make, and what they should bring.

Support two buyer paths: inquire about an instructor’s listed class or request a custom class. Show recognized certification only when the specific instructor or course has documented authorization.

Verify a beginner pasta class for twelve colleagues at a client venue. The instructor should receive the venue details, skill level, equipment situation, and group size in one brief.
```

## 7. Jobs & Shifts

```text
Build Jobs & Shifts at /jobs and connect it to the existing TakeAChefHome Talent Network. Inspect the employer shift board, Talent Passport, and vetted Opportunity Board before editing. Document which system owns each posting and application.

Support employers seeking paid short-term shifts, event crews, multi-day work, and longer-term opportunities where supported. Every published job needs a role, market, date or schedule, pay basis, hours, and scope. Keep exact addresses private until appropriate.

Support a single assignment with multiple roles and headcounts. Reuse the worker’s Talent Passport. Carry forward existing Rush Shift, crew selection, call sheet, duplicate shift, and Repeat My Crew features only where implementation can be verified. Let the employer and applicant see the actual status of their own records.

Verify a caterer posting two prep cooks and one utility worker at different rates. Test an application, employer selection, worker confirmation, cancellation, and a repeat invitation. Keep worker applications free under the existing marketplace rules.
```

## 8. Prep Your Shift™

```text
Build Prep Your Shift at /prep-your-shift as TakeAChefHome’s outsourced food-production service. Start with the existing prep product, partner application, capacity page, order flow, reusable specs, and order desk. Preserve working order links.

The buyer has a prep list. A Prep Partner can take ingredients and turn them into an agreed production result. Capture each line item, quantity and unit, cut or portion specification, ingredient supplier, recipe or SOP version, packaging, labeling, expected yield, deadline, and pickup or delivery arrangement.

Let the partner review the work, ask a question, propose a quote, and confirm capacity. Track quote approval, ingredient receipt, production, collection, discrepancy, and buyer acceptance. Keep private recipes and buyer SOPs accessible only to the authorized parties.

Use Raleigh as the initial operating scenario. The established fee model is 7% buyer fee and 5% partner fee. Show the calculation clearly in preview. Enable real collection and payouts only after payment and reversal testing.

Verify a caterer dropping off 80 pounds of vegetables with two different cuts and a Friday pickup deadline. The buyer should be able to tell exactly what the partner accepted and what quantity came back.
```

## 9. Kitchens & Storage, including Cold Grid™

```text
Build Kitchens & Storage at /kitchens as the marketplace for commercial workspace and cold-chain infrastructure. Give Cold Grid its own clearly marked section inside this category.

Support listings for commercial kitchen time, individual prep stations, partial restaurant space for delivery-only operators, staged or temporary production areas, walk-in cooler or freezer space, and refrigerated vans or trucks. Support ColdBins, ColdCages, and ColdVaults as inventory types where operators actually offer them.

Each host listing needs location, space type, usable dimensions or capacity, time slots, equipment or temperature capabilities, access hours, loading instructions, pricing unit, host requirements, and cancellation terms. Keep access credentials and private documents restricted.

Give renters a way to request a slot and hosts a way to approve it. Prevent overlapping confirmed reservations for the same unit. Preserve the public coming-soon state until real inventory and reservation handling are verified.

Verify a restaurant offering one station after dinner service and a Cold Grid host offering a single refrigerated unit for a weekend. Test two renters requesting the same unit.
```

## 10. Chef Gear & Shop

```text
Build Chef Gear & Shop at /shop. Start with the existing shop destination and distinguish platform merchandise from equipment listed by an independent seller.

Support culinary tools, equipment, chef apparel, and branded goods. Each product needs an actual seller, description, condition where applicable, photos, price, available quantity, pickup or shipping terms, and a return or issue policy. Offer rental only for items with a real rental workflow.

Give sellers a private inventory view and buyers an order or inquiry history. Clearly distinguish “ask the seller,” “request to purchase,” and a completed checkout. Keep the existing coming-soon state until real stock and the chosen transaction flow are verified.

Verify a local-pickup equipment listing and a shipped apparel item with sizes. Test the last unit being requested by two buyers and confirm that stock, receipts, and order status remain accurate.
```

## Companion prompt for the existing Talent site

```text
Continue the existing TakeAChefHome Talent destination at /talent. Preserve its identity, readable Talent lettering, Passport experience, existing records, and vetted Opportunity Board.

Give professionals two clear paths: Find Work and Offer Services. Find Work leads to relevant opportunities, paid shifts, applications, and crew invitations. Offer Services lets a professional create or link a business listing in the relevant marketplace categories. A person may use both paths.

Reuse the existing solo-professional and business/team Passport. Preserve city, travel radius, specialties, qualifications, availability, portfolio, and private credentials. Make ownership verification explicit when linking an existing Passport to an account. Provide a reliable way to return from another device.

Show what the member has actually created or applied for. Keep customer requests, job applications, and provider inquiries distinguishable in the account. Verify one member who works catering shifts and also teaches classes, including account recovery and access to the correct records.
```

## Final prompt for the main front door and GitHub integration

Use this after the category previews are available. **This is the prompt that prevents the Prep Your Shift address from becoming the front door again.**

```text
Integrate the approved category builds into the existing TakeAChefHome.com marketplace using the existing GitHub repository. Begin by comparing production, draft integration PR #5, and the approved category branches. Produce a route ownership table before merging anything. Resolve duplicate pages and conflicting routes explicitly.

Preserve the owner-approved homepage design, logo, signature blue, and compact ten-category grid. Use the approved order: Private Chefs, Catering, Meal Prep, Food Trucks, Experiences, Cooking Classes, Jobs & Shifts, Prep Your Shift, Kitchens & Storage, Chef Gear & Shop.

Keep TakeAChefHome.com as the single public entry. Keep Talent at /talent with its own navigation and return link. Keep outsourced preparation under /prep-your-shift. General catering, classes, customer accounts, messages, and service requests must use main-domain addresses. Preserve working legacy URLs, private request links, and saved order links.

Connect shared authentication, inbox, location search, provider identity, and admin permissions. Preserve existing records in their owning systems unless a separately reviewed migration is genuinely necessary. Route cross-category actions to the correct record and owner.

Verify each category from the homepage on mobile and desktop. Test direct links, refresh, back navigation, sign-in, sign-out, account recovery, confirmation, and return to a saved record. Confirm that private records and documents stay scoped to their owners. Check that a failure in one category has a clear recovery path.

Deliver a combined preview, a category-by-category verification table, the exact GitHub changes, and a rollback procedure for each independently released part. Identify which categories can take a real request, which can complete a transaction, and which are still coming soon. Present the combined preview for owner review before changing production.
```

**My build order:** start with **Catering** and connect it to the main-domain preview first. It exercises the shared pieces almost every other category needs: a buyer, a provider, an inquiry, a reply, and a returning customer. Once that works, the other category builds can reuse a proven account and request flow. **Jobs & Shifts** and **Prep Your Shift™** each deserve their own acceptance test because hiring a worker and ordering a finished batch are different agreements.

These are build prompts only. No site, repository, or deployment was changed.