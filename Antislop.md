# Anti-Slop Web Design: What NOT to Do

A checklist of the defaults that make a website read as templated or AI-generated. Every item below is a _default_, not a _choice_. Some are fine when a brief genuinely calls for them, but if you reach for them because they're easy, the result is slop.

**Rule zero:** If the brief explicitly asks for one of these looks, follow the brief. Otherwise, don't spend your freedom on a default.

---

## 1. Typography

### Fonts

- DON'T use the same font stack you'd use on every project (Inter, Roboto, Open Sans, Poppins, Montserrat, system-ui as a "design decision").
- DON'T pair a high-contrast display serif with a clean sans by reflex (the "Playfair + Inter" look).
- DON'T use three or more typefaces. One family, or two that are clearly distinct from each other.
- DON'T pair two fonts that are almost the same (two similar sans-serifs). It looks like a mistake, not a pairing.
- DON'T use a monospace face for small labels, tags, and data just to look "technical."
- DON'T use a typeface unrelated to the subject. A toy brand and a law firm should not share a type personality.
- DON'T treat type as a neutral delivery vehicle. Headlines are a design element; give them a point of view.

### Size and scale

- DON'T use random sizes (17px here, 19px there). Set a real type scale (e.g. 1.2 or 1.25 ratio) and stick to it.
- DON'T make body text smaller than 16px on screen.
- DON'T make the hero headline huge and everything else the same medium-small size with no mid-level hierarchy.
- DON'T use more than 5 or 6 distinct sizes on a page.
- DON'T use tiny grey microcopy (11-12px, light grey) for content people actually need to read.

### Spacing and measure

- DON'T let line length run past about 80 characters. Aim for 45-75.
- DON'T use tight line-height on body text. Use around 1.5 for sans, slightly more for serif.
- DON'T use loose line-height on big headlines. Tighten it (about 1.0-1.15).
- DON'T letter-space (track out) body text or lowercase text.
- DON'T center-align long paragraphs. Center alignment is for short lines only.
- DON'T justify text without hyphenation. You'll get rivers of whitespace.

### Typographic tells

- DON'T accent a single word in a headline with italics, bold, or a different color ("Build _faster_ with us").
- DON'T put a tracked-out ALL-CAPS eyebrow label above every heading.
- DON'T use all caps for labels as a blanket style.
- DON'T add typographic labels above content that don't carry real information.
- DON'T use numbered markers (01 / 02 / 03) unless the content is truly a sequence (steps, timeline).
- DON'T join meta strings with middle dots ("Design · Strategy · Build") by reflex.
- DON'T build labels as `WORD — fragment` with a spaced em dash.
- DON'T append `→` to every link and button.
- DON'T use more than one or two font weights per typeface without a reason.

---

## 2. Color

### The "AI palette" clusters

- DON'T default to **warm cream background (~`#F4F1EA`) + high-contrast serif + terracotta/clay accent (~`#D97757`).**
- DON'T default to **near-black background + one acid-green or vermilion accent.**
- DON'T default to the **purple-to-blue gradient** (hero background, button, headline text, or all three).
- DON'T default to **pastel blob gradients / mesh gradients** behind everything as "atmosphere."

### Neutrals and contrast

- DON'T use pure `#000` on pure `#fff` for everything (harsh), but also DON'T default to tinted near-black (`#0B0B0B`, `#111`) as a stand-in for a real decision.
- DON'T use light grey text on white. Check contrast: 4.5:1 minimum for body text, 3:1 for large text.
- DON'T use color as the only way to show state (errors, success, selected). Add an icon or text.
- DON'T use pure saturated red/green for status without checking colorblind accessibility.

### Palette discipline

- DON'T use more than one accent color unless each has a distinct job.
- DON'T use the accent color on everything. If everything is highlighted, nothing is.
- DON'T pick colors with no relation to the subject. Draw from the industry, materials, and world of the product.
- DON'T use gradient washes as decoration on cards, buttons, and backgrounds all at once.
- DON'T use a palette of 8+ unrelated hex values. Define 4-6 named colors and derive from them.

---

## 3. Layout and Structure

### The SaaS-card kit

- DON'T chop all content into identical rounded cards in a 3-column grid.
- DON'T use one border-radius on everything regardless of hierarchy.
- DON'T put the same soft grey shadow (`rgba(0,0,0,.1)`) under every card.
- DON'T add a hover lift/shadow transition to every card.
- DON'T use the icon-in-a-colored-circle + title + two-line description pattern for every feature.

### The broadsheet look

- DON'T default to hairline rules, zero border-radius, and dense newspaper columns unless the subject is actually editorial.

### Page skeleton

- DON'T use the default skeleton: hero, logo strip, 3 features, testimonials, pricing, FAQ, CTA banner, footer. Let the content decide the structure.
- DON'T use a hero that's just: big headline, subheadline, two buttons (one filled, one ghost), and a gradient.
- DON'T use the "big number + tiny label + supporting stats + gradient accent" hero unless it's truly the best way to open.
- DON'T use a centered-everything layout with the same max-width on every section.
- DON'T alternate left/right image-text rows for the whole page.
- DON'T use a "trusted by" logo strip with grey placeholder logos.
- DON'T add dividers, borders, and outlines that don't encode information. Structure is information, not decoration.

### Spacing

- DON'T use inconsistent padding between sections. Pick a spacing scale (4/8px base) and stay in it.
- DON'T cram content edge-to-edge or float tiny content in endless whitespace.
- DON'T mix several unrelated alignment systems on one page.

---

## 4. Motion

- DON'T fade-and-slide-up every section on scroll.
- DON'T put hover transitions on every card, link, and image.
- DON'T add parallax, floating blobs, or looping background animations for atmosphere.
- DON'T animate things that block the user from reading or acting.
- DON'T ignore `prefers-reduced-motion`.
- DO spend motion in one place: a single orchestrated page-load moment, or motion that answers a user's action (expand, confirm, open).

---

## 5. Imagery and Decoration

- DON'T use generic stock photos of people high-fiving at laptops.
- DON'T use abstract 3D blobs, glassmorphism orbs, or random geometric shapes as filler.
- DON'T use emoji as icons in a professional UI.
- DON'T mix icon styles (outline, filled, duotone) on the same page.
- DON'T use gradient text on headlines as the main "design."
- DON'T add noise/grain overlays, glows, and glass blur just because they're trendy.
- DON'T use decorative SVG squiggles, sparkles, and dots as the visual identity.

---

## 6. Copy and Microcopy

- DON'T write headlines like "Supercharge your workflow," "Unlock the power of...," "Reimagine...," "The future of X," or "Built for the modern team."
- DON'T use filler words: seamless, effortless, cutting-edge, next-generation, revolutionary, robust, leverage.
- DON'T write copy that would fit any product if you swapped the name.
- DON'T be clever at the expense of clear. Specific beats vague, always.
- DON'T use "Submit" or "Click here" as CTAs. Say exactly what happens: "Save changes," "Send invoice."
- DON'T rename actions mid-flow (button says "Publish," toast says "Your post is live!"). Keep vocabulary consistent.
- DON'T use jargon from how the system is built ("webhook config") when users think "notifications."
- DON'T write apologetic, vague errors ("Oops! Something went wrong"). Say what happened and how to fix it.
- DON'T leave empty states as sad illustrations. Give a clear next action.
- DON'T use Title Case On Every Heading. Prefer sentence case.
- DON'T use placeholder fake testimonials, fake stats ("10x faster," "99.9%") or "Lorem ipsum" in shipped work.

---

## 7. Components and UI Patterns

- DON'T use a pill-shaped button with a gradient and glow shadow as the primary CTA.
- DON'T have three equally weighted buttons competing in one area. One primary action per view.
- DON'T make placeholder text act as the only label for form fields.
- DON'T use a floating chat bubble, cookie banner, newsletter modal, and promo bar all at once.
- DON'T hide navigation behind a hamburger on desktop.
- DON'T put nav links in a tiny low-contrast style that disappears.
- DON'T use a sticky blurred glass navbar as a default.
- DON'T style disabled and inactive states so they're indistinguishable from active ones.

---

## 8. Responsiveness and Accessibility (Quality Floor)

- DON'T design only for desktop and let mobile "just stack."
- DON'T use tap targets smaller than about 44x44px.
- DON'T remove focus outlines without replacing them with something visible.
- DON'T use fixed pixel widths that break on small screens.
- DON'T use text embedded in images.
- DON'T skip alt text, semantic HTML, and heading order.
- DON'T use `100vh` blindly on mobile where browser chrome changes the viewport.
- DON'T let wide tables, code blocks, or images cause horizontal page scroll.

---

## 9. Process Mistakes That Produce Slop

- DON'T start building before deciding what the product is, who it's for, and what the page's main job is.
- DON'T skip a token system. Before coding, define: 4-6 named colors, typefaces and their roles, a layout concept, and 2-3 guiding principles.
- DON'T accept your first design plan. Ask: "Would I arrive at this for any similar prompt?" If yes, revise.
- DON'T spread boldness evenly. Pick ONE memorable element and keep everything else quiet and disciplined.
- DON'T keep every decorative element. Before shipping, remove one accessory (Chanel's rule), then another.
- DON'T write CSS where selectors cancel each other (e.g. `.section` padding overridden by `.cta`). Watch specificity.
- DON'T skip looking at the result. Screenshot it at desktop and mobile widths and critique it.

---

## Quick Self-Check Before Shipping

- [ ] Could this design belong to any other product with the name swapped? (If yes, it's slop.)
- [ ] Are the fonts, colors, and layout chosen for this subject, or are they my defaults?
- [ ] Is there one memorable element, with everything else restrained?
- [ ] Does every border, label, number, and divider carry real information?
- [ ] Is every animation either answering a user action or used once, deliberately?
- [ ] Is body text 16px+, under about 80 characters wide, with 4.5:1 contrast?
- [ ] Does every button say exactly what it does?
- [ ] Does it work on a phone, with a keyboard, and with reduced motion on?
- [ ] Did I remove at least one thing?
