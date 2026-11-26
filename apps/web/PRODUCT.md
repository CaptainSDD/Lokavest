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
advances to the existing costs draft editor, with a link back to edit sales.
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
four costs editor; funding and financial simulation are still unfinished.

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
