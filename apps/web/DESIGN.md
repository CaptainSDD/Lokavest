---
name: Lokavest onboarding and account entry — Bekal Usaha
description: Warm evidence-led onboarding and approachable account entry for Lokavest.
colors:
  brick: "#bc3925"
  brick-hover: "#a73020"
  brick-active: "#92291c"
  wheat: "#f5ce6a"
  wheat-block: "#dcae39"
  reserve: "#55704a"
  ivory: "#fff8ea"
  on-brick: "#fffaf2"
  navy: "#1d3450"
  muted: "#46566a"
  road: "#fff3d4"
  outline: "#dbcdb7"
  auth-field: "#fffcf5"
  auth-outline: "#8c8272"
  google-white: "#ffffff"
  disabled-surface: "#f5f0e6"
  disabled-action: "#ddd2c0"
  disabled-ink: "#586271"
  field-error: "#a12d20"
  status-surface: "#f9e5ae"
  error-surface: "#f9e2d9"
  error-ink: "#82271c"
typography:
  headline:
    fontFamily: "Lokavest Onest, system-ui, sans-serif"
    fontSize: "2.25rem"
    fontWeight: 720
    lineHeight: 1.12
    letterSpacing: "-.035em"
  brand:
    fontFamily: "Lokavest Onest, system-ui, sans-serif"
    fontSize: "1.5625rem"
    fontWeight: 750
    letterSpacing: "-.04em"
  body:
    fontFamily: "Lokavest Onest, system-ui, sans-serif"
    fontSize: "1rem"
    lineHeight: 1.65
  action:
    fontFamily: "Lokavest Onest, system-ui, sans-serif"
    fontSize: "1rem"
    fontWeight: 650
    lineHeight: 1.4
  label:
    fontFamily: "Lokavest Onest, system-ui, sans-serif"
    fontSize: ".875rem"
    fontWeight: 600
  caption:
    fontFamily: "Lokavest Onest, system-ui, sans-serif"
    fontSize: ".6875rem"
    fontWeight: 500
    lineHeight: 1.5
  provider-action:
    fontFamily: "Lokavest Onest, system-ui, sans-serif"
    fontSize: ".9375rem"
    fontWeight: 600
    lineHeight: 1.5
  field:
    fontFamily: "Lokavest Onest, system-ui, sans-serif"
    fontSize: "1rem"
    lineHeight: 1.5
  form-status:
    fontFamily: "Lokavest Onest, system-ui, sans-serif"
    fontSize: ".8125rem"
    lineHeight: 1.6
  field-error:
    fontFamily: "Lokavest Onest, system-ui, sans-serif"
    fontSize: ".8125rem"
    lineHeight: 1.5
  field-hint:
    fontFamily: "Lokavest Onest, system-ui, sans-serif"
    fontSize: ".75rem"
    lineHeight: 1.6
  recovery-link:
    fontFamily: "Lokavest Onest, system-ui, sans-serif"
    fontSize: ".8125rem"
    fontWeight: 600
rounded:
  control: ".75rem"
  action: "1rem"
  marker: "1rem"
spacing:
  micro: ".25rem"
  marker-gap: ".5rem"
  copy-gap: ".875rem"
  standard: "1rem"
  page: "1.5rem"
  form-gap: "1.125rem"
  header-gap: "2rem"
components:
  button-primary:
    backgroundColor: "{colors.brick}"
    textColor: "{colors.on-brick}"
    typography: "{typography.action}"
    rounded: "{rounded.action}"
    padding: ".875rem 1.375rem"
    width: "100%"
  button-primary-hover:
    backgroundColor: "{colors.brick-hover}"
  button-primary-active:
    backgroundColor: "{colors.brick-active}"
  button-skip:
    backgroundColor: "transparent"
    textColor: "{colors.navy}"
    typography: "{typography.label}"
    rounded: "{rounded.control}"
    padding: ".625rem .75rem"
  button-back:
    backgroundColor: "transparent"
    textColor: "{colors.navy}"
    rounded: "{rounded.control}"
  progress:
    backgroundColor: "transparent"
    textColor: "{colors.navy}"
    rounded: "{rounded.control}"
    height: "3rem"
  button-primary-disabled:
    backgroundColor: "{colors.disabled-action}"
    textColor: "{colors.disabled-ink}"
  button-google:
    backgroundColor: "{colors.google-white}"
    textColor: "{colors.navy}"
    typography: "{typography.provider-action}"
    rounded: "{rounded.action}"
    padding: ".875rem .75rem"
    width: "100%"
  button-google-disabled:
    backgroundColor: "{colors.disabled-surface}"
    textColor: "{colors.muted}"
  auth-field:
    backgroundColor: "{colors.auth-field}"
    textColor: "{colors.navy}"
    typography: "{typography.field}"
    rounded: "{rounded.control}"
    padding: ".875rem 1rem"
  button-secondary:
    backgroundColor: "transparent"
    textColor: "{colors.navy}"
    rounded: "{rounded.control}"
    padding: ".75rem"
  button-guest:
    backgroundColor: "transparent"
    textColor: "{colors.navy}"
    typography: "{typography.label}"
    rounded: "{rounded.control}"
    padding: ".625rem .75rem"
  auth-notice:
    backgroundColor: "{colors.status-surface}"
    textColor: "{colors.navy}"
    typography: "{typography.form-status}"
    rounded: "{rounded.control}"
    padding: ".875rem 1rem"
  auth-error:
    backgroundColor: "{colors.error-surface}"
    textColor: "{colors.error-ink}"
    typography: "{typography.form-status}"
    rounded: "{rounded.control}"
    padding: ".875rem 1rem"
  diagram-stage:
    backgroundColor: "{colors.wheat}"
    padding: "1.25rem 1.5rem .875rem"
---

# Design System: Lokavest onboarding and account entry — Bekal Usaha

## Overview

**Creative North Star: "Bekal Usaha"**

Warm packaging-like color fields, clear sans typography, and authored evidence diagrams make business planning approachable. Navy carries explanation, wheat gives diagrams a consistent setting, and brick makes the next action easy to locate. The result is spacious, direct, and friendly to beginners reading Indonesian.

This recorded system applies to onboarding, login, signup, recovery, account status, and the returning-user home in `src/features/onboarding/`, `src/features/auth/`, and `src/features/home/`. It describes an unpublished browser UI preview and mocked authentication integration of the React interface intended for a Capacitor Android app. The home is an ordinary extension of Bekal Usaha; it introduces no new visual world or normative token ramp. Existing map, landing, standalone account/profile, and membership surfaces retain their separate incumbent styles. Approved compositions remain in the onboarding, auth, and home surface briefs under `.impeccable/surfaces/`.

**Key Characteristics:**
- Warm opaque fields and flat depth.
- One clear next action with generous touch targets.
- Local Onest typography and crisp authored SVG evidence diagrams.
- Responsive scrolling and reduced-motion support.
- Opaque labeled fields and honest account states, with a clearly labeled preview when account services are unavailable.

Source evidence: onboarding styles/components and progress storage; `AuthPage.tsx`, `AuthSheet.tsx`, `AuthField.tsx`, `auth.css`, and `src/main.tsx`; product boundaries come from `PRODUCT.md`. Finish review permits unpublished browser UI and mocked integration only. Onboarding evidence remains in `.impeccable/review/`; auth evidence adds twelve captures and ten mocked behavior cases in `.impeccable/review/auth/checks.json`. Reported project validation includes 114 unit tests and a final build/Capacitor sync. These do not establish real provider authentication, email delivery, or Android device behavior.

Home scope and behavior are evidenced by `HomePage.tsx`, `home.css`, `plans.ts`, `AuthPage.tsx`, the route table, and the home surface brief. First-plan browser evidence comprises nine captures in `.impeccable/review/first-plan/`, covering phone, short, large, and desktop forms, empty and owned home, examples, address entry, and storage failure. This prose reconciliation preserves the incumbent frontmatter and `.impeccable/design.json`; home-specific metric sizes and small badge/chart corners are not promoted into reusable tokens.

The business-location extension is evidenced by `LocationStep.tsx`, `LocationMap.tsx`, `location-services.ts`, `location-step.css`, `home.css`, `HomePage.tsx`, `plans.ts`, and its location surface brief. Twelve browser captures in `.impeccable/review/location/` cover empty, search, current-position, denied, saved, storage-error, later-draft, address-focus, short-phone, large-text, and desktop states. `checks.json` records ten passing integration cases, including no initial permission prompt, explicit confirmation, reload restoration, independent business-pin movement, recovery, and overflow. These checks do not establish native GPS or production third-party availability. This ordinary extension preserves the incumbent tokens and sidecar.

The sales-planning extension is evidenced by `SalesStep.tsx`, `sales-step.css`, `sales.ts`, `plans.ts`, `HomePage.tsx`, `LocationStep.tsx`, and its sales surface brief. Eight captures in `.impeccable/review/sales/` cover empty, filled, invalid, saved, storage-error, desktop, short-phone, and large-text states. Its `checks.json` records twelve passing integration cases, including explicit save/reload, retained example provenance, recovery, arithmetic, and continuation into costs. Finish review permits browser preview scope only; reported validation is 122 tests, build, and Android Capacitor sync, without native-device verification. This ordinary extension preserves the incumbent token frontmatter and sidecar.

The business-costs extension is evidenced by `CostsStep.tsx`, `costs-step.css`, `costs.ts`, `plans.ts`, `HomePage.tsx`, `src/main.tsx`, and its costs surface brief. Ten captures in `.impeccable/review/costs/` cover empty, filled, loss, invalid, saved, storage-error, desktop, short-phone, large-text, and legacy states; `checks.json` records fourteen passing cases and no errors. Finish review permits shipping within browser preview scope; reported validation is 127 tests, build, and Android Capacitor sync. Native-device behavior remains untested. This ordinary extension preserves the incumbent token frontmatter and sidecar.

The modal-and-loan extension is evidenced by `FundingStep.tsx`, `funding-step.css`, `funding.ts`, `plans.ts`, `CostsStep.tsx`, `HomePage.tsx`, `src/main.tsx`, and its funding surface brief. Ten captures in `.impeccable/review/funding/` cover empty, no-loan, loan, zero-interest, invalid, shortfall, storage-error, desktop, short-phone, and large-text states; `checks.json` records thirteen passing cases and no errors. Finish review permits browser preview scope only; reported validation is 132 tests, build, and Android Capacitor sync, without device proof. This ordinary extension preserves the incumbent token frontmatter and sidecar.

The assumptions-review extension is evidenced by `ReviewStep.tsx`, `review-step.css`, `review.ts`, `plans.ts`, `FundingStep.tsx`, `HomePage.tsx`, `src/main.tsx`, and its review surface brief. Twelve captures in `.impeccable/review/assumptions/` cover default, acknowledgement error, saved, stale, no-loan, storage-error, desktop, short-phone, large-text, missing, small-loan, and edit-return states. Its `checks.json` records fourteen passing cases and no errors. Reported validation is 135 tests and build; finish review permits browser preview scope, without native-device proof. This ordinary extension preserves the incumbent token frontmatter and sidecar.

The local cash-simulation extension is evidenced by `CashSimulation.tsx`, `CashChart.tsx`, `cash-simulation.css`, `cash-engine.ts`, `plans.ts`, `ReviewStep.tsx`, `HomePage.tsx`, `src/main.tsx`, and its cash-simulation surface brief. Ten captures in `.impeccable/review/cash/` cover base, stress, month zero, storage-error, methodology, desktop, short-phone, large-text, stale-review, and flat-range/initial-deficit states. Its `checks.json` records twelve passing cases and no errors. The fresh full review permits shipping the browser preview with no fixes; reported validation is 140 tests and build. Android release and native-device behavior remain unverified. This ordinary extension preserves the incumbent token frontmatter and sidecar.

## Colors

Warm ivory and wheat form the canvas; brick and navy carry action and information. The frontmatter is the normative palette.

### Primary
- **Brick:** primary actions, active progress, the brand period, location emphasis, equipment allocation, and cash-range boundaries. Hover and pressed variants darken the action.
- **On Brick:** action text and the central location point.

### Secondary
- **Wheat:** the common diagram field.
- **Wheat Block:** neighborhood blocks within the location diagram.
- **Reserve Green:** the reserve portion of the example capital diagram, with a matching legend marker. This is a data category, not an additional action color.

### Neutral
- **Warm Ivory:** the full onboarding canvas.
- **Navy:** headings, brand, navigation, focus outlines, diagram labels, and central cash trajectory.
- **Muted Navy:** explanatory body copy.
- **Road Cream:** streets and the capital ring track.
- **Warm Outline:** onboarding scrollbar and auth separator strokes.
- **Field White / Auth Outline:** opaque form surfaces and stronger visible field/provider borders; the auth outline intentionally differs from the onboarding scrollbar token.
- **Google White:** neutral provider button; hover uses Road Cream. Provider G colors belong to the recognizable inline provider mark, not a new general accent palette.
- **Disabled Surface / Disabled Action / Disabled Ink:** distinguish unavailable provider and primary controls while retaining readable labels.
- **Status Surface:** warm account availability/status panel with navy text.
- **Error Surface / Error Ink / Field Error:** recoverable global errors and inline field validation. Error roles supplement explicit text and accessible alerts.

### Named Rules
**The Readable Roles Rule.** Keep explanatory text navy or muted navy on warm opaque fields, and primary action text on-brick on brick.

## Typography

**Display Font:** Lokavest Onest, with system-ui and sans-serif fallbacks.
**Body Font:** Lokavest Onest, with the same fallbacks.

The bundled variable font (`src/assets/fonts/onest-latin.woff2`, weights 100–900, swap) supplies the system's deliberate type character. System fonts are loading fallbacks, not the chosen display face.

### Hierarchy
- **Headline:** compact, balanced screen headings using the headline token. The current headings include authored line breaks.
- **Brand:** a smaller, heavier wordmark using the brand token and a brick period.
- **Body:** readable explanation using the body token, constrained to (34ch).
- **Action / Label:** action and navigation tokens distinguish the full-width next action from Skip.
- **Caption:** quiet visible example/illustration labels using the caption token.
- **Provider action:** slightly denser Google label using the provider-action token.
- **Field:** input text uses the field token; visible field labels reuse the label token.
- **Form status / Field error / Recovery link:** compact status copy, validation, and recovery navigation use their distinct form tokens.
- **Field hint:** concise rule guidance uses the field-hint token. Divider text also uses (.75rem), with the inherited (1.5) line-height. These additions belong to account entry, not a replacement of onboarding body sizes.
- **Diagram text:** SVG uses its own internal coordinate scale: labels (13px, 500), capital total (27px, 700, -.03em), values (13px, 650), and legend/chart notes (11px). These scale with the SVG and are not an application text ramp.

### Named Rules
**The Authored Diagram Rule.** Keep diagram titles, descriptions, and example captions with their authored vectors; a small chart label is not a reusable body-text style.

## Layout

A single centered column has maximum width (30rem), minimum height (100svh), and horizontal page padding (1.5rem). The header has minimum height (3.375rem). The document remains scrollable; it does not clip content to a fixed phone frame. The footer uses auto top margin and (1.125rem) top padding to sit low when space allows and flow below copy when it does not.

The recurring rhythm uses quarter-, half-, and whole-rem separation with larger purposeful gaps. The stage begins after (1.625rem), headline copy after (1.875rem), and explanation after the headline's (.875rem) bottom margin. At phone widths the stage extends across page padding. Its minimum height is (20.625rem), and SVG height is (17.5rem).

At minimum width (48rem), the stage is inset and rounded with (1rem) horizontal padding; screen top padding becomes `max(1.5rem, calc((100svh - 53rem) / 2))`. At maximum height (44rem), stage minimum height becomes (15rem), SVG height (12rem), stage margin (1rem), copy top padding (1.5rem), and page vertical padding (.75rem top, 1.5rem bottom). Safe-area environment insets are added to phone padding in CSS; their native behavior has not been verified.

Navigation controls have minimum (3rem) targets; the primary action has minimum height (3.5rem). These are 48px and 56px equivalents at the default 16px root size. Browser checks cover 390×844, 360×640, desktop, and enlarged browser text. They do not verify Android OS font scaling, system bars, native Back, or device safe areas.

Account entry preserves the centered (30rem) maximum, (100svh) minimum, and (1.5rem) horizontal page padding. It uses (1.5rem) top/bottom padding plus safe-area insets. Header bottom separation is (2rem); the wheat brand-mark container is (3.5rem) square with (1rem) corners. Deck-to-form separation is (1.75rem), provider separator margins (1.5rem), and field stack gap (1.125rem). Short viewports at maximum height (44rem) reduce top padding to (.75rem) plus safe-area inset and header/mark bottom margins to (1.25rem). Long email/status text wraps anywhere. Forms scroll with the page rather than relying on a fixed keyboard-height frame; actual keyboard and system-back behavior remain unverified.

The returning-user home expands to a (70rem) maximum shell, with (1.5rem) phone gutters and bottom clearance for fixed navigation plus safe-area insets. At minimum width (48rem), gutters become (3rem) and the recent-plan/other-plan region uses two columns. Detail and editing screens remain narrower. At maximum width (23rem), gutters reduce to (1rem) and recent-plan metrics stack. These are surface layout choices rather than replacements for the onboarding/account column.

The business-location editor keeps the home shell and a single scrolling phone column: search and current-position controls precede the map, with the wheat selection summary below. At minimum width (60rem), map and summary use (1.3fr / 1fr) columns with a (2rem) gap. Map height changes from (22rem) to (28rem); the summary remains in normal page flow. Bottom navigation is hidden in this editor. These are location-surface arrangements, not new global layout tokens.

Sales planning stays within a (64rem) maximum and places the form before the calculation and save actions in a scrolling phone column. At minimum width (60rem), the workspace uses (1.2fr / 1fr) columns with a (3rem) gap. Customer fields adapt to available width and stack below (23rem). The wheat calculation uses page-scale padding and action corners; its currency values wrap and use tabular numerals. These are local sales arrangements, not a new global layout or type ramp.

Business costs reuse the sales maximum width (64rem), scrolling phone column, and desktop split at minimum width (60rem), with (1.2fr / 1fr) columns and a (3rem) gap. Three borderless fieldsets precede the wheat result and save actions on phones. The result remains in normal flow alongside the form on desktop; its page-scale padding and action corners reuse the incumbent material. Itemized amounts wrap and use tabular numerals. These are local costs arrangements, not new layout tokens.

Funding reuses the (64rem) maximum and scrolling phone sequence: business context, own capital, optional loan fields, wheat summary, then save actions. At minimum width (60rem), inputs and results use (1.2fr / 1fr) columns with a (3rem) gap. The summary stays in normal flow, uses page-scale padding and action corners, and wraps tabular currency values. Its ruled totals distinguish available funds and the remainder or shortfall. The outlined checkbox row is a generous target; its revealed loan fieldset is borderless. These are local funding arrangements, not new layout or type tokens.

Assumptions review reuses the (64rem) maximum and scrolling phone sequence: progress and status, five saved-assumption groups, wheat arithmetic, then acknowledgement and actions. Flat groups use bottom rules and (1.5rem) separation. At minimum width (60rem), groups and the calculation's inner sections use two equal columns, with (3rem) between group columns; the wheat calculation spans the workspace. Edit links retain (3rem) minimum targets. Definition-list rows wrap, currency and coordinates use tabular numerals, and the action stack remains within (40rem). These are local review arrangements, not new layout or type tokens.

Cash simulation reuses the (64rem) maximum and scrolling phone column: review return, business context and example notice, horizon and sales-stress controls, full-width cash chart, month selector and wheat inspector, three ruled interpretations, disclosures, and save actions. At minimum width (48rem), controls use (1fr / 2fr) columns and the inspector uses three equal columns; at (60rem), the interpretations use three equal columns with a (2rem) gap. The responsive SVG retains a (300px) height; only the disclosed monthly table scrolls horizontally. Inspector currency wraps and uses tabular numerals. These are local simulation arrangements, not new layout or type tokens.

## Elevation & Depth

This surface uses flat opaque fields without box shadows, blur, or floating cards. Wheat establishes the diagram plane; solid and dashed vector lines describe evidence rather than elevation. Low-opacity navy hover/pressed fills are interaction feedback. The account-entry extension preserves flat depth, adding stroke-defined fields and tonal status panels. It does not prohibit the separate app's incumbent glass/map treatments.

## Shapes

Buttons and navigation targets are gently rounded using the control and action tokens. Progress dots become a short pill for the current step: inactive marks (.4375rem) and active marks (1.6875rem) share the same height (.4375rem). Circles, rounded neighborhood blocks, a capital ring, and open cash trajectories are native to this diagram language. The phone diagram stage is rectangular; its rounded desktop treatment follows Layout.

## Components

### Buttons

The brick next action spans the column, aligns its label and authored (24px) arrow at opposite ends, and retains a (1rem) gap. It uses the primary, hover, and active tokens with a background transition (150ms ease-out). Skip is a transparent text button; Back is a transparent grid-centered arrow button. Both use navy interaction fills (`#1d34500a` hover, `#1d345014` active).

All buttons receive a navy focus outline (2px) offset by (4px); the primary action uses a (5px) offset. Inline SVG arrows use currentColor, rounded strokes, and hidden decorative semantics. No icon font or glyph substitutes are used.

### Navigation

Three progress buttons have accessible step names and expose the selected item with `aria-current="step"`. Inactive marks are navy at (.25) opacity; the current mark is opaque brick. Width and opacity transition over (180ms ease-out). Selecting a step updates `langkah` in the URL; previous and next use the same step model. Step changes focus the heading and scroll to the top without animated scrolling. The heading's programmatic focus has no visible outline; interactive button focus remains visible.

### Evidence Diagram Stage

Location, example capital allocation, and example cash-range SVGs share one wheat stage and (340×280) viewBox. Each has a descriptive title, description, and visible caption. Capital and cash numbers are illustrative, not computed results. Dashed lines, distinct paths, labels, and the capital legend supplement color.

The diagram enters with clipping and horizontal translation (.375rem) over (280ms, cubic-bezier(.16, 1, .3, 1)). Under `prefers-reduced-motion: reduce`, entrance animation and button/progress transitions are removed. There are no raster assets in onboarding or account entry; provider and brand marks are authored inline vectors.

### First-use Completion and Replay

Root shows onboarding unless `framing.onboarding.v1` equals `complete` in local storage. Skip and the final action write completion and replace the route with `/login`. Storage access is guarded; unavailable storage does not prevent entry. `/onboarding` always permits replay; `langkah` supports `lokasi`, `modal`, and `simulasi`, with unknown values falling back to the first step. Explicit `/app` routing and its authentication remain in place. There is no onboarding account or permission prompt.

The final onboarding action introduces email/password or Google entry at `/login`. Returning to root after completion also opens `/login`. `/signup` and `/register` share registration; `/lupa-sandi` is recovery. Successful account entry and the unconfigured Masuk preview continue through `/mulai`, which checks owned local drafts for the Firebase UID or preview identity. With no owned draft it opens `/beranda/baru`; otherwise it opens `/beranda`. Examples never satisfy that check. Existing `/app` location analysis remains independently accessible. The six-step local assumption workflow is implemented through explicit review, followed by local cash simulation for reviewed owned drafts. Cloud synchronization, theme expansion, tablet behavior, and future permission/account requirements remain open.

### Returning-user Home and Local Plans

Owned draft details expose Hapus draft. A native modal dialog names the draft and requires confirmation, initially focusing Batal. Escape cancels. Confirmed deletion writes only the current identity's local collection before navigating home, clears the recent-plan pointer when relevant, and announces success. Storage failure leaves the dialog and draft intact with a recovery message. Deleting the last draft restores empty home; illustrative examples have no delete action.

The home highlights the recent plan on wheat and places other plans in flat, outlined warm-white rows. Brick actions, navy copy, local Onest, and existing control/action corners carry the incumbent system into this surface. Bottom navigation links Beranda (`/beranda`), Rencana (`/beranda/rencana`), and Akun (`/beranda/akun`); the active link has a warm status fill and brick text. The list filters all, draft, or simulated plans using pressed button state. Detail routes use `/beranda/rencana/:id`; initial plan creation uses `/beranda/baru`. Opening a plan records it as the recent plan on that device.

Owned home and plan lists exclude examples. Lihat contoh opens the separate `/beranda/contoh` collection with visible Contoh labels. The simulated example opens an explicitly illustrative result with capital, payback, cash-depletion figures, and an accessible cash bar chart; none are computed from location or edited costs. Its older explanations still describe unfinished simulation capabilities; this copy is distinct from the implemented owned-draft model and is recorded as drift below. Copying example assumptions creates a separate local draft. Existing later-step drafts also expose operating costs. The six-step progress display now reaches saved-assumptions review; it indicates workflow position rather than financial approval.

The first-plan form focuses on business name and category, with progress at step one, a brick Lanjut pilih lokasi action, and Nanti saja at the top right. Bottom navigation is hidden on `/beranda/baru`. Skipping blank fields opens empty home without creating a draft. Skipping partial input saves a step-one draft before navigating; category-only input uses the fallback name Rencana usaha. A failed write retains the form and entered values with an explicit notice. Continue validates the required fields, saves step two, and opens `/beranda/rencana/:id/lokasi` for business-location selection. Resuming a step-one draft reuses its ID when continuing, without creating a duplicate.

Draft persistence follows explicit actions: first-plan Continue, partial-input Nanti saja, copying an example, Simpan draft, and location confirmation write local storage. There is no autosave or cloud sync. Storage keys are scoped to Firebase UID or the preview identity, with no automatic migration between identities. Successful saves and copied/new drafts retain status feedback after navigation. Example records stay separate from user-created local drafts. Configured signed-out users return to `/login`; missing configuration permits the labeled preview.

Home links, buttons, inputs, selects, and textareas retain a (2px) navy focus outline with (4px) offset; field carets are brick. Route changes focus the main region and scroll to the top; programmatic region focus suppresses its outline while interactive focus remains visible. Primary controls retain (3.5rem) minimum height, filters and compact actions (3rem). Home uses authored inline SVG icons and CSS bars; no raster assets were generated.

### Business-location Selection

The map frame uses action corners, a visible auth-outline border, warm loading/retry surfaces, and no added shadow. Real OpenStreetMap tiles provide geographic detail; their native map symbols and colors are contextual data, not an expanded application palette. The authored brick business pin has an ivory edge and center. A separate navy device-position point and translucent accuracy circle remain independent when the business pin moves. Search uses a navy utility button, leaving brick for confirming the chosen business location. Attribution stays visible below the map.

Search runs on submission and presents labeled result buttons. The current-position action alone requests browser or native location; there is no initial prompt or background tracking. The initial Malang viewport has no business pin and explicitly discloses that no location has been selected. Users can tap the map, drag the business pin, pan by keyboard and choose its center, or enter validated coordinates manually. Permission, search, map-loading, tile, and storage failures retain recovery paths.

The wheat summary uses action corners and page-scale padding, with tabular coordinates and a labeled editable address. Its textarea shares the opaque field surface, control corners, brick caret, and visible navy keyboard focus. Coordinates and a nonblank address become the owned draft's location only through Konfirmasi lokasi. A failed write retains the current choice and the previously saved draft; reload restores confirmed coordinates and address. Confirmation focuses the summary and announces the saved state, while editing marks the choice as unsaved. Step two remains current on the location page; saved feedback exposes a link to sales planning at step three. The public Photon search endpoint is configurable; its availability and native-device GPS remain unverified beyond browser integration.

### Sales Assumptions and Gross Revenue

The sales form reuses warm opaque fields, visible labels, navy focus outlines, brick primary actions, outlined secondary actions, and authored inline arrows. Confirmed business name and address give context above the form. A borderless fieldset groups quiet/busy daily customer inputs; associated hints explain one transaction per customer daily and the required range order. The wheat calculation names both endpoints, shows the multiplication, and defines gross revenue before costs. Empty or invalid assumptions clear the result rather than inventing values; updates use a polite live region.

The help action fills only blank inputs with category-based examples. A warm status surface identifies example provenance, retained after editing and reload; these numbers do not describe measured demand or category benchmarks. Explicit save persists the local draft; continue saves and opens the existing step-four costs editor. A save status confirms success, while a recoverable error panel receives focus and preserves inputs after failure. Native required/range validation remains in place. The workflow continues through costs, funding, and assumptions review into the local cash simulation.

### Business Costs and Operating Results

The cost editor reuses opaque labeled fields, navy focus, outlined help/return actions, brick save, and authored inline arrows. Borderless fieldsets separate three initial-investment inputs, per-transaction HPP, and five monthly fixed-cost inputs. Associated hints distinguish refundable deposit from rent and direct costs from recurring costs. Required whole-rupiah inputs accept explicit zero; blanks and invalid amounts do not produce a monthly result. The helper fills only blanks, with a warm provenance notice that stays visible after editing and reload. Legacy rent and aggregate other costs retain their values and an explanation rather than an invented breakdown.

The wheat summary separates initial investment from two named sepi/ramai definition lists. Each shows saved-sales revenue, monthly HPP, fixed costs, and a ruled, heavier operating-result row; negative results explicitly say Rugi operasional. A polite atomic live region announces the calculation. The visible formula and caveat explain that initial investment is not deducted monthly and tax, interest, and depreciation are excluded. This arithmetic does not establish cash balance, payback, or business viability. Saved sales remain visible with an edit link.

Explicit save and save-and-return actions persist the owned local draft, with a saved status or a focused recoverable alert that retains current inputs and previous saved data on failure. Reopening restores costs and example provenance. Save-and-continue persists step five and opens `/beranda/rencana/:id/modal`; saving costs alone keeps the current progress. No raster assets or new reusable token values are introduced.

### Own Capital and Optional Loan

The funding editor reuses opaque labeled numeric fields, navy keyboard focus, an outlined secondary action, brick save, and authored inline arrows. Business name and saved location anchor the form. An outlined native checkbox reveals principal, annual interest, and month inputs, with associated hints and an explicit fixed-rate annuity explanation: monthly interest is annual interest divided by twelve, and the first payment is one month after disbursement. Whole-rupiah own capital accepts explicit zero; loan interest accepts zero. Empty or invalid inputs leave the calculation unfilled rather than treating blanks as zero. Deselecting the loan removes inactive debt from saved assumptions.

The wheat summary exposes the saved investment requirement and an edit-costs link, retaining visible example-cost provenance. Definition lists show own capital, loan, total funds, investment subtraction, and a plainly named remainder or shortfall. Ruled, heavier totals and tabular numerals support comparison without relying on color. A separate repayment section shows monthly installment and, when borrowing, total repayment and interest. A polite atomic live region announces updates. The method and exclusions remain explicit; the result does not establish affordability, safe capital, loan approval, or cash-flow viability.

Explicit save persists the owned local draft and announces success; save-and-return opens home with feedback. A focused recoverable alert preserves current fields and prior saved data if writing fails. Reload restores saved funding, and subsequent cost edits recalculate the requirement while retaining loan assumptions. Step-five drafts resume here, with bottom navigation hidden in the editor. Save-and-continue advances to step-six assumptions review, whose current saved state enables local cash simulation. No raster assets or reusable token values are introduced.

### Saved Assumptions Review

Borderless sections with ruled definition lists expose saved identity, confirmed location, sales, costs, and funding. Underlined edit links with authored inline arrows open each editor; identity edits preserve other plan fields, and step-six drafts expose Kembali ke tinjauan. Warm example notices retain sales and cost provenance. The wheat summary reuses existing sales/cost/funding arithmetic for sepi/ramai operating results and initial funding, with explicit losses, shortfalls, exclusions, and the statement that this is not simulation. Funding and review preserve up to four decimal places for nonzero currency below one rupiah rather than displaying a zero installment.

A native labelled checkbox requires explicit acknowledgement before saving a review snapshot and timestamp to the owned local draft. Current, unreviewed, and stale states are stated in a status region; changes to saved assumptions invalidate the previous review. Missing sections expose repair links and disable acknowledgement and save. Validation and failed storage writes focus a recoverable alert, retaining current acknowledgement and prior saved data. Reload and home continuation restore step six. A current review exposes Jalankan simulasi arus kas; review arithmetic remains distinct from that calculated destination and from financial approval. Brick primary and outlined return actions, navy focus, warm status/error surfaces, and existing corners are inherited; no raster assets or reusable tokens are introduced.

### Local Cash Simulation

The cash fan is authored SVG data geometry on ivory: a translucent wheat P10–P90 band, dashed brick lower line, solid navy median, dotted navy upper line, explicit zero baseline, and a dashed month cursor with a median point. The wrapped legend names all three line styles; the SVG has a descriptive title and description. A labelled native month slider moves the cursor and the wheat, politely announced definition-list inspector, including B0. A disclosed monthly table provides exact figures in a keyboard-focusable scrolling region. Native horizon and stress controls retain opaque fields, brick range accents, generous targets and inherited navy focus. Metrics use ruled flat sections rather than floating cards; methodology uses native disclosures with visible focus.

Only owned drafts with a current saved review can open results at `/beranda/rencana/:id/simulasi`; stale or incomplete reviews show a repair action and no old results. The locally computed model uses (1,500) seeded paths over (12/24) months, with uniform monthly average customers from saved bounds and a (−50% to +50%) stress control. Stable random draws allow comparisons as controls change without rewriting sales assumptions. Price, HPP, fixed costs and operating days stay fixed; B0 subtracts investment from capital plus borrowing, and annuity payments stop at tenor. The three interpretations distinguish ever reaching zero or negative cash, including B0; operational break-even; and investment payback from unlevered operating cash. Plain-language disclosures explain percentiles, model assumptions, exclusions, and the absence of measured demand calibration or a safe-capital recommendation. Example provenance remains visible.

Brick save persists the horizon, stress, seed, model version and assumption snapshot; reopening deterministically recalculates results. A recoverable alert retains the current scenario and previously saved settings after failed writes. Changed assumptions require a new review and invalidate old settings. Draft status stays Draft after simulation; the older example result remains explicitly illustrative. Return-to-review, edit-assumptions and home links keep recovery visible. No raster assets, new global tokens, viability verdict or Android verification are introduced.

### Account Fields and Actions

Opaque inputs use a (1px) auth-outline border, control corners, and (3.5rem) minimum row height. Input padding is (.875rem 1rem); the caret is brick. Focus-within changes the border to navy and adds a (2px) navy outline offset by (2px), replacing the input's own outline. Errors change the border to field-error and add an associated text alert. Labels are explicit; hints and errors are linked with `aria-describedby`, invalid inputs expose `aria-invalid`, and validation focuses the first invalid input.

Password reveal is a separate (3rem) target with a (1.25rem) authored eye vector, `aria-pressed`, and an accessible changing label; it preserves the input value. Signup states username and password rules before submission. Primary auth actions reuse the brick geometry with a (22px) forward vector and explicit disabled colors. Auth state changes are immediate; no new animation or transition is introduced. Google uses a full-width neutral bordered button, a (20px) inline G, centered label, and (.75rem) gap. Its disabled vector opacity is (.55). The guest action is removed; recovery and account-switch links retain generous minimum-height targets. Retry-verification uses a transparent outlined secondary action. Button/link focus uses the shared (2px) navy outline and (4px) offset.

### Account Status and Integration Boundaries

Notice/status and recoverable error panels use control corners, (.875rem 1rem) padding, and explicit text with `role="status"` or `role="alert"` as appropriate. Pending labels and disabled controls prevent duplicate operations. Profile-save retries reuse the authenticated account instead of creating it again; login preserves existing profiles. Signup confirmation distinguishes successful verification-email sending from a failed send and exposes retry. Password recovery returns a generic confirmation without disclosing whether an email is registered. Signup confirmation distinguishes successful verification sending from a failed send and provides retry. Recovery uses a generic non-enumerating confirmation. Profile retries reuse the authenticated account; the flow does not claim completion when profile persistence fails.

Web Google entry uses a popup. Android is wired to obtain a native Google token and sign into the same JavaScript Firebase credential session only when `google-services.json` is present; missing native configuration excludes the plugin to avoid initialization failure. The present Firebase/provider configuration is empty: Google and account-creation actions show honest unavailability. Only unavailable account configuration permits Masuk to open the labeled local preview without credentials; configured authentication retains credential validation. The guest button and footer are removed. The G is a provider mark, not a glyph icon or raster asset. No real account login or email delivery has been verified. Live provider setup, native credentials, hardware, system Back, keyboard, OS font scale, and device safe-area validation remain outstanding.

## Do's and Don'ts

### Do:
- **Do** preserve warm opaque fields, navy explanation, and brick primary actions within onboarding, account entry, and the returning-user home.
- **Do** keep generous targets, visible button focus, scrolling, and reduced-motion behavior.
- **Do** retain explicit example labels and descriptive SVG semantics for illustrative financial diagrams.
- **Do** preserve visible field labels, associated errors, password reveal, and honest disabled/pending/provider status.

### Don't:
- **Don't** apply this scoped system to untouched map, landing, standalone account/profile, or membership surfaces without a separate approved change.
- **Don't** represent illustrative diagrams as computed financial outcomes, or present the local model as measured demand, financial approval, or a released Android product.
- **Don't** treat browser checks as proof of Android device behavior.

Not canonized or repaired: the home's advisory metric sizes and (.375rem) badge/chart corners remain local deviations, not a new type or shape ramp; the existing workflow step labels remain local navigation context rather than a reusable eyebrow style; the separate app's cool teal/indigo glass system remains a scope boundary. Older example/editor copy still describes simulation as unfinished despite the owned-draft local model; that pre-existing copy drift is not a system rule. The sidecar still carries historical guest-entry snippets and onboarding/auth-only narrative; this pre-existing drift is preserved under the ordinary-extension boundary. Real provider authentication/configuration and native hardware, Back, keyboard, OS font scale, and safe-area behavior remain unverified. This documentation pass preserves incumbent tokens and repairs no UI defects.
