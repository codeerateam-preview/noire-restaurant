# NOIRÉ — Code Quality & Engineering Audit

Date: 5 December 2026
Scope: every file in the project — `index.html`, `assets/css/styles.css`, `assets/css/fonts.css`, `assets/js/main.js`, `assets/js/boot.js`, the SVG brand files, the image set, and the documentation.

The review was done by reading the files and then verifying the result in a real browser. Nothing below is claimed without having been run.

---

## 1. Architecture

```
noire/
├── index.html            One page, ten semantic <section> blocks
├── assets/
│   ├── css/
│   │   ├── fonts.css     Three @font-face rules (local files only)
│   │   └── styles.css    22 numbered sections, tokens first
│   ├── js/
│   │   ├── boot.js       ~200 bytes: adds the `js` class before first paint
│   │   └── main.js       One IIFE, nine independent modules
│   ├── fonts/            Cormorant Garamond + Jost, woff2, latin subset
│   ├── img/              17 WebP photographs
│   └── brand/            monogram.svg, favicon.svg
├── tests/                Automated QA suite (qa.mjs, audit.mjs)
├── README.md
├── TEST-REPORT.md
└── CODE-AUDIT.md         This file
```

**Why this shape.** The site is one page with one stylesheet and one script: splitting it into components or adding a build step would add tooling without removing work. The boundaries that matter are inside the files:

- `styles.css` is divided into numbered sections (tokens → reset → layout → components → motion → responsive), so a section can be read in isolation.
- `main.js` is one IIFE with one function per behaviour. Each function starts by looking for the markup it owns and returns early if that markup is absent, so removing a section from the HTML never breaks the script.
- Nothing is global. There are no exported objects, no `window.*` assignments and no dependencies.

**Verified:** `node --check` passes on both scripts; no duplicate top-level CSS selectors remain; every `id`, `aria-controls` and `aria-labelledby` referenced in the HTML exists; no duplicate ids; no image without an `alt` attribute; HTML tag nesting parses without mismatches.

---

## 2. What was changed in this round

| # | File | Change | Why |
| --- | --- | --- | --- |
| 1 | `assets/js/boot.js` (new) | The one-line "this browser runs JavaScript" class moved out of an inline `<script>` into a file | An inline script forces `script-src 'unsafe-inline'`, which disables most of the value of a CSP |
| 2 | `index.html` | Added a Content-Security-Policy meta tag | Blocks injected or third-party script, style and frame loading. `object-src 'none'`, `base-uri 'self'`, `form-action 'none'` |
| 3 | `index.html` | Added `<meta name="color-scheme" content="dark">` | Stops the browser painting white form controls and scrollbars on a dark page |
| 4 | `index.html` | Removed `role="img"` and `aria-label` from the decorative map SVG | The wrapper is `aria-hidden`; the inner label contradicted it and produced an empty labelled region in some screen readers |
| 5 | `assets/js/main.js` | Rewritten for structure, same behaviour: `CONFIG` constants, shared helpers (`$`, `$$`, `on`, `escapeHtml`, `prefersReducedMotion`), one module per behaviour | Removed repeated values, removed a nested helper defined after its use, made every DOM lookup null-safe |
| 6 | `assets/js/main.js` | Scroll locking moved into one counter-based helper used by both the drawer and the lightbox | **Bug fixed:** closing the drawer while the lightbox was open used to clear `body.style.overflow` and let the page scroll behind an open modal |
| 7 | `assets/js/main.js` | Added a focus trap to the lightbox (`Tab` / `Shift+Tab`) | The modal declared `aria-modal="true"`, so keyboard focus had to stay inside it |
| 8 | `assets/js/main.js` | Form validation split into a `validators` map, summary building extracted into `buildSummary()`, date helpers extracted | Each function now does one thing; the rules can be read and changed in one place |
| 9 | `assets/js/main.js` | Phone validation checks the character set before the digit count | An input of `abc` now says "use digits, spaces, + and dashes only" instead of "enter a valid phone number" |
| 10 | `assets/css/styles.css` | Two appended override blocks merged into the sections that own those rules; one conflicting duplicate `.footer__col a` rule removed | The file had two rules for the same selector with different padding — exactly the kind of drift that makes a stylesheet unmaintainable |
| 11 | `assets/css/styles.css` | Responsive additions folded into the existing `900px` and `640px` breakpoints; one new `480px` breakpoint | Breakpoints are now declared once each, not scattered at the end of the file |
| 12 | `assets/css/styles.css` | Quote slider dots: a 7 × 7 px target became a 40 × 40 px target with a 7 px visual dot | Touch target under the 40 px minimum |
| 13 | `assets/css/styles.css` | Micro-labels raised (9 → 10 px, 9.5 → 10.5 px, 10.5 → 11 px, nav to 12 px); footer links given a 9 px vertical padding | Small text and small tap areas on phones |
| 14 | `assets/img/*` | All 17 photographs re-encoded from the originals: 2.46 MB → 1.76 MB | Smaller payload at the same visual size (checked by eye at 1:1) |
| 15 | `tests/` (new) | The QA and audit suites ship with the project, plus `package.json` and a README | The tests can be re-run by anyone, not just reported as "passed" |
| 16 | `README.md` | Added architecture, conventions, security and testing sections | A developer opening the project for the first time should not need to read the source to find things |
| 17 | `TEST-REPORT.md` | Regenerated from the final run | Numbers must describe the shipped build, not an earlier one |

---

## 3. Clean-code review, by area

**HTML.** Semantic landmarks, one `h1`, ordered headings, no inline styles, no inline event handlers, no presentational markup. Interactive elements are real `<button>`/`<a>` elements. The gallery is a list of buttons, the tabs follow the ARIA tabs pattern, the lightbox is a labelled `role="dialog"` with `aria-modal`. Form inputs have real `<label for>` elements and `aria-describedby` pointing at their error text.

**CSS.** Design tokens cover colour, type, spacing, easing and the page width; components use them instead of literal values. `!important` appears only inside the `prefers-reduced-motion` block, where overriding every animation is the point. No unused classes were found in the stylesheet (a script cross-checked every selector against the HTML and the JS class lists). Every media query is mobile-first or an explicit max-width breakpoint, declared once.

**JavaScript.** ES5 syntax on purpose: the file runs unbundled in every browser the site supports, and a build step would be the only reason to change that. No globals, no `eval`, no `innerHTML` with unescaped input (the one place user text is written to the DOM, `buildSummary()`, escapes through `escapeHtml()`), no repeated event listeners, no timers left running (the quote interval pauses when the tab is hidden and never starts under reduced motion). Every module is wrapped in `try/catch` at boot, and a `window.error` handler reveals any content that would otherwise stay at `opacity: 0`.

**Reliability.** If `boot.js` is missing, the reveal animation styles never apply and all content is simply visible — the failure mode is a less animated page, not a blank one. If `main.js` throws, the safety net reveals everything.

---

## 4. Security

- **No third-party code.** No CDN, no analytics, no fonts fetched at runtime, no iframes. The page makes zero external requests (asserted by the test suite).
- **Content-Security-Policy.** `default-src 'self'` with `img-src 'self' data:` (the one `data:` URI is the select chevron), `style-src 'self'`, `script-src 'self'`, `font-src 'self'`, `object-src 'none'`, `base-uri 'self'`, `form-action 'none'`.
- **No secrets.** No API keys, tokens, endpoints or credentials anywhere in the project. The map is a hand-drawn SVG, so it needs no map API key.
- **XSS.** User input is only ever written to the DOM through `escapeHtml()`. No input reaches a URL, an attribute or a script context.
- **Links.** `tel:` and `mailto:` links are static and validated by hand. The three social links are intentional placeholders (`href="#"`), documented in the README and in the report — they are the only links that go nowhere.
- **Data.** The reservation form does not transmit, store or log anything. There is no backend and the confirmation panel says so.

---

## 5. Maintainability

- **Change the identity** — the tokens at the top of `styles.css`; the logo is `assets/brand/monogram.svg` plus live text.
- **Add a section** — copy a `<section>` block, give it an id, add the id to the nav if it should be linked. Scroll reveal, active-nav highlighting and anchors pick it up automatically.
- **Add or remove a behaviour** — `main.js` modules are independent; deleting a section's markup makes its module return immediately.
- **Replace a photograph** — keep the filename and aspect ratio; nothing else changes.
- **Change the reservation rules** — one `CONFIG` block at the top of `main.js` (booking window, closed weekday, phone limits, note length) and one `validators` map.

---

## 6. Verification after the changes

- `node --check` on both scripts: pass.
- HTML parse: no unclosed or mismatched tags, no duplicate ids, every `aria-controls` / `aria-labelledby` target exists, every image has `alt`.
- CSS: no duplicate top-level selectors, no unused classes.
- Functional suite (`tests/qa.mjs`): **36 / 36 checks pass**, no console errors, no uncaught exceptions, no failed requests — including under the new CSP.
- Responsive audit (`tests/audit.mjs`), 11 widths from 320 to 1920: no horizontal scrolling, no overlapping text, no clipped text, navigation mode correct at every width, gallery grid filled, no broken images.
- Every section and interaction was re-checked visually after the refactor (hero, about, signature, menu, why, gallery, quotes, reservation, contact, footer) at 320, 390, 768, 1440 and 1920.

---

## 7. Known limitations (not fixed, by design or by scope)

1. **No reservation backend.** The form validates and summarises, then states that nothing was sent. Connecting a real system is a small change (documented in the README) but needs a server and the restaurant's own inbox.
2. **Placeholder contact details.** Address, phone, email and social profiles are invented; the footer says so in one line. They must be replaced before a real launch.
3. **Illustrative guest quotes.** Labelled as such under the slider; they are not real reviews.
4. **One language.** The site is English only. An Arabic version would need an RTL pass (the CSS uses logical properties in places but not everywhere) — not requested, so not attempted.
5. **The hero image is scaled 1.06** for the slow drift animation, so a strict overflow checker reports one element past the right edge. It is inside `.hero { overflow: hidden }` and cannot scroll the page; every automated check for actual horizontal scrolling is clean.
6. **No live map.** Deliberate: a real map embed would add a third-party request and an API key. The SVG is a stylised locator.
7. **Browser coverage.** Verified in Chromium. The CSS and JS use nothing Safari or Firefox lacks, but those engines were not run in this environment.
