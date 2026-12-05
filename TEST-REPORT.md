# NOIRÉ — Test Report

Date: 5 December 2026
Build tested: the delivered folder as shipped (final build, after the code-quality refactor).

## 1. How it was tested

- Served over HTTP from the project folder (`python3 -m http.server`), the same way a static host serves it.
- Headless Chrome driven by Puppeteer, two suites:
  - **Functional** (`tests/qa.mjs`): desktop 1440 × 900 and mobile 390 × 844 at device scale 2 with touch enabled.
  - **Responsive audit** (`tests/audit.mjs`): eleven widths, 320 → 1920.
- Every result below comes from running the delivered files. Nothing is reported as passing that was not executed.

## 2. Functional suite — 36 of 36 passed

| Check | Result |
| --- | --- |
| page loads | PASS |
| no console errors or warnings | PASS |
| no uncaught page errors | PASS |
| no failed requests | PASS |
| no horizontal overflow (desktop) | PASS |
| all images load | PASS |
| every image has an alt attribute | PASS |
| all in-page anchors resolve | PASS |
| no forbidden words in visible text | PASS |
| no external resources (works offline) | PASS |
| header switches to solid on scroll | PASS |
| scroll progress bar advances | PASS |
| scroll reveals triggered for visible content | PASS |
| menu tabs switch panels | PASS |
| tabs work with arrow keys | PASS |
| gallery opens lightbox | PASS |
| lightbox locks page scroll | PASS |
| lightbox next image works | PASS |
| lightbox closes on Escape and restores scroll | PASS |
| quote slider advances | PASS |
| quote dots jump to a quote | PASS |
| empty form is blocked with field errors | PASS |
| invalid phone is rejected | PASS |
| Monday is rejected as closed | PASS |
| date input is bounded to 30 days | PASS |
| valid form shows the request summary | PASS |
| summary states the reservation is not sent | PASS |
| summary has no false confirmation wording | PASS |
| edit request returns to the filled form | PASS |
| page weight under 3 MB | PASS |
| accessibility spot checks pass | PASS |
| no horizontal overflow (mobile 390px) | PASS |
| mobile shows burger and hides desktop nav | PASS |
| burger opens the drawer | PASS |
| drawer link closes the drawer and scrolls | PASS |
| mobile form validation fires | PASS |

## 3. Responsive audit

| Width | Horizontal scroll | Elements past the right edge | Overlapping text | Clipped text | Touch targets under 40 px | Navigation |
| --- | --- | --- | --- | --- | --- | --- |
| 320 px | no | 1* | 0 | 0 | 5 | burger menu |
| 360 px | no | 1* | 0 | 0 | 5 | burger menu |
| 375 px | no | 1* | 0 | 0 | 5 | burger menu |
| 390 px | no | 6* | 0 | 0 | 5 | burger menu |
| 414 px | no | 6* | 0 | 0 | 5 | burger menu |
| 430 px | no | 6* | 0 | 0 | 5 | burger menu |
| 768 px | no | 6* | 0 | 0 | — | burger menu |
| 1024 px | no | 1* | 0 | 0 | — | desktop nav |
| 1280 px | no | 1* | 0 | 0 | — | desktop nav |
| 1440 px | no | 1* | 0 | 0 | — | desktop nav |
| 1920 px | no | 1* | 0 | 0 | — | desktop nav |

\* The only element past the right edge is the hero photograph, scaled 1.06 for its slow drift animation inside `.hero { overflow: hidden }`. It cannot scroll the page; the "horizontal scroll" column is the authoritative check and it is clean at every width. At 390–768 px the count also includes three decorative SVG paths inside the map panel, which is `overflow: hidden` for the same reason.

Remaining touch targets under 40 px on phones: inline text links inside paragraphs (contact numbers, the note under the form). They are full sentences of link text, not icon buttons.

## 4. Performance (desktop, local server, all assets loaded)

| Metric | Value |
| --- | --- |
| DOM content loaded | 179 ms |
| Load event | 219 ms |
| Requests | 27 |
| Total transfer | 1913 KB |
| Images (17 WebP) | 1758 KB |
| Fonts (3 woff2) | 102 KB |
| CSS | 31 KB |
| JavaScript | 21 KB |

First screen needs the hero image, two stylesheets, two scripts and two fonts: roughly 240 KB. The other sixteen photographs are lazy-loaded. Zero third-party requests.

## 5. Content and consistency review

- Every dish name, description and price matches the photograph next to it.
- No placeholder lorem text, no empty headings, no broken sentences.
- The words excluded by the brief (Demo, Sample, Portfolio, Template, Practice) do not appear in visible text — asserted by the suite.
- Guest quotes are labelled illustrative; the reservation panel states that nothing is transmitted; the footer states that the brand and its contact details are placeholders.
- `tel:` and `mailto:` links are correct and clickable. The three social links are documented placeholders (`href="#"`).

## 6. Not tested

- Real devices and Safari/Firefox (testing used Chromium; the mobile pass is Chrome's device emulation).
- Screen-reader output (VoiceOver / NVDA / TalkBack). The markup follows ARIA patterns but has not been read aloud by a screen reader.
- Slow networks and older browsers.
- A real booking backend, because none exists.
- A public host: the site was verified on a local server, not on the preview URL (see the deployment note in the handover).

## 7. Fixed during this round

| Issue | Fix |
| --- | --- |
| Quote-slider dots were 7 × 7 px tap targets | 40 × 40 px target around a 7 px dot |
| Footer links and menu tabs under 40 px high on phones | Padding raised; social icons 44 × 44 px on small screens |
| Micro-labels at 9–9.5 px | Raised to 10–11 px; desktop nav to 12 px |
| About-section notes squeezed into two narrow columns at 320 px | Stacked below 480 px |
| Page weight 2.46 MB | 1.76 MB after re-encoding every photograph from the originals |
| No Content-Security-Policy | Strict CSP added, verified in-browser with no violations |
| Drawer/lightbox scroll-lock could conflict | Single counter-based lock |
