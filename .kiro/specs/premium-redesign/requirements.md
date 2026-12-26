# Requirements Document

## Introduction

This spec is Phase 2 of the Hilton-Rides master programme. Phase 1 (`platform-foundation`) delivered access control, the timed booking engine, availability, pricing and payments. This phase redesigns the customer-facing and staff-facing user interface into a premium automotive brand experience, fixes the hero carousel image failure and the hydration mismatch at their root causes, and replaces the fleet presentation with data-driven vehicle cards, filters, sorting and detail pages. It covers sections 2–9, 19 and 20 of the master brief.

An audit of the current codebase (Next.js 15 App Router, React 19, Tailwind CSS 4, next-themes, Swiper, framer-motion, lucide-react, Supabase migrations `001`–`019`) found these defects, which this spec closes:

- `supabase/seed.sql` points every `vehicle_images.image_url` at `/images/vehicles/*.jpg`, but `public/images/vehicles/` contains no image files, so carousel and card images fail to load. When no featured vehicle loads, `app/page.tsx` falls back to hardcoded BMW, Mercedes-Benz and Range Rover slides that use generic Unsplash photos.
- `app/page.tsx` is a single `"use client"` file that fetches featured vehicles in `useEffect` through a server action, so the hero renders a spinner on the server and the homepage loses Server Component rendering.
- Many sections use inverted theme classes (for example `bg-luxury-black dark:bg-luxury-cream` and `text-luxury-cream dark:text-luxury-black`), so dark mode shows light surfaces and light mode shows dark surfaces. Navbar links are hardcoded `text-white`, which is invisible on light backgrounds.
- Navbar dropdowns use the translucent `glass-dark` surface, which makes menu text hard to read.
- The theme provider forces dark mode (`enableSystem={false}`) and ignores the operating-system preference.
- Client components rendered on the server format numbers with `toLocaleString()` without a fixed locale and compute dates from the runtime clock, which produces different server and client markup.
- The quick-booking vehicle-type select uses emoji as icons, and the "Explore Our Fleet" section shows three static category tiles rather than vehicles.
- `/images/og-image.jpg` and `/images/grid-pattern.svg` are referenced but do not exist.

Out of scope for this phase (covered by later specs): CMS, advanced media manager, local SEO landing pages, corporate portal, driver and document management, rental agreements, vehicle inspections, notification providers (Resend, Termii, WhatsApp) and new admin dashboard modules. This phase restyles the existing admin pages but does not add admin modules.

Assumptions:

- The Phase 1 roles, permissions, Vehicle_Category list, Vehicle_Status values, Service_Type values, Availability_Engine and Pricing_Engine remain the source of truth and are reused, not replaced.
- Sample catalogue photographs come from Wikimedia Commons under licences that permit commercial reuse (public domain, CC0, CC BY, CC BY-SA). Staff replace them with their own fleet photographs through the existing admin uploader.
- The Business_Locale is `en-NG` with the `Africa/Lagos` time zone, matching Phase 1.
- Existing vehicle, image and booking records are preserved. New catalogue records are added alongside them.

## Glossary

- **Platform**: The Hilton-Rides Next.js web application and its Supabase backend as a whole.
- **Design_System**: The central set of Theme_Tokens, typography scales, spacing, radii, shadows, motion settings and reusable UI components that every page uses.
- **Theme_Token**: A named CSS custom property (for example `--surface`, `--text-primary`, `--accent-gold`) whose value changes between the light and dark themes.
- **Brand_Palette**: The colour families Luxury Gold, Deep Black, Sky Blue, Rich Brown, Ivory and Charcoal from which every Theme_Token value is drawn.
- **Theme_System**: The module that resolves, applies and persists the active theme on the `<html>` element.
- **Theme_Preference**: The user's stored theme choice, one of `light`, `dark` or `system`.
- **Resolved_Theme**: The theme actually applied, `light` or `dark`, after resolving a `system` Theme_Preference against the operating-system setting.
- **Theme_Toggle**: The control that changes the Theme_Preference.
- **Navbar**: The sticky top navigation bar shown on every customer-facing page.
- **Dropdown_Panel**: A menu panel opened from a Navbar item.
- **Mobile_Menu**: The navigation drawer shown at viewport widths below 1024 px.
- **Account_Menu**: The Navbar dropdown for the signed-in user's account links and sign-out action.
- **Staff_User**: Any authenticated user holding at least one Phase 1 Role other than Customer.
- **Hero_Carousel**: The homepage slideshow of featured vehicles.
- **Featured_Vehicle**: A vehicle with `is_featured` set to true and a status other than Inactive.
- **Fleet_Section**: The "Explore Our Fleet" section on the homepage.
- **Fleet_Page**: The vehicle listing page at `/vehicles`.
- **Vehicle_Card**: The reusable component that presents one vehicle in the Fleet_Section, the Fleet_Page and related-vehicle lists.
- **Fleet_Filter**: One of the listing filter groups All Vehicles, Luxury Sedans, Executive Sedans, SUVs, Luxury SUVs, Buses and Vans, Electric Vehicles, Chauffeur Vehicles.
- **Fleet_Sort**: One of the listing orders Recommended, Most Popular, Price Low to High, Price High to Low, Newest Additions.
- **Popularity_Count**: The number of a vehicle's bookings whose status is Confirmed, Assigned, Active, In_Progress or Completed and whose creation timestamp falls within the 180 days before the listing request.
- **Vehicle_Details_Page**: The canonical vehicle page at `/fleet/{slug}`.
- **Vehicle_Gallery**: The image viewer on the Vehicle_Details_Page, consisting of a main image viewer and clickable thumbnails.
- **Vehicle_Image**: A row in the `vehicle_images` table linked to one vehicle.
- **Image_View**: The labelled viewpoint of a Vehicle_Image, one of Front_Exterior, Rear_Exterior, Side_Profile, Interior_Dashboard, Passenger_Cabin, Other.
- **Gallery_Set**: A vehicle's ordered Vehicle_Images, consisting of one main display image and up to four additional images.
- **Image_Resolver**: The server-side module that turns a stored Vehicle_Image reference (Supabase Storage path or absolute URL) into a renderable, validated image URL.
- **Brand_Placeholder**: The Platform's static, branded vehicle placeholder graphic shown when no valid image exists.
- **Image_Attribution**: The author name, licence name, licence URL and source URL stored for a Vehicle_Image that was not produced by Hilton-Rides.
- **Catalogue_Seed**: The migration-applied set of sample vehicle records for Mercedes-Benz, Toyota, Lexus, Tesla, BYD, Changan, Range Rover and Land Rover models.
- **Sample_Vehicle**: A vehicle record flagged as a representative catalogue listing that staff have not yet confirmed as physical fleet inventory.
- **Live_Vehicle**: A vehicle record that staff have confirmed as physical fleet inventory.
- **Verified_Specification**: A vehicle specification value taken from the manufacturer's published specification for the stated model and model year, with its source URL recorded.
- **Availability_Status**: The availability label shown for a vehicle, one of Available, Booked, In_Maintenance, Unavailable.
- **Availability_Engine**: The Phase 1 server-side module that determines whether a vehicle can be booked for a Rental_Window.
- **Rental_Window**: The Phase 1 interval from a booking's pickup timestamp to its return timestamp.
- **Vehicle_Category**: One of the Phase 1 categories Economy, Executive Sedan, Business Class, Luxury Sedan, Premium SUV, Executive SUV, Luxury SUV, Premium Van, Special Occasion, plus the Bus category added by this spec.
- **Vehicle_Status**: One of the Phase 1 values Available, Reserved, Rented, Maintenance, Inactive.
- **Booking_Engine**: The Phase 1 server-side module that creates, transitions and cancels bookings.
- **Blocking_Booking**: A Phase 1 Booking whose status is Pending, Awaiting_Payment, Confirmed, Assigned, Active or In_Progress.
- **Hold**: The Phase 1 reservation of a vehicle by a Pending or Awaiting_Payment Booking until its expiry timestamp.
- **Blocked_Period**: A Phase 1 staff-defined interval during which a vehicle cannot be booked, including maintenance periods.
- **Pricing_Engine**: The Phase 1 server-side module that computes itemised prices from pricing rules.
- **Service_Mode**: The driving arrangement for a booking, either Self_Drive or Chauffeur_Driven, matching the Phase 1 Service_Type values of the same names.
- **Self_Drive_Policy**: The system setting `self_drive_enabled` that turns self-drive rentals on or off for the whole business.
- **Favourites_Service**: The server-side module that stores and returns a signed-in user's saved vehicles.
- **Luxury_CTA**: The homepage call-to-action section titled "Ready to Experience Luxury?".
- **Business_Locale**: The fixed formatting locale `en-NG` and time zone `Africa/Lagos` used for every rendered number, currency amount and date.
- **Hydration_Mismatch**: A difference between the server-rendered HTML and the first client render that React reports during hydration.
- **Interactive_Island**: A Client Component that wraps only the interactive part of a page whose surrounding content is rendered by a Server Component.
- **Reduced_Motion_Preference**: The operating-system setting reported by the `prefers-reduced-motion: reduce` media query.
- **Admin_Shell**: The layout, sidebar, header and shared table, form and card styles of the existing `/admin` pages.
- **State_View**: The reusable loading, empty and error presentations used by every page and component that loads data.

## Requirements

### Requirement 1: Brand Design Tokens

**User Story:** As a brand owner, I want every colour on the website managed from one central palette, so that the whole platform has a consistent premium identity that can be adjusted in one place.

#### Acceptance Criteria

1. THE Design_System SHALL define every colour used by the Platform as a Theme_Token whose value is drawn from the Brand_Palette.
2. THE Design_System SHALL define a light-theme value and a dark-theme value for every Theme_Token.
3. THE Design_System SHALL use Luxury Gold for primary calls to action, brand accents and premium badges.
4. THE Design_System SHALL use Sky Blue for links, focus indicators and secondary interactive highlights.
5. THE Design_System SHALL use Rich Brown for warm supporting surfaces and section backgrounds.
6. THE Design_System SHALL use Ivory for the light-theme page surface and Charcoal or Deep Black for the dark-theme page surface.
7. THE Design_System SHALL provide every text Theme_Token with a contrast ratio of at least 4.5:1 against every surface Theme_Token on which it is used, and every large-text and icon Theme_Token with a contrast ratio of at least 3:1.
8. THE Platform SHALL contain no hardcoded colour values in component source files outside the Design_System token definitions.

### Requirement 2: Typography System

**User Story:** As a visitor, I want refined, readable typography, so that the website looks premium and is easy to read on any device.

#### Acceptance Criteria

1. THE Design_System SHALL use one display typeface for page titles and section headings and one sans-serif typeface for body text, controls and data.
2. THE Design_System SHALL load both typefaces through `next/font` with `display: swap` and Latin subsetting.
3. THE Design_System SHALL define a responsive type scale in which every heading level and the body text size are fixed steps of that scale.
4. THE Design_System SHALL set body text to a minimum rendered size of 16 px and a line height between 1.5 and 1.7.
5. THE Platform SHALL render exactly one `h1` element per page and SHALL not skip heading levels within a page.

### Requirement 3: Theme Resolution and Persistence

**User Story:** As a visitor, I want the site to remember my light or dark choice and otherwise follow my device setting, so that the site always appears the way I prefer without flashing.

#### Acceptance Criteria

1. WHEN a visitor has no stored Theme_Preference, THE Theme_System SHALL apply the Resolved_Theme that matches the operating-system colour-scheme setting.
2. WHEN a visitor selects a theme with the Theme_Toggle, THE Theme_System SHALL store the Theme_Preference in browser storage under the key `hilton-rides-theme`.
3. WHEN a page loads and a Theme_Preference is stored, THE Theme_System SHALL apply the stored Theme_Preference to the `<html>` element before the first paint.
4. WHEN the visitor navigates between pages or reloads a page, THE Theme_System SHALL keep the same Resolved_Theme.
5. WHILE the Theme_Preference is `system`, WHEN the operating-system colour-scheme setting changes, THE Theme_System SHALL switch the Resolved_Theme to match it.
6. WHEN the Resolved_Theme changes, THE Platform SHALL transition surface, text and border colours over a duration between 150 ms and 300 ms.
7. WHILE the Reduced_Motion_Preference is active, THE Platform SHALL change theme colours without a transition.
8. THE Theme_Toggle SHALL offer the choices Light, Dark and System, show a sun icon for light and a moon icon for dark, and expose its current state through an accessible name.
9. THE Theme_System SHALL produce identical server-rendered and first-client-rendered markup for every element other than the `<html>` element's theme class and colour-scheme style.

### Requirement 4: Theme Coverage

**User Story:** As a visitor, I want every part of every page to adapt to the chosen theme, so that no text or control becomes invisible.

#### Acceptance Criteria

1. WHILE the Resolved_Theme is dark, THE Platform SHALL render every page surface, card, Dropdown_Panel, form field, modal, toast, table and footer using the dark-theme Theme_Token values.
2. WHILE the Resolved_Theme is light, THE Platform SHALL render every page surface, card, Dropdown_Panel, form field, modal, toast, table and footer using the light-theme Theme_Token values.
3. THE Platform SHALL render every text element, heading, icon and border with a colour that meets the contrast ratios of Requirement 1.7 against its rendered background in both Resolved_Themes.
4. THE Platform SHALL contain no component styling in which the dark-theme variant applies a light surface colour or the light-theme variant applies a dark surface colour, except for sections specified by the Design_System as fixed dark or fixed light.
5. WHERE a section is specified as fixed dark or fixed light, THE Platform SHALL render that section's text, icons and controls with Theme_Tokens chosen for that fixed surface.

### Requirement 5: Navbar Layout and Scroll Behaviour

**User Story:** As a visitor, I want an elegant sticky navigation bar, so that I can reach any part of the site from anywhere on the page.

#### Acceptance Criteria

1. THE Navbar SHALL remain fixed at the top of the viewport on every customer-facing page.
2. THE Navbar SHALL contain the brand logo linking to `/`, the items Fleet, Services, About and Contact, the Theme_Toggle, the account entry point and a Book Now button linking to `/vehicles`.
3. WHILE the page scroll offset is 0 px on a page that starts with a full-bleed hero, THE Navbar SHALL render a transparent background with text and icons that meet Requirement 1.7 against the hero overlay.
4. WHEN the page scroll offset exceeds 24 px, THE Navbar SHALL transition to an opaque or at least 90 %-opaque surface Theme_Token background with a bottom border and shadow within 300 ms.
5. WHILE the page does not start with a full-bleed hero, THE Navbar SHALL render the opaque scrolled background at every scroll offset.
6. THE Navbar SHALL mark the item that matches the current route as active with a visible indicator and `aria-current="page"`.
7. THE Navbar SHALL link only to routes that exist in the Platform.

### Requirement 6: Navbar Dropdown Panels

**User Story:** As a visitor, I want clearly readable dropdown menus, so that I can find fleet categories and services without straining to read them.

#### Acceptance Criteria

1. THE Navbar SHALL open a Fleet Dropdown_Panel listing every Fleet_Filter with an icon and a link to the Fleet_Page pre-filtered by that Fleet_Filter.
2. THE Navbar SHALL open a Services Dropdown_Panel listing Chauffeur Services, Airport Transfers, Corporate Travel, Hourly Hire and Self-Drive Rental, each linking to its section of the Services page.
3. THE Dropdown_Panel SHALL render on an opaque surface Theme_Token background with a border and shadow, and its item text SHALL meet a contrast ratio of at least 4.5:1 against that background in both Resolved_Themes.
4. THE Dropdown_Panel SHALL render above every other page element and SHALL not be clipped by any ancestor element.
5. WHEN a Dropdown_Panel opens or closes, THE Navbar SHALL animate its opacity and vertical position over a duration between 120 ms and 200 ms.
6. WHILE the Reduced_Motion_Preference is active, THE Navbar SHALL open and close Dropdown_Panels without animation.
7. WHEN a pointer hovers over or keyboard focus moves to a Dropdown_Panel item, THE Navbar SHALL show a distinct hover and focus style on that item.
8. WHEN a Dropdown_Panel trigger has keyboard focus and the user presses Enter, Space or Arrow Down, THE Navbar SHALL open the Dropdown_Panel and move focus to its first item.
9. WHILE a Dropdown_Panel is open, WHEN the user presses Arrow Up or Arrow Down, THE Navbar SHALL move focus to the previous or next item.
10. WHILE a Dropdown_Panel is open, WHEN the user presses Escape or moves focus outside it, THE Navbar SHALL close the Dropdown_Panel and, on Escape, return focus to its trigger.
11. THE Navbar SHALL render every Navbar and Dropdown_Panel icon from the Phosphor icon library (`@phosphor-icons/react`).

### Requirement 7: Mobile Navigation

**User Story:** As a mobile visitor, I want a clear navigation drawer, so that I can reach every section on a small screen.

#### Acceptance Criteria

1. WHILE the viewport width is below 1024 px, THE Navbar SHALL replace the inline navigation items with a menu button that has an accessible name and a touch target of at least 44 × 44 px.
2. WHEN the user activates the menu button, THE Mobile_Menu SHALL open as a full-height drawer on an opaque surface containing every Navbar item, the Fleet and Services sub-items as expandable groups, the Theme_Toggle, the account links and the Book Now button.
3. WHILE the Mobile_Menu is open, THE Mobile_Menu SHALL keep keyboard focus within the drawer and SHALL prevent the page behind it from scrolling.
4. WHEN the user activates a link, presses Escape or activates the close button, THE Mobile_Menu SHALL close and return focus to the menu button.
5. WHEN the route changes, THE Mobile_Menu SHALL close.

### Requirement 8: Account Menu and Staff Notification Indicator

**User Story:** As a signed-in user, I want quick access to my account from the navigation bar, so that I can reach my dashboard and sign out easily.

#### Acceptance Criteria

1. WHILE no user is signed in, THE Navbar SHALL show Sign In and Register links.
2. WHILE a user is signed in, THE Navbar SHALL show an Account_Menu trigger with the user's initials and an Account_Menu containing My Dashboard, My Bookings, Favourites, Profile and Sign Out.
3. WHILE the signed-in user is a Staff_User, THE Account_Menu SHALL also contain an Admin Dashboard link.
4. WHILE the signed-in user is a Staff_User and the unread admin notification count is greater than 0, THE Navbar SHALL show a badge with that count on the Account_Menu trigger and SHALL include the count in the trigger's accessible name.
5. WHEN the user activates Sign Out, THE Platform SHALL end the session and navigate to `/`.
6. THE Platform SHALL determine the signed-in state for the Navbar on the server so that the server-rendered and first-client-rendered Navbar markup are identical.

### Requirement 9: Hero Carousel Content and Data

**User Story:** As a visitor, I want the homepage showcase to display real photographs of real fleet vehicles, so that I immediately see what I can book.

#### Acceptance Criteria

1. THE Hero_Carousel SHALL load its slides on the server from Featured_Vehicles that have at least one valid Vehicle_Image, ordered by the Recommended Fleet_Sort, limited to 6 slides.
2. THE Hero_Carousel SHALL show for each slide the vehicle's main display image, brand and model, model year, Vehicle_Category label, a description of at most 160 characters, passenger capacity, transmission, fuel type and the daily rate formatted in the Business_Locale.
3. THE Hero_Carousel SHALL show for each slide a View Details link to the vehicle's Vehicle_Details_Page and a Book Now link to the booking flow for that vehicle.
4. WHILE a slide's vehicle is a Sample_Vehicle, THE Hero_Carousel SHALL show "Rate on request" instead of a daily rate and an Enquire link to `/contact` with the vehicle identified, instead of Book Now.
5. IF no Featured_Vehicle has a valid Vehicle_Image, THEN THE Hero_Carousel SHALL render a single static brand hero with a heading, supporting text, and links to the Fleet_Page and `/contact`, and SHALL not render fabricated vehicle data.
6. THE Hero_Carousel SHALL render the first slide's image with high fetch priority and every other slide's image with lazy loading.
7. THE Hero_Carousel SHALL request each image at sizes matching the rendered slide width for mobile, tablet and desktop viewports.
8. THE Hero_Carousel SHALL reserve the slide's final height before images load so that the cumulative layout shift caused by the Hero_Carousel is 0.

### Requirement 10: Hero Carousel Interaction

**User Story:** As a visitor, I want a smooth, controllable showcase, so that I can browse vehicles at my own pace on any device.

#### Acceptance Criteria

1. WHILE the Hero_Carousel has more than one slide and the Reduced_Motion_Preference is inactive, THE Hero_Carousel SHALL advance to the next slide every 6 seconds.
2. WHILE the pointer is over the Hero_Carousel or keyboard focus is inside it, THE Hero_Carousel SHALL pause automatic advancement.
3. WHEN the user activates a previous, next or pagination control or completes a swipe gesture, THE Hero_Carousel SHALL stop automatic advancement for the rest of the page view.
4. WHILE the Reduced_Motion_Preference is active, THE Hero_Carousel SHALL not advance automatically and SHALL change slides without sliding animation.
5. THE Hero_Carousel SHALL provide previous and next buttons and one pagination control per slide, each with an accessible name and a touch target of at least 44 × 44 px.
6. WHILE keyboard focus is inside the Hero_Carousel, WHEN the user presses Arrow Left or Arrow Right, THE Hero_Carousel SHALL show the previous or next slide.
7. WHEN the user swipes horizontally on a touch device, THE Hero_Carousel SHALL show the previous or next slide.
8. THE Hero_Carousel SHALL expose itself as a labelled carousel region, mark each slide with its position in the form "Slide N of M", and announce slide changes caused by user action through a polite live region.
9. THE Hero_Carousel SHALL render the first slide as the active slide in both the server-rendered markup and the first client render.
10. THE Hero_Carousel SHALL use the Swiper library already installed in the project and SHALL not add a new carousel dependency.

### Requirement 11: Vehicle Image Resolution

**User Story:** As a visitor, I want every vehicle photograph to load reliably, so that I never see broken images.

#### Acceptance Criteria

1. THE Image_Resolver SHALL convert a Vehicle_Image stored as a Supabase Storage object path into the public URL of that object in the `vehicle-images` bucket.
2. THE Image_Resolver SHALL accept a Vehicle_Image stored as an absolute HTTPS URL only when its host is the project's Supabase Storage host or `upload.wikimedia.org`.
3. IF a Vehicle_Image reference is empty, is a relative path to a file absent from `public/`, or uses a host not permitted by Requirement 11.2, THEN THE Image_Resolver SHALL exclude that Vehicle_Image from the Gallery_Set and record a warning in the server log with the vehicle identifier and image identifier.
4. THE Platform SHALL configure `next/image` remote patterns to permit exactly the hosts listed in Requirement 11.2 for vehicle images.
5. IF a vehicle has no valid Vehicle_Image, THEN THE Platform SHALL render the Brand_Placeholder with alt text naming the vehicle.
6. IF an image fails to load in the browser, THEN THE Vehicle_Card, Hero_Carousel and Vehicle_Gallery SHALL replace it with the Brand_Placeholder without changing the reserved layout size.
7. THE Platform SHALL replace every `vehicle_images` row whose `image_url` points to a missing `/images/vehicles/` file with valid image references for the same vehicle, or remove the row when no valid image exists for that vehicle.
8. THE Platform SHALL derive vehicle image alt text from the vehicle's brand, model, model year and Image_View.

### Requirement 12: Vehicle Gallery Set

**User Story:** As a prospective renter, I want to see a vehicle from several genuinely different angles, so that I know exactly what I am booking.

#### Acceptance Criteria

1. THE Platform SHALL store for each Vehicle_Image its Image_View, its display order and whether it is the main display image.
2. THE Platform SHALL enforce at most one main display image per vehicle.
3. THE Platform SHALL limit each Gallery_Set shown to customers to one main display image and four additional images ordered by display order.
4. THE Platform SHALL reject a Vehicle_Image whose source URL or storage path duplicates another Vehicle_Image of the same vehicle.
5. WHERE a Vehicle_Image has Image_Attribution, THE Vehicle_Gallery SHALL display the author, licence name linked to the licence URL, and a link to the source page for the image being viewed.
6. THE Vehicle_Gallery SHALL show the main image viewer and one clickable thumbnail per Gallery_Set image.
7. WHEN the user activates a thumbnail, THE Vehicle_Gallery SHALL show that image in the main image viewer and mark the thumbnail as selected with `aria-current`.
8. WHEN the user activates the main image, THE Vehicle_Gallery SHALL open a full-screen viewer that supports keyboard and swipe navigation and closes on Escape.
9. WHILE the viewport width is below 768 px, THE Vehicle_Gallery SHALL show the thumbnails as a horizontally scrollable row beneath the main image viewer.

### Requirement 13: Sample Vehicle Catalogue

**User Story:** As a business owner, I want an initial catalogue of accurately described vehicles from my target brands, so that the website looks complete while I add my real fleet photographs and rates.

#### Acceptance Criteria

1. THE Catalogue_Seed SHALL add sample vehicle records for models from Mercedes-Benz, Toyota, Lexus, Tesla, BYD, Changan, Range Rover and Land Rover through an idempotent database migration.
2. THE Catalogue_Seed SHALL include a model only when its passenger capacity, transmission and fuel type are Verified_Specifications.
3. THE Catalogue_Seed SHALL store engine, drive-type, luggage-capacity and performance values only when they are Verified_Specifications, and SHALL store an empty value otherwise.
4. THE Platform SHALL store the source URL of each Verified_Specification for each Catalogue_Seed vehicle.
5. THE Catalogue_Seed SHALL flag every record it adds as a Sample_Vehicle.
6. THE Catalogue_Seed SHALL assign each record a Phase 1 Vehicle_Category that matches the model's body style and market segment.
7. THE Catalogue_Seed SHALL add for each record up to five Vehicle_Images of that model from Wikimedia Commons, each with a distinct Image_View and complete Image_Attribution, under a licence that permits commercial reuse.
8. THE Platform SHALL not modify or delete any vehicle record that existed before the Catalogue_Seed migration.
9. WHEN a Staff_User holding the `vehicles.update` permission confirms a Sample_Vehicle as fleet inventory and sets its daily rate, THE Platform SHALL change it to a Live_Vehicle and record the change in the audit log.
10. WHILE a vehicle is a Sample_Vehicle, THE Platform SHALL display a "Sample listing" label on its Vehicle_Card and Vehicle_Details_Page.
11. WHILE a vehicle is a Sample_Vehicle, THE Booking_Engine SHALL reject booking creation for that vehicle.
12. WHILE a vehicle is a Sample_Vehicle, THE Platform SHALL show "Rate on request" in place of its daily rate.

### Requirement 14: Vehicle Card

**User Story:** As a visitor, I want elegant, informative vehicle cards, so that I can compare vehicles at a glance and act on them.

#### Acceptance Criteria

1. THE Vehicle_Card SHALL show the vehicle's main display image at a 16:10 aspect ratio, brand, model, model year, Vehicle_Category, Availability_Status, daily rate formatted in the Business_Locale, and a description truncated to two lines.
2. THE Vehicle_Card SHALL show passenger capacity, luggage capacity, transmission, fuel type and air conditioning, each with a lucide-react icon and a text label.
3. IF a vehicle specification value is empty, THEN THE Vehicle_Card SHALL omit that specification instead of showing a placeholder value.
4. THE Vehicle_Card SHALL contain a View Details link to the Vehicle_Details_Page and a Book Now link to the booking flow for that vehicle.
5. WHILE the vehicle is a Live_Vehicle and its Availability_Status is not Available, THE Vehicle_Card SHALL replace the Book Now link with a Check Availability link to the availability section of the Vehicle_Details_Page.
6. WHILE the vehicle is a Sample_Vehicle, THE Vehicle_Card SHALL replace the Book Now link with an Enquire link to `/contact` with the vehicle identified.
7. THE Vehicle_Card SHALL show a premium badge for Featured_Vehicles and an Electric badge for vehicles whose fuel type is electric.
8. WHEN a pointer hovers over the Vehicle_Card, THE Vehicle_Card SHALL scale its image by no more than 1.05 and raise its shadow over a duration between 200 ms and 400 ms.
9. THE Platform SHALL render every Vehicle_Card from one shared component and SHALL contain no hardcoded vehicle records in page or component source files.
10. THE Platform SHALL not use emoji or Unicode pictographs as icons in any Vehicle_Card or listing control.

### Requirement 15: Availability Status

**User Story:** As a visitor, I want to see whether a vehicle is actually available, so that I do not waste time on vehicles I cannot book.

#### Acceptance Criteria

1. WHEN the listing request includes a pickup and return time, THE Platform SHALL compute each vehicle's Availability_Status with the Availability_Engine for that Rental_Window.
2. WHEN the listing request includes no pickup and return time, THE Platform SHALL compute each vehicle's Availability_Status with the Availability_Engine for the Rental_Window from the request time to 24 hours later.
3. WHILE the vehicle's Vehicle_Status is Maintenance, THE Platform SHALL set its Availability_Status to In_Maintenance.
4. IF a maintenance Blocked_Period overlaps the evaluated Rental_Window, THEN THE Platform SHALL set the vehicle's Availability_Status to In_Maintenance.
5. IF a Blocking_Booking or unexpired Hold overlaps the evaluated Rental_Window and neither criterion 15.3 nor 15.4 applies, THEN THE Platform SHALL set the vehicle's Availability_Status to Booked.
6. IF the vehicle's Vehicle_Status is Reserved or Rented and none of criteria 15.3 to 15.5 applies, THEN THE Platform SHALL set the vehicle's Availability_Status to Unavailable.
7. THE Platform SHALL set Availability_Status to Available for every vehicle to which none of criteria 15.3 to 15.6 applies.
8. THE Platform SHALL compute Availability_Status for all vehicles in one listing request with a single batched availability query.

### Requirement 16: Fleet Filtering

**User Story:** As a visitor, I want to filter the fleet by the kind of vehicle I need, so that I find a suitable vehicle quickly.

#### Acceptance Criteria

1. THE Fleet_Page and the Fleet_Section SHALL offer every Fleet_Filter as a selectable control.
2. THE Platform SHALL map the Fleet_Filters to vehicles as follows: Luxury Sedans to the Luxury Sedan category; Executive Sedans to the Executive Sedan and Business Class categories; SUVs to the Premium SUV and Executive SUV categories; Luxury SUVs to the Luxury SUV category; Buses and Vans to the Premium Van and Bus categories; Electric Vehicles to vehicles whose fuel type is electric; Chauffeur Vehicles to vehicles that offer chauffeur service; All Vehicles to every vehicle that is not Inactive.
3. THE Platform SHALL add a Bus Vehicle_Category to the Phase 1 category list through an additive migration.
4. WHEN the user selects a Fleet_Filter, THE Fleet_Page SHALL show only vehicles matching that Fleet_Filter and SHALL store the selection in the URL query parameter `category`.
5. WHEN the Fleet_Page loads with a `category` query parameter, THE Fleet_Page SHALL render the matching filtered result on the server.
6. WHEN the Fleet_Page loads with a legacy `type` query parameter, THE Fleet_Page SHALL apply the Fleet_Filter equivalent to that Phase 1 vehicle type.
7. IF the `category` query parameter does not name a Fleet_Filter, THEN THE Fleet_Page SHALL apply All Vehicles.
8. THE Platform SHALL compute Fleet_Filter results from database queries and SHALL not filter a hardcoded vehicle list.
9. THE Fleet_Page SHALL show the number of vehicles matching the active Fleet_Filter.
10. IF no vehicle matches the active filters, THEN THE Fleet_Page SHALL show the empty State_View with a control that clears all filters.

### Requirement 17: Fleet Sorting and Search

**User Story:** As a visitor, I want to sort and search the fleet, so that I can find the best vehicle for my budget and needs.

#### Acceptance Criteria

1. THE Fleet_Page SHALL offer every Fleet_Sort and SHALL store the selection in the URL query parameter `sort`.
2. WHERE no `sort` query parameter is present, THE Fleet_Page SHALL apply the Recommended Fleet_Sort.
3. THE Platform SHALL order Recommended results by Featured_Vehicle first, then Popularity_Count descending, then creation timestamp descending.
4. THE Platform SHALL order Most Popular results by Popularity_Count descending, then creation timestamp descending.
5. THE Platform SHALL order Price Low to High and Price High to Low results by daily rate ascending or descending, and SHALL place Sample_Vehicles after every vehicle with a confirmed daily rate.
6. THE Platform SHALL order Newest Additions results by creation timestamp descending.
7. THE Platform SHALL break every remaining ordering tie by vehicle identifier ascending so that repeated requests return the same order.
8. WHEN the user enters a search term of at least 2 characters, THE Fleet_Page SHALL show only vehicles whose brand, model or Vehicle_Category name contains that term, ignoring letter case, and SHALL store the term in the URL query parameter `q`.
9. THE Platform SHALL pass the search term to the database as a bound parameter and SHALL escape SQL pattern wildcards in it.
10. THE Fleet_Page SHALL combine the active Fleet_Filter, Fleet_Sort, search term and pickup and return times in one query.

### Requirement 18: Favourites

**User Story:** As a signed-in customer, I want to save vehicles I like, so that I can return to them later.

#### Acceptance Criteria

1. THE Vehicle_Card and the Vehicle_Details_Page SHALL show a favourite toggle with an accessible name stating whether the vehicle is saved.
2. WHILE a user is signed in, WHEN the user activates the favourite toggle, THE Favourites_Service SHALL add the vehicle to or remove it from that user's favourites and THE Vehicle_Card SHALL reflect the new state.
3. WHILE no user is signed in, WHEN the visitor activates the favourite toggle, THE Platform SHALL navigate to the sign-in page with a return path to the current page.
4. THE Favourites_Service SHALL store at most one favourite record per user and vehicle.
5. THE Platform SHALL restrict read and write access to a favourite record to its owning user through Row Level Security.
6. THE customer dashboard SHALL list the signed-in user's favourite vehicles using the Vehicle_Card.
7. IF a favourite update fails, THEN THE Vehicle_Card SHALL restore the previous toggle state and show an error toast.

### Requirement 19: Vehicle Details Page

**User Story:** As a prospective renter, I want a complete, professional profile of each vehicle, so that I can decide and book with confidence.

#### Acceptance Criteria

1. THE Vehicle_Details_Page SHALL load the vehicle, its Gallery_Set, Vehicle_Category, specifications, features and availability from Supabase on the server.
2. THE Vehicle_Details_Page SHALL show the vehicle name, manufacturer, model, model year, Vehicle_Category, Vehicle_Gallery, daily rate, Availability_Status and booking controls above the specification section on desktop viewports.
3. THE Vehicle_Details_Page SHALL show a specification section listing passenger capacity, luggage capacity, transmission, fuel type, engine, drive type and air conditioning, omitting every empty value.
4. THE Vehicle_Details_Page SHALL show the vehicle's key features, safety features and rental conditions as separate lists, omitting any list that has no entries.
5. THE Vehicle_Details_Page SHALL show a pricing section with the Pricing_Engine's daily rate and the available duration rates for the vehicle.
6. THE Vehicle_Details_Page SHALL show a month availability calendar that marks unavailable dates using the Availability_Engine's public calendar intervals.
7. WHILE the vehicle offers chauffeur service and self-drive is permitted by both the vehicle and the Self_Drive_Policy, THE Vehicle_Details_Page SHALL offer a Service_Mode choice of Self_Drive or Chauffeur_Driven.
8. WHILE self-drive is not permitted by the vehicle or the Self_Drive_Policy, THE Vehicle_Details_Page SHALL offer only Chauffeur_Driven and SHALL state that the vehicle is chauffeur-driven only.
9. THE Platform SHALL add the Self_Drive_Policy to the Phase 1 system settings with a default value of true.
10. WHEN the user submits the booking form with a pickup time, return time and Service_Mode, THE Vehicle_Details_Page SHALL start the existing booking flow for that vehicle with those values pre-filled.
11. IF the Booking_Engine receives a Self_Drive booking for a vehicle or business policy that does not permit self-drive, THEN THE Booking_Engine SHALL reject the booking with a message stating that the vehicle is chauffeur-driven only.
12. THE Vehicle_Details_Page SHALL show up to four related vehicles of the same Vehicle_Category using the Vehicle_Card.
13. THE Platform SHALL read every vehicle attribute shown on the Vehicle_Details_Page from the vehicle record and SHALL not duplicate vehicle data in page source files.

### Requirement 20: Compact Luxury Call to Action

**User Story:** As a visitor, I want a concise final invitation to book, so that I can act without scrolling through an oversized section.

#### Acceptance Criteria

1. THE Luxury_CTA SHALL contain one heading, one supporting sentence of at most 25 words, a primary Book Now link to `/vehicles` and a secondary Explore Fleet link to the Fleet_Page.
2. THE Luxury_CTA SHALL have a rendered height of at most 360 px at viewport widths of 1024 px and above, and at most 480 px at viewport widths below 1024 px.
3. THE Luxury_CTA SHALL use a fixed dark Rich Brown or Deep Black background with a subtle Luxury Gold accent and text that meets Requirement 1.7.
4. WHILE the viewport width is below 640 px, THE Luxury_CTA SHALL stack its links vertically at full width.

### Requirement 21: Page Redesign Coverage

**User Story:** As a brand owner, I want every page to share the new premium identity, so that no page looks like the old website.

#### Acceptance Criteria

1. THE Platform SHALL apply the Design_System to the homepage, Fleet_Page, Vehicle_Details_Page, vehicle comparison page, booking and payment pages, booking confirmation page, guest booking page, customer dashboard, sign-in and registration pages, contact page, FAQ page, How It Works page, Why Choose Us page, legal pages, not-found page, footer and every existing `/admin` page.
2. THE Platform SHALL add an About page at `/about` describing Hilton-Rides and its relationship to Transcorp Hilton Abuja guests.
3. THE Platform SHALL add a Services page at `/services` with one section each for Chauffeur Services, Airport Transfers, Corporate Travel, Hourly Hire and Self-Drive Rental, each with an anchor identifier and a call to action.
4. WHILE the Self_Drive_Policy is false, THE Services page and the Services Dropdown_Panel SHALL omit Self-Drive Rental.
5. THE Platform SHALL render every page's loading, empty and error presentation with the shared State_View components.
6. THE Platform SHALL render every modal, dialog, toast and form control from the shared Design_System components.
7. THE Admin_Shell SHALL apply the Design_System to its sidebar, header, tables, forms, cards, status badges and charts in both Resolved_Themes.
8. THE Platform SHALL preserve every existing route, form submission, booking step, payment action and admin action during the redesign.
9. THE Platform SHALL remove the demonstration files `app/button-effects-demo.tsx` and `app/(customer)/vehicles/[id]/gallery-demo.tsx` from production routes.
10. THE Platform SHALL add the Open Graph image and background assets referenced by the root layout and pages, or remove each reference to a missing asset.

### Requirement 22: Motion and Visual Effects

**User Story:** As a visitor, I want subtle, polished motion, so that the site feels premium without being distracting or slow.

#### Acceptance Criteria

1. THE Design_System SHALL define motion durations between 120 ms and 600 ms and a shared easing curve for every transition and animation.
2. WHEN a section scrolls into the viewport for the first time, THE Platform SHALL reveal it with an opacity and translate animation of at most 24 px.
3. THE Platform SHALL animate only the `opacity`, `transform` and `filter` properties for reveal, hover and parallax effects.
4. WHILE the Reduced_Motion_Preference is active, THE Platform SHALL disable reveal, parallax and hover-scale animations and SHALL show content in its final state.
5. THE Platform SHALL render server-rendered content visible in the initial HTML so that content remains visible when JavaScript has not loaded.
6. THE Design_System SHALL provide skeleton loading components whose dimensions match the components they replace.

### Requirement 23: Hydration Correctness

**User Story:** As a developer, I want the server and client renders to match, so that the application has no hydration errors and behaves predictably.

#### Acceptance Criteria

1. THE Platform SHALL produce no Hydration_Mismatch warning in the browser console during initial load, client navigation and theme switching on every route listed in Requirement 21.1.
2. THE Platform SHALL format every number, currency amount and date in rendered output with the Business_Locale explicitly specified.
3. THE Platform SHALL compute every value derived from the current time, including the footer copyright year and date-input minimum values, on the server or in a client effect after hydration, and SHALL render the same initial value on server and client.
4. THE Platform SHALL access `window`, `document`, `localStorage`, `sessionStorage` and `matchMedia` only inside client effects or event handlers.
5. THE Platform SHALL generate element identifiers in Client Components with React `useId` or from stable data, and SHALL not use random values during rendering.
6. THE Platform SHALL use `suppressHydrationWarning` only on the `<html>` element for the theme class and colour-scheme attributes set by the Theme_System.
7. THE Platform SHALL produce HTML with no invalid element nesting, including no interactive element inside another interactive element and no block element inside a paragraph.
8. THE Platform SHALL include an automated test that loads each route listed in Requirement 21.1 in a browser, in both Resolved_Themes, and fails when the console reports a Hydration_Mismatch.

### Requirement 24: Server and Client Rendering Boundaries

**User Story:** As a developer, I want pages rendered on the server with small interactive islands, so that the site loads fast on Nigerian mobile networks.

#### Acceptance Criteria

1. THE homepage, Fleet_Page, Vehicle_Details_Page, About page and Services page SHALL be Server Components that fetch their data on the server and pass it to Interactive_Islands as serialisable props.
2. THE Platform SHALL limit the `"use client"` directive to Interactive_Islands, providers and components that require browser state or event handlers.
3. THE Platform SHALL lazy-load the full-screen gallery viewer, charts and maps only when they are first needed.
4. THE Platform SHALL serve vehicle images in AVIF or WebP format through `next/image` with responsive `sizes` values.
5. THE Platform SHALL achieve on the homepage, Fleet_Page and Vehicle_Details_Page, measured by Lighthouse mobile emulation with simulated slow 4G throttling, a Largest Contentful Paint of at most 2.5 s, a Cumulative Layout Shift of at most 0.1 and a Total Blocking Time of at most 300 ms.
6. THE Platform SHALL keep the JavaScript transferred for the homepage's first load at or below 250 KB compressed.
7. THE Platform SHALL add no runtime dependency for features that the installed dependencies already provide.

### Requirement 25: Responsive Layout

**User Story:** As a visitor on any device, I want every page to fit my screen, so that I can browse and book comfortably.

#### Acceptance Criteria

1. THE Platform SHALL render every page listed in Requirement 21.1 without horizontal scrolling at viewport widths of 360 px, 390 px, 768 px, 1024 px, 1280 px and 1440 px.
2. THE Fleet_Page and Fleet_Section SHALL show Vehicle_Cards in one column below 640 px, two columns from 640 px to 1023 px and three columns from 1024 px.
3. THE Platform SHALL give every interactive control a touch target of at least 44 × 44 px at viewport widths below 1024 px.
4. WHILE the viewport width is below 768 px, THE Fleet_Page SHALL show the Fleet_Filter controls as a horizontally scrollable row and the remaining filters in an expandable panel.

### Requirement 26: SEO and Accessibility of Redesigned Pages

**User Story:** As a business owner, I want the redesigned pages to be discoverable and usable by everyone, so that more visitors find and book Hilton-Rides.

#### Acceptance Criteria

1. THE Platform SHALL give the homepage, Fleet_Page, every Vehicle_Details_Page, About page and Services page a unique title, a unique meta description, a canonical URL and Open Graph title, description and image.
2. THE Vehicle_Details_Page SHALL include `Product` structured data with the vehicle name, brand, images, and an `Offer` containing the daily rate in NGN for Live_Vehicles.
3. THE Platform SHALL include the About page, Services page and every Vehicle_Details_Page of a non-Inactive vehicle in the XML sitemap.
4. THE Platform SHALL use semantic landmarks `header`, `nav`, `main` and `footer` on every page and SHALL keep the skip-to-content link as the first focusable element.
5. THE Platform SHALL show a visible focus indicator with a contrast ratio of at least 3:1 on every focusable element in both Resolved_Themes.
6. THE Platform SHALL associate every form field with a visible label and SHALL link every field error message to its field with `aria-describedby`.
7. THE Platform SHALL include an automated accessibility test that runs axe-core on each route listed in Requirement 21.1 in both Resolved_Themes and fails on any serious or critical violation.
