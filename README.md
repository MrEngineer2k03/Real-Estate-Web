# Brick House — Modern Real Estate Web Application

## Project Overview

**Brick House** is a responsive, front-end real estate showcase and property discovery web application built with semantic HTML5, layered modern CSS, and vanilla JavaScript. Designed for a boutique residential and commercial brokerage covering New York and Chicago neighborhoods, the application lets prospective buyers, renters, and sellers browse listings, compare homes side-by-side, estimate monthly mortgage payments, inspect zoomable floor plans, explore neighborhoods on an interactive SVG map, and submit viewing or valuation requests—all without requiring a build step or JavaScript framework.

## Problem Statement

Many static real estate landing pages present property listings as passive cards with placeholder links, forcing visitors to switch between external tools just to filter homes, compare square footage and prices, estimate mortgage payments, or review floor plans. At the same time, heavy frameworks and unoptimized scroll effects often introduce layout jank and accessibility barriers.

Brick House addresses this by combining common home-search workflows into a single lightweight, accessible, client-side interface powered by native browser APIs.

## Objectives

- Build an interactive real estate browsing experience using pure HTML, CSS, and vanilla JavaScript with zero bundler overhead.
- Provide practical decision-making tools directly on the page: search filtering, sorting, saved favorites, side-by-side property comparison, and a live mortgage calculator.
- Apply modern web standards—native `<dialog>`, Popover API, CSS Cascade Layers, `light-dark()` theming, and exclusive `<details>` accordions—with graceful fallbacks and keyboard accessibility.
- Maintain smooth scrolling performance through compositor-only one-shot reveals, lazy image loading, and reduced-motion support.

## Key Features

### Property Discovery & Management
- **Multi-Criteria Search Form**: Filter featured listings by area (`Brooklyn Heights`, `Westbury`, `Belmont Gardens`, `Rego Park`), status (`For Sale` / `For Rent`), and property type (`Apartment`, `Villa`, `House`, `Penthouse`) with live status feedback and one-click reset.
- **Quick Filter Chips & Sorting**: Toggle between `All Homes`, `For Sale`, `For Rent`, and `Saved`, and sort listings by `Featured Order`, `Price: Low to High`, `Price: High to Low`, or `Largest Sq Ft` inside a responsive Swiper carousel.
- **Saved Homes (`localStorage`)**: Bookmark properties with persistent client-side storage (`brickhouse-saved-properties`) and live badge counts across cards, filter chips, and detail modals.
- **Side-by-Side Comparison**: Select up to 3 listings via a floating comparison tray to inspect status, price, location, computed price per square foot, bedrooms/bathrooms, highlights, and assigned advisor in a sticky-column table modal.
- **Property Quick-View & Deep-Linking**: Click any listing card to open a native `<dialog>` detail view with highlights, agent contact details, direct hand-offs to the Mortgage Calculator or Booking form, and a **Share** button (Web Share API with clipboard fallback) that generates deep links (`?property=prop-X` or `#property=prop-X`) that auto-open the shared residence on load.

### Interactive Exploration Tools
- **Live Mortgage Calculator**: Real-time sliders for home price (`$250k–$5M`), down payment (`5%–50%`), interest rate (`2.5%–10%`), and `15`/`20`/`30`-year loan term pills with monthly P&I, estimated tax/insurance breakdown, total interest paid, and a Principal vs. Interest visual bar.
- **Interactive Neighborhood Guide**: Stylized architectural SVG map with 4 clickable neighborhood pins displaying live listing counts, Walk Score, transit commute times, average pricing, local highlights, and a **View Homes Here** button that filters and scrolls directly to matching listings.
- **Floor Plan Tabs, Zoom Lightbox & Print Spec Sheet**: Switch across 5 residence layouts (`The Studio`, `Deluxe Suite`, `Penthouse`, `Garden Residence`, `Double Height`) using keyboard-accessible tabs (`hidden="until-found"`), open a zoomable lightbox (`100%–250%`), or print a dedicated single-residence spec sheet via `@media print`.
- **Interactive Spotlight Gallery & Video Tours**: Swap interior spotlight photos interactively and launch full-screen native `<dialog>` video tours (`housevideo.mp4`, loaded on demand via `preload="none"`).
- **Building Amenities, Market Journal & FAQ**: Click any of the 8 building amenity cards or 3 Market Journal articles to read details in native `<dialog>` modals, and browse 6 Q&As in an exclusive `<details>` accordion.

### UI, Theming & Accessibility
- **Light & Dark Theme**: System-aware light and dark mode using `color-scheme`, `light-dark()`, and a persistent header toggle synced across tabs.
- **Adaptive Single-Tree Navigation & Scrollspy**: Sticky header that automatically switches between inline desktop links and a popover mobile menu based on measured width (`ResizeObserver`), paired with active-section scrollspy highlighting.
- **Client-Side Forms & Toast Feedback**: Validated booking/listing/valuation enquiry modal, newsletter signup confirmation, and an accessible `popover="manual"` notification toast with `ariaNotify()` and live-region fallback.
- **Accessibility & Print Support**: Skip-to-content link, `forced-colors` support, `prefers-reduced-motion` support, focus management across 7 native `<dialog>` modals, and a clean print stylesheet.

## Technologies Used

- **Core**: HTML5, CSS3 (Cascade Layers `@layer`, CSS Custom Properties, `light-dark()`, Anchor Positioning, Container Scroll-State Queries, `::details-content`, `@media print`), Vanilla JavaScript (ES6+)
- **Browser APIs**: Native `<dialog>`, Popover API, `IntersectionObserver`, `ResizeObserver`, `localStorage`, `Intl.NumberFormat`, Web Share API, Clipboard API, `ariaNotify()`
- **External Libraries & Assets (via CDN)**:
  - [Swiper 10](https://swiperjs.com/) — responsive property carousel
  - [Font Awesome 6.5.1](https://fontawesome.com/) — UI icons
  - [Google Fonts](https://fonts.google.com/) — `Fraunces` (display) & `Plus Jakarta Sans` (body)
  - [`@oddbird/popover-polyfill`](https://github.com/oddbird/popover-polyfill) — loaded conditionally only in browsers lacking native Popover API support

## Project Structure

```text
Real-Estate-Web/
├── index.html          # Single-page markup, semantic sections, and 7 native <dialog> modals
├── main.js             # Client-side interactivity, state persistence, filtering, modals, and fallbacks
├── style.css           # Design tokens, theme system, preloader, header, hero, enquiry modal, toast, print CSS
├── style2.css          # Spotlight showcase gallery and services section styles
├── style3.css          # Featured listings, sort toolbar, compare modal, calculator, neighborhood map, floor plans
├── style4.css          # Amenities grid & modal, testimonials, FAQ accordion, news reader modal, footer
├── housevideo.mp4      # Residence video tour media file
└── images/             # 27 visual assets (property photos, avatars, floor plan, logo, editorial images)
```

## Installation and Setup Instructions

No package manager, build tools, or environment variables are required.

1. **Clone the repository:**
   ```bash
   git clone https://github.com/MrEngineer2k03/Real-Estate-Web.git
   cd Real-Estate-Web
   ```

2. *(Optional)* Ensure you have an internet connection when opening the site so CDN resources (Swiper, Font Awesome, and Google Fonts) load properly.

## How to Run the Project

### Option 1: Open Directly in a Browser
Double-click `index.html` or open it directly in any modern browser (Chrome, Edge, Firefox, or Safari). Deep-link sharing uses `#property=<id>` when running over `file://`.

### Option 2: Run with a Local Development Server *(Recommended)*
Running a local HTTP server enables full `?property=<id>` URL query deep-linking and consistent browser API behavior:

- **Using VS Code Live Server**: Right-click `index.html` and select **Open with Live Server**.
- **Using Python**:
  ```bash
  python -m http.server 5500
  ```
  Then visit `http://localhost:5500`.
- **Using Node.js**:
  ```bash
  npx serve .
  ```

## Screenshots

> *Add screenshots of your running application to a `screenshots/` folder and update the paths below.*

| Desktop Hero (Light / Dark Mode) | Featured Listings & Property Quick-View |
| --- | --- |
| ![Hero Section Placeholder](screenshots/hero-preview.png) | ![Featured Listings Placeholder](screenshots/listings-modal.png) |

| Mortgage Calculator & Neighborhood Map | Floor Plan Lightbox & Comparison Table |
| --- | --- |
| ![Calculator and Map Placeholder](screenshots/calculator-map.png) | ![Floor Plan and Compare Placeholder](screenshots/floorplan-compare.png) |

## Future Improvements

- **Backend & Database Integration**: Connect property listings, viewing requests, listing submissions, and newsletter signups to a REST API and database instead of static client-side data.
- **Unique Floor Plan & Agent Media**: Replace shared placeholder assets (`images/floorplan.png` across all 5 floor plans and `images/agent.jpg` across advisors) with distinct floor plans and agent portraits.
- **Interactive Geospatial Map**: Upgrade the stylized SVG Neighborhood Guide to a live map provider (e.g., Leaflet or Mapbox) with real coordinates and nearby amenities.
- **Media Optimization**: Compress or stream `housevideo.mp4` (~39 MB) and convert remaining PNG/JPEG images to responsive `AVIF`/`WebP` `srcset` sets.
- **Dedicated Legal & Social Pages**: Wire footer links (`Terms & Conditions`, `Fair Housing`, `Privacy Policy`) and social media links currently using `#` placeholders.
- **Automated Testing**: Add end-to-end UI tests (e.g., Playwright) and accessibility audits (e.g., axe-core) to verify interactive flows across viewports.

## Project Status

**Active / Front-End Complete** — All interactive client-side features, responsive layouts, light/dark themes, modals, and print styles are implemented and functional in the browser. Backend persistence, user authentication, and live map APIs are not implemented (enquiry and newsletter forms currently validate and display client-side confirmation states only).

## Author / Developer

**Carl Patrick Mondigo** ([@MrEngineer2k03](https://github.com/MrEngineer2k03))
