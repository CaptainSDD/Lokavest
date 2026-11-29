# Lokavest

<!-- impeccable:product-schema 1 -->

## Platform

android

## Stack

Existing implementation: React 19, TypeScript, and Vite for the interface,
packaged for Android with Capacitor 8 in `apps/mobile`. NestJS provides the API;
`packages/scoring` provides shared location analysis. Android is the product
target; this is a hybrid application, not an existing Compose implementation.
This product record governs the interface shared by web development previews
and the Android package. Browser previews do not prove Android behavior.

## Users

Confirmed by the user: both people preparing to open their first business and
existing business owners planning expansion, a new branch, or relocation.
Use Indonesian that is approachable to beginners; do not assume financial or
statistical expertise.

## Product Purpose

Help users evaluate a business plan by connecting location, demand assumptions,
competition, costs, funding, and cash-flow uncertainty. The intended outcome is
an understandable assessment of capital needs, break-even, payback time, and
the risk of running out of cash under stated assumptions.

## Positioning

Lokavest combines location evidence with an editable financial simulation.
Location informs revenue assumptions; it does not independently establish
customer counts, actual sales, or guaranteed financial outcomes.

## Operating Context

The primary experience is an Android phone application. Users build a business
plan by choosing a business category and location, reviewing assumptions, entering
costs and funding, and inspecting simulation results. The earlier proposed flow
provides a working starting point; unsettled details remain open below.

Confirmed onboarding outcome: the main next action is to create the user's own
business plan. Trying an example is not the primary onboarding destination.

## Capabilities and Constraints

Available foundation: map selection, business categories, nearby-facility and
competition analysis, data-confidence indicators, an API, authentication
integration, and location-report export. An Android project exists, but an APK
has not yet been validated on a device in this work.

Planned financial capabilities: editable cost templates with sources or example
labels; own capital and borrowing; Monte Carlo cash flow for 12-24 months;
P10/P50/P90 cash ranges; break-even, payback, and cash-depletion probability;
sensitivity and stress scenarios; explanations and a financial PDF summary.
These planned capabilities must not be represented as implemented functionality.

The current task extends the local preview with the approved returning-user
home: recent plan, other plans, draft continuation and illustrative results.
Preserve the underlying analysis functionality.
The onboarding explains the product in plain language and leads into creating
a plan. The user approved three screens in this order: location potential,
capital planning, then simulation outcomes. Controls are Skip, Next, page
indicators, and Create a business plan on the last screen. Location permission
is requested when needed rather than during the explanatory onboarding.

## Brand Commitments

The product name is Lokavest. Product-facing copy and onboarding focus on Lokavest
and its users. Do not frame the product as a competition submission or introduce
previous project identities in product-facing copy.

The user selected the Bekal Usaha direction for onboarding: warm ivory, wheat,
brick actions, navy text, clear sans typography, and simple evidence diagrams.
The chosen code-led first-screen composition is recorded in the onboarding
surface brief. Account entry and the returning-user home extend this world;
the existing location-analysis interface has not yet been redesigned.

## Current Preview Boundary

The onboarding implementation is a local concept preview for review, not a
published release of the full financial product. Capital and simulation screens
describe the intended workflow and use clearly labeled illustrative data. They
do not run a financial model. Account entry passes through `/mulai`: an owned
local draft opens `/beranda`, otherwise `/beranda/baru` opens the first-plan form.
Examples never count as owned plans. Nanti saja opens the empty home without
creating a blank draft, or saves any partial name/category input before leaving.
Storage failures keep users in the form with their input intact. Examples are
separate at `/beranda/contoh`, reached through Lihat contoh. The home has
a results illustration, local draft editing,
and initial plan creation. Full six-step creation and financial simulation remain
unbuilt. Existing `/app` location analysis stays independently accessible.

The public landing page leads with **Coba contoh**. **Mulai rencana usaha** opens
`/mulai/rencana`, where signed-out visitors can enter their business type and
choose a location. **Analisis lokasi** opens sign-in and preserves the draft in
the current tab. After signing in, the visitor returns to the selected location
and must choose **Analisis lokasi** again to run the analysis.

Business-location selection is implemented at `/beranda/rencana/:id/lokasi`.
It uses real OpenStreetMap tiles, a draggable business pin, submit-only Photon
address search and an explicit current-location button. Browser geolocation and
the native Capacitor plugin use separate adapters; no permission is requested
on first render and no background tracking runs. Denied GPS, search and tile
failures retain manual map/coordinate selection. Coordinates and an editable
address persist to the owned local draft only on confirmation; reload restores
the selection. Confirmation unlocks step three, sales planning.
Third-party search and tiles need network access; the public Photon demo is
configurable and does not establish production availability. Native GPS behavior
still requires real-device testing.

Sales planning is implemented at `/beranda/rencana/:id/penjualan`, after a
confirmed location. Users enter average spend per transaction, a quiet-to-busy
daily customer range, and 1–31 operating days per month. The live gross monthly
revenue range multiplies these assumptions; one customer represents one daily
transaction and no costs are deducted. Optional category-based examples fill
only blank fields and stay labeled illustrative even after editing and reload.
They are not derived from location data or business benchmarks. Explicit save
persists locally; failed writes preserve saved data and current inputs. Continue
advances to the business-costs editor, with a link back to edit sales.
This deterministic arithmetic is not the planned cash-flow simulation. Browser
checks do not establish Android keyboard, Back, or device rendering behavior.

Sales planning is implemented at `/beranda/rencana/:id/penjualan` after location
confirmation. Users enter average transaction value, quiet/busy customers per
day, and operating days (1–31). The gross monthly revenue range updates directly
as price × customers × days, assuming one transaction per customer daily. It is
not profit, a forecast distribution, or measured location demand. Bantu perkirakan
fills only blank fields with labeled illustrative numbers; edits retain example
provenance. Explicit draft saves persist locally and survive reload; failures
preserve inputs and the previous saved record. Continue opens the existing step
four costs editor; financial simulation is still unfinished.

Business costs are implemented at `/beranda/rencana/:id/biaya` (step four).
Initial equipment, renovation and refundable rental deposit are separate from
per-transaction HPP and monthly fixed rent, wages, utilities, internet and other
costs. All inputs are explicit nonnegative whole rupiah amounts; blanks are not
silently zero. Optional category examples fill only blank fields and retain an
example label after edits and reload. Legacy rent and other-cost aggregates are
preserved without inventing a breakdown. With saved sales, the live sepi/ramai
breakdown subtracts HPP × transactions and fixed costs from revenue; negative
results are labeled operating losses. Initial investment is not deducted again.
This simplified monthly result excludes tax, interest and depreciation; it is
not cash flow, payback or an assessment of business viability. Explicit saves
persist locally, with retained inputs and old saved data on failure. Save and
return home is available; continue saves costs and opens funding at step five.
Native device rendering and keyboard behavior have not been tested.

Funding is implemented at `/beranda/rencana/:id/modal` (step five), after saved
location, sales and costs. Own capital is explicit; borrowing is optional. When
enabled, users supply principal, annual interest percentage (0–100%, up to two
decimals) and a whole-month tenor (1–360). The live breakdown shows total funds,
saved initial investment, the remainder or shortfall, estimated installments,
total repayment and interest. Annuity payments assume a fixed nominal annual
rate divided by twelve, declining principal, and the first payment after one
month; zero interest divides principal by tenor. There are no financial-product
defaults or provider claims. Display rounding, omitted fees, insurance, opening
stock and cash reserves are explicit. Remainder is not a recommendation for safe
capital or an affordability assessment. Loan deselection excludes debt inputs
from calculation and persisted data. Local save/reopen, costs editing and
retained inputs on failed writes are supported. Save-and-continue opens step six,
reviewing assumptions. Native device behavior has not been verified by browser tests.

Reviewing assumptions is implemented at `/beranda/rencana/:id/tinjau` (step six).
It shows saved identity, confirmed location, sales, costs and funding, with edit
links for all five. Identity edits preserve the rest of the plan. Example labels
remain visible; arithmetic reuses saved costs/sales/funding and is explicitly not
a simulation. Missing sections have repair links and block saving the review.
Explicit acknowledgement and save record the reviewed assumption snapshot and
timestamp in the local draft; any changed assumption makes the review stale.
Navigation progress is not financial approval. Save failures preserve the prior
review and current checkbox. Reload and home continuation restore the review.
The draft remains editable. A current review exposes the cash-flow simulation
action; stale or incomplete reviews cannot run it. Browser tests do not establish
native-device behavior.

Local cash simulation version one is implemented at
`/beranda/rencana/:id/simulasi`: 1,500 seeded Monte Carlo paths over 12 or 24
months. Each month samples uniform average daily customers within the saved
range, multiplied by a user-selected -50% to +50% stress. Months are independent;
price, HPP, fixed costs and operating days are constant. Startup cash is own
capital plus borrowing minus equipment, renovation and deposit. Monthly cash
adds transaction margin and subtracts fixed costs and annuity payments until
tenor; no borrowing is counted as revenue. Initial and month-end zero/negative
cash count toward depletion probability. Paths continue after cash shortfalls.
P10/P50/P90 are marginal monthly quantiles, not individual trajectories or
extreme bounds. A responsive chart, month inspector and table expose the results.
Operational break-even excludes debt and tax; investment payback counts cumulative
operating cash before financing/tax, never injected funding. The reported payback
month requires at least half of paths to have recovered investment; the share
recovered within the horizon is also shown. Zero investment is handled explicitly.
Common seeded draws support comparisons across horizon and stress. Saved settings
carry model version and assumption snapshot; edits require a new review and reset
stale settings. Results recalculate deterministically, not as cached old outcomes.
The model assumes immediate cash sales and direct HPP payments. It omits demand
inference, ramp-up, trends, seasonality, closure days, tax, loan fees, insurance,
opening stock, additional capital, deposit return and asset sale. It cannot
establish real-world probability, business viability, creditworthiness or safe
capital. LLM summaries, financial PDFs and location-based demand calibration
remain future work. Android device behavior is not proven by browser checks.

Implementation choices for this preview: Skip and the final action open `/login`;
completion is stored locally under a versioned Lokavest key; `/onboarding`
replays the introduction. These are reversible defaults, not confirmed account
or cloud-sync requirements. Email/password and Google account entry now exist;
the user removed guest entry from account screens. Without Firebase configuration,
Masuk opens the local flow preview without credentials; configured authentication
still requires valid credentials and preserves backend token verification.
Home navigation is Beranda, Rencana, Akun. Local drafts are
scoped by Firebase UID or preview identity and persist only after explicit Save;
they are not synced to cloud and are not automatically migrated between identities.
Example plans are never presented as actual account records. Opening a plan
records it as the recent plan on that device. The user approved starting with
the returning-user flow, including one simulated example and one draft example.

The user explicitly requested login and registration with email/Gmail and Google.
Gmail is supported as an email address or the Google provider, not a separate
OAuth provider. The user also approved trying without an account for now. The
Bekal Usaha world extends to these account screens. Firebase client configuration,
provider enablement, Android native credentials, and live-device/provider testing
remain outstanding; mock-provider checks do not establish real sign-in success.

## Evidence on Hand

`README.md` and `docs/lokavest-scope.md` at the repository root describe scope and
development status. Existing source code demonstrates location analysis, not
validated financial forecasts. No verified user testimonials, adoption metrics,
business-success figures, or financial validation evidence have been supplied.
Example data must be identified as example data.

## Product Principles

- Make the experience understandable to users with limited financial knowledge.
- Connect location evidence to explicit assumptions rather than false precision.
- Let users inspect and change the assumptions behind results.
- Explain uncertainty and distinguish projections from observed outcomes.
- Make creating a business plan the primary action after onboarding.

Owned local drafts can be deleted from their detail page after confirmation.
Deletion failure preserves the draft; removing the last draft restores empty home.

## Open Decisions

- When account ownership becomes mandatory for future cloud/business features.
- The exact point at which any device permission is requested.
- Offline draft behavior and synchronization; not yet confirmed requirements.
- The visual system and scope of light and dark themes.
- Tablet support beyond the primary Android phone experience.
