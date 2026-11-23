# Framing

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

Framing combines location evidence with an editable financial simulation.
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

The current task is to implement the selected first-launch onboarding concept
as a local preview. Preserve the underlying analysis functionality.
The onboarding explains the product in plain language and leads into creating
a plan. The user approved three screens in this order: location potential,
capital planning, then simulation outcomes. Controls are Skip, Next, page
indicators, and Create a business plan on the last screen. Location permission
is requested when needed rather than during the explanatory onboarding.

## Brand Commitments

The product name is Framing. Product-facing copy and onboarding focus on Framing
and its users. Do not frame the product as a competition submission or introduce
previous project identities in product-facing copy.

The user selected the Bekal Usaha direction for onboarding: warm ivory, wheat,
brick actions, navy text, clear sans typography, and simple evidence diagrams.
The chosen code-led first-screen composition is recorded in the onboarding
surface brief. Other application surfaces have not yet been redesigned.

## Current Preview Boundary

The onboarding implementation is a local concept preview for review, not a
published release of the full financial product. Capital and simulation screens
describe the intended workflow and use clearly labeled illustrative data. They
do not run a financial model. The account-entry flow currently leads into the existing
`/app` location-analysis experience; a full business-plan creation flow is still
to be built before the financial onboarding can introduce a finished product.

Implementation choices for this preview: Skip and the final action open `/login`;
completion is stored locally under a versioned Framing key; `/onboarding`
replays the introduction. These are reversible defaults, not confirmed account
or cloud-sync requirements. Email/password and Google account entry now exist;
guest access uses anonymous Firebase identity when configured, preserving backend
token verification. `/app` remains the next destination until the new home is built.

The user explicitly requested login and registration with email/Gmail and Google.
Gmail is supported as an email address or the Google provider, not a separate
OAuth provider. The user also approved trying without an account for now. The
Bekal Usaha world extends to these account screens. Firebase client configuration,
provider enablement, Android native credentials, and live-device/provider testing
remain outstanding; mock-provider checks do not establish real sign-in success.

## Evidence on Hand

`README.md` and `docs/framing-scope.md` at the repository root describe scope and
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

## Open Decisions

- When account ownership becomes mandatory for future cloud/business features.
- The exact point at which any device permission is requested.
- Offline draft behavior and synchronization; not yet confirmed requirements.
- The visual system and scope of light and dark themes.
- Tablet support beyond the primary Android phone experience.
