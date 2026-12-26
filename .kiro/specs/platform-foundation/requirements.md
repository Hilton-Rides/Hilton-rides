# Requirements Document

## Introduction

This spec is Phase 1 of the Hilton-Rides master development programme. It upgrades the platform foundation that every later phase depends on: access control, the booking engine, availability, pricing, and payments.

The existing codebase (Next.js 15, Supabase, migrations `001`–`003`, spec `hilton-rides`) already provides vehicle listing, a multi-step booking wizard, Paystack and Flutterwave provider classes, webhooks, loyalty, maintenance records and an admin dashboard. An audit of that code found these gaps, which this spec closes:

- `profiles.role` only allows `customer` and `admin`, and every admin check is a hard-coded `role === "admin"` comparison.
- The `profiles` update RLS policy lets a customer update their own row without restricting the `role` column, which allows self-promotion to admin.
- `createBooking` stores client-supplied `pricing` values (base price, discount, total) without recalculating them on the server.
- `confirmBooking` is an exported server action that confirms any of the caller's pending bookings without verifying a payment.
- Webhook handlers use the cookie-based Supabase client and call `confirmBooking`, which requires a logged-in user, so webhook-driven confirmation cannot succeed.
- The `no_overlapping_bookings` exclusion constraint uses whole dates and only covers `confirmed` and `active` bookings, so pending bookings never hold a vehicle and same-day hourly bookings are impossible.
- There is no `payments`, `refunds` or `invoices` table; the payment reference is stored inside `bookings.guest_info`, and webhook processing is not idempotent.
- Vehicle types are limited to `sedan`, `suv`, `limousine`, `luxury`; vehicle URLs use UUIDs (`/vehicles/[id]`).

Out of scope for this phase (covered by later specs): CMS and blog, local SEO landing pages, corporate portal, chauffeur and driver document management, rental agreements, inspections, advanced media manager, notification providers (Resend, Termii, WhatsApp), AI assistant, homepage redesign.

Assumptions:

- Paystack is the primary payment provider. Flutterwave remains an optional secondary provider.
- All monetary amounts are stored and calculated in Nigerian Naira (NGN).
- The Africa/Lagos time zone (UTC+1, no daylight saving) is the business time zone for all booking times.

## Glossary

- **Platform**: The Hilton-Rides Next.js web application and its Supabase backend as a whole.
- **Access_Control**: The server-side module and database policies that decide whether a user may perform an action, based on the user's roles and permissions.
- **Role**: A named set of permissions assigned to a user. Defined roles are Customer, Super_Administrator, Administrator, Fleet_Manager, Booking_Manager, Finance_Manager, Customer_Support, Driver, Chauffeur, Corporate_Account_Manager and Content_Editor.
- **Staff_User**: Any authenticated user holding at least one Role other than Customer.
- **Permission**: A named capability in the form `resource.action` (for example `bookings.update`, `finance.view`).
- **Audit_Logger**: The server-side module that writes immutable records of privileged actions to the audit log.
- **Vehicle_Catalog**: The module that stores and serves vehicle records, categories, statuses and slugs.
- **Vehicle_Category**: One of Economy, Executive Sedan, Business Class, Luxury Sedan, Premium SUV, Executive SUV, Luxury SUV, Premium Van, Special Occasion.
- **Vehicle_Status**: One of Available, Reserved, Rented, Maintenance, Inactive.
- **Slug**: A unique, lowercase, hyphen-separated URL identifier for a vehicle (for example `mercedes-benz-s-class`).
- **Service_Type**: One of Chauffeur_Driven, Airport_Pickup, Airport_Dropoff, Point_To_Point, Hourly_Chauffeur, Daily_Rental, Weekly_Rental, Monthly_Rental, Corporate, One_Way_Transfer, Round_Trip, Hotel_Pickup, Event_VIP, Self_Drive.
- **Booking_Engine**: The server-side module that creates, transitions and cancels bookings.
- **Booking**: A reservation of one vehicle for one Rental_Window by one customer or guest.
- **Rental_Window**: The interval from the booking's pickup timestamp to its return timestamp, stored with time zone.
- **Buffer**: A configurable preparation interval, in minutes, added before pickup and after return during which the vehicle cannot be allocated to another Booking.
- **Occupied_Window**: The Rental_Window extended by the Buffer on both sides.
- **Blocking_Booking**: A Booking whose status is one of Pending, Awaiting_Payment, Confirmed, Assigned, Active or In_Progress.
- **Booking_Status**: One of Pending, Awaiting_Payment, Confirmed, Assigned, Active, In_Progress, Completed, Cancelled, Refunded, No_Show.
- **Hold**: The reservation of a vehicle's Occupied_Window by a Booking in Pending or Awaiting_Payment status, valid until its expiry timestamp.
- **Hold_Manager**: The scheduled server-side job that expires Holds.
- **Availability_Engine**: The server-side module that determines whether a vehicle can be booked for a Rental_Window.
- **Blocked_Period**: An administrator-defined interval during which a vehicle cannot be booked, including Maintenance periods.
- **Pricing_Engine**: The server-side module that computes a Quote from Pricing_Rules.
- **Pricing_Rule**: An administrator-configured record that sets or adjusts a price for a combination of vehicle, Vehicle_Category, Service_Type, duration unit, date range, day of week or customer segment.
- **Quote**: The itemised server-calculated price for a requested Booking, containing base price, line items, discount, tax, security deposit and total.
- **Price_Snapshot**: The immutable copy of a Quote stored on a Booking at creation.
- **Discount_Code**: An administrator-created code that reduces a Quote by a fixed amount or percentage subject to validity rules.
- **Payment_Service**: The server-side module that initialises and verifies payments with providers.
- **Payment_Provider**: One of Paystack or Flutterwave.
- **Payment**: A record of one payment attempt for a Booking, identified by a unique Transaction_Reference.
- **Transaction_Reference**: The unique reference generated by the Platform and sent to the Payment_Provider for one Payment.
- **Webhook_Processor**: The API route handlers that receive and process Payment_Provider webhook events.
- **Refund_Service**: The server-side module that requests and records refunds.
- **Invoice_Service**: The server-side module that generates invoice and receipt documents.
- **Payment_Plan**: The configured rule for how much must be paid to confirm a Booking: Full_Payment or Deposit_Payment.
- **Guest_Customer**: A person who books without creating an account.
- **Guest_Access_Token**: A random secret, issued to a Guest_Customer, that together with the booking reference grants access to one Booking.
- **Service_Role_Client**: A Supabase client authenticated with the service-role key, used only in server code.

## Requirements

### Requirement 1: Roles and Permissions Model

**User Story:** As a Super_Administrator, I want staff to have granular roles and permissions, so that each person can only do what their job requires.

#### Acceptance Criteria

1. THE Access_Control SHALL support the Roles Customer, Super_Administrator, Administrator, Fleet_Manager, Booking_Manager, Finance_Manager, Customer_Support, Driver, Chauffeur, Corporate_Account_Manager and Content_Editor.
2. THE Access_Control SHALL allow a user to hold more than one Role.
3. THE Access_Control SHALL grant a user the union of the Permissions of all Roles the user holds.
4. THE Access_Control SHALL store the mapping of Roles to Permissions in the database.
5. THE Access_Control SHALL grant the Super_Administrator Role every Permission.
6. WHEN a user registers, THE Access_Control SHALL assign the Customer Role and no other Role.
7. WHEN the database migration runs, THE Access_Control SHALL assign the Administrator Role to every user whose existing `profiles.role` value is `admin`.
8. WHEN a user with the `roles.manage` Permission assigns or revokes a Role, THE Access_Control SHALL apply the change and record it through the Audit_Logger.
9. IF a user without the `roles.manage` Permission attempts to assign or revoke a Role, THEN THE Access_Control SHALL reject the request.
10. IF a request would revoke the Super_Administrator Role from the last remaining Super_Administrator, THEN THE Access_Control SHALL reject the request.
11. IF a user who is not a Super_Administrator attempts to assign the Super_Administrator Role, THEN THE Access_Control SHALL reject the request.

### Requirement 2: Server-Side Authorization Enforcement

**User Story:** As a business owner, I want every privileged action checked on the server, so that hidden buttons or modified requests cannot bypass permissions.

#### Acceptance Criteria

1. WHEN a server action or API route performs a privileged operation, THE Access_Control SHALL verify on the server that the authenticated user holds the required Permission before performing it.
2. IF the authenticated user lacks the required Permission, THEN THE Access_Control SHALL reject the operation with an authorization error and perform no data change.
3. IF an unauthenticated request calls a privileged operation, THEN THE Access_Control SHALL reject the operation with an authentication error.
4. WHEN a user requests a route under `/admin`, THE Platform SHALL allow access only if the user is a Staff_User.
5. WHEN the admin navigation renders, THE Platform SHALL show only the sections for which the user holds a view Permission.
6. THE Access_Control SHALL deny the Content_Editor Role every Permission in the `finance`, `payments`, `refunds` and `invoices` resources.
7. WHILE a user holds only the Driver or Chauffeur Role, THE Access_Control SHALL limit the user's booking read access to Bookings assigned to that user.
8. THE Access_Control SHALL replace every hard-coded `role === "admin"` comparison in server actions with a Permission check.

### Requirement 3: Database Privilege Escalation Prevention

**User Story:** As a security officer, I want the database itself to block privilege escalation, so that a compromised browser session cannot grant itself staff rights.

#### Acceptance Criteria

1. THE Platform SHALL enforce Row Level Security on every table that stores customer, booking, payment, role or audit data.
2. IF a request made with a user session attempts to change that user's own Roles, THEN THE Platform SHALL reject the change at the database level.
3. IF a request made with a user session attempts to change the `loyalty_points` or `loyalty_tier` columns of a profile, THEN THE Platform SHALL reject the change at the database level.
4. IF a request made with a user session attempts to insert or update a Booking's price, status or payment fields directly, THEN THE Platform SHALL reject the change at the database level.
5. THE Platform SHALL evaluate staff checks in RLS policies through a `SECURITY DEFINER` function that does not query the `profiles` table recursively.
6. THE Platform SHALL use the Service_Role_Client only in server-only modules.
7. IF a module that imports the Service_Role_Client is bundled for the browser, THEN THE Platform build SHALL fail.

### Requirement 4: Audit Logging

**User Story:** As a Super_Administrator, I want an audit trail of privileged actions, so that I can investigate who changed what and when.

#### Acceptance Criteria

1. WHEN a Staff_User creates, updates, deletes, approves, cancels, assigns or refunds a record, THE Audit_Logger SHALL record the actor ID, the actor's Roles, the action, the resource type, the resource ID, the changed fields with previous and new values, and a timestamp.
2. WHEN the Platform changes a Booking_Status or Payment status, THE Audit_Logger SHALL record the change, including system-initiated changes from webhooks and the Hold_Manager.
3. THE Audit_Logger SHALL prevent update and delete operations on existing audit records for every Role.
4. WHERE a user holds the `audit.view` Permission, THE Platform SHALL display audit records filterable by actor, resource type, action and date range.
5. IF writing an audit record fails, THEN THE Audit_Logger SHALL log the failure to the error log without exposing it to the end user.

### Requirement 5: Vehicle Categories, Statuses and Slugs

**User Story:** As a Fleet_Manager, I want vehicles organised by the premium categories and clear statuses, so that customers see an accurate fleet and SEO-friendly URLs.

#### Acceptance Criteria

1. THE Vehicle_Catalog SHALL store Vehicle_Categories as database records with name, slug, description and display order.
2. THE Vehicle_Catalog SHALL seed the Vehicle_Categories Economy, Executive Sedan, Business Class, Luxury Sedan, Premium SUV, Executive SUV, Luxury SUV, Premium Van and Special Occasion.
3. THE Vehicle_Catalog SHALL require every vehicle to belong to exactly one Vehicle_Category.
4. WHEN the database migration runs, THE Vehicle_Catalog SHALL map each existing vehicle `type` value to a Vehicle_Category without losing any vehicle record.
5. THE Vehicle_Catalog SHALL require every vehicle to have exactly one Vehicle_Status.
6. THE Vehicle_Catalog SHALL store luggage capacity, fuel type, air conditioning, feature list and chauffeur availability for each vehicle.
7. THE Vehicle_Catalog SHALL store a unique Slug for each vehicle.
8. WHEN a vehicle is created without a Slug, THE Vehicle_Catalog SHALL generate a Slug from brand and model, appending a numeric suffix if the Slug already exists.
9. WHEN a visitor requests `/fleet/{slug}` for a vehicle that is not Inactive, THE Platform SHALL render that vehicle's details page.
10. WHEN a visitor requests `/vehicles/{id}` for an existing vehicle, THE Platform SHALL respond with a permanent redirect to `/fleet/{slug}`.
11. WHEN an administrator changes a vehicle's Slug, THE Vehicle_Catalog SHALL keep the previous Slug as a permanent redirect to the new Slug.
12. IF a visitor requests `/fleet/{slug}` for a Slug that never existed, THEN THE Platform SHALL respond with HTTP status 404.
13. IF a visitor requests `/fleet/{slug}` for a vehicle that is Inactive, THEN THE Platform SHALL respond with HTTP status 410.
14. THE Vehicle_Catalog SHALL expose only vehicles that are not Inactive to unauthenticated visitors.

### Requirement 6: Service Types and Booking Time Windows

**User Story:** As a customer, I want to book specific pickup and return times for the service I need, so that hourly chauffeur trips and airport transfers can be booked precisely.

#### Acceptance Criteria

1. THE Booking_Engine SHALL require every Booking to have exactly one Service_Type.
2. THE Booking_Engine SHALL store the Rental_Window as pickup and return timestamps with time zone.
3. THE Booking_Engine SHALL store pickup location and drop-off location for every Booking.
4. WHERE the Service_Type is Airport_Pickup, THE Booking_Engine SHALL require a flight number and scheduled arrival time.
5. WHERE the Service_Type is Hourly_Chauffeur, THE Booking_Engine SHALL require a Rental_Window that is a whole number of hours and at least the configured minimum hours.
6. WHERE the Service_Type is Self_Drive, THE Booking_Engine SHALL reject vehicles not marked as available for self-drive.
7. WHERE the Service_Type is one that requires a chauffeur, THE Booking_Engine SHALL reject vehicles not marked as chauffeur-available.
8. IF the pickup timestamp is earlier than the current time plus the configured minimum lead time, THEN THE Booking_Engine SHALL reject the request with a message stating the earliest allowed pickup time.
9. IF the return timestamp is not later than the pickup timestamp, THEN THE Booking_Engine SHALL reject the request with a validation error.
10. IF the Rental_Window is longer than the configured maximum rental duration, THEN THE Booking_Engine SHALL reject the request with a validation error.
11. WHEN a Rental_Window is submitted, THE Booking_Engine SHALL calculate the rental duration in hours and in billable days, where a billable day is each started 24-hour period after the configured grace period.
12. WHEN the database migration runs, THE Booking_Engine SHALL convert every existing Booking's start and end dates to a Rental_Window using the configured default pickup and return times in the Africa/Lagos time zone.

### Requirement 7: Availability Engine

**User Story:** As a customer, I want to see only vehicles that are genuinely available, so that I never book a vehicle that cannot be delivered.

#### Acceptance Criteria

1. WHEN a customer searches with a Rental_Window, THE Availability_Engine SHALL return only vehicles whose Vehicle_Status is not Inactive and not Maintenance and whose Occupied_Window does not overlap any Blocking_Booking or Blocked_Period of the same vehicle.
2. WHEN a customer searches with a Service_Type, passenger count or Vehicle_Category, THE Availability_Engine SHALL return only vehicles that match every supplied criterion.
3. THE Availability_Engine SHALL treat two windows as overlapping when one starts before the other ends and ends after the other starts.
4. THE Availability_Engine SHALL apply the vehicle-specific Buffer when one is configured and the global default Buffer otherwise.
5. WHEN a maintenance record with status Scheduled or In_Progress exists for a vehicle, THE Availability_Engine SHALL treat its interval as a Blocked_Period.
6. THE Availability_Engine SHALL perform every availability decision on the server.
7. WHEN a vehicle details page requests availability for a month, THE Availability_Engine SHALL return the unavailable intervals without exposing customer identities or booking references.
8. WHEN a Blocking_Booking or Blocked_Period changes, THE Platform SHALL broadcast an availability update to subscribed clients within 5 seconds.

### Requirement 8: Database-Level Double-Booking Prevention

**User Story:** As a Booking_Manager, I want the database to make double bookings impossible, so that concurrent requests can never allocate the same vehicle twice.

#### Acceptance Criteria

1. THE Platform SHALL enforce, with a database exclusion constraint, that no two Blocking_Bookings of the same vehicle have overlapping Occupied_Windows.
2. WHEN two requests attempt to create overlapping Blocking_Bookings for the same vehicle concurrently, THE Booking_Engine SHALL commit at most one of them.
3. IF the database rejects a Booking because of the exclusion constraint, THEN THE Booking_Engine SHALL return a "vehicle no longer available" error and suggest available alternative vehicles of the same Vehicle_Category.
4. THE Booking_Engine SHALL create a Booking, its extras and its Price_Snapshot in a single database transaction.
5. IF any part of the booking transaction fails, THEN THE Booking_Engine SHALL roll back the whole transaction and leave no partial Booking.
6. IF a request attempts to create a Booking that overlaps a Blocked_Period of the same vehicle, THEN THE Booking_Engine SHALL reject the request inside the same transaction.

### Requirement 9: Temporary Holds and Expiry

**User Story:** As a customer, I want the vehicle held while I pay, so that nobody else takes it during checkout, and as an operator I want abandoned checkouts released.

#### Acceptance Criteria

1. WHEN the Booking_Engine creates a Booking, THE Booking_Engine SHALL set its status to Pending and set a Hold expiry of the current time plus the configured hold duration.
2. WHEN the Payment_Service initialises a payment for a Pending Booking, THE Booking_Engine SHALL set its status to Awaiting_Payment and extend the Hold expiry by the configured payment window.
3. WHEN the Hold_Manager runs, THE Hold_Manager SHALL change every Pending or Awaiting_Payment Booking whose Hold expiry has passed to Cancelled with cancellation reason "hold_expired".
4. THE Hold_Manager SHALL run at least once every 5 minutes.
5. WHEN the Availability_Engine evaluates availability, THE Availability_Engine SHALL ignore Holds whose expiry has passed even if the Hold_Manager has not yet run.
6. IF a verified successful payment arrives for a Booking cancelled with reason "hold_expired" and the vehicle is still available for its Rental_Window, THEN THE Booking_Engine SHALL reinstate the Booking as Confirmed.
7. IF a verified successful payment arrives for a Booking cancelled with reason "hold_expired" and the vehicle is no longer available, THEN THE Refund_Service SHALL create a full refund request and THE Booking_Engine SHALL flag the Booking for staff follow-up.

### Requirement 10: Booking Status Lifecycle

**User Story:** As a Booking_Manager, I want a defined booking lifecycle with history, so that each booking's progress is clear and status changes cannot skip required steps.

#### Acceptance Criteria

1. THE Booking_Engine SHALL support the Booking_Statuses Pending, Awaiting_Payment, Confirmed, Assigned, Active, In_Progress, Completed, Cancelled, Refunded and No_Show.
2. THE Booking_Engine SHALL permit only these transitions: Pending to Awaiting_Payment or Cancelled; Awaiting_Payment to Confirmed, Pending or Cancelled; Confirmed to Assigned, Active, Cancelled or No_Show; Assigned to Active, In_Progress, Cancelled or No_Show; Active to In_Progress or Completed; In_Progress to Completed; Cancelled to Refunded or Confirmed; Completed to Refunded.
3. IF a request attempts a transition not listed as permitted, THEN THE Booking_Engine SHALL reject it and leave the Booking unchanged.
4. THE Booking_Engine SHALL permit the Cancelled to Confirmed transition only when initiated by the Webhook_Processor or Payment_Service under Requirement 9.6.
5. WHEN a Booking_Status changes, THE Booking_Engine SHALL record the previous status, new status, actor, reason and timestamp in the booking status history.
6. WHEN the database migration runs, THE Booking_Engine SHALL preserve every existing Booking's status by mapping `pending`, `confirmed`, `active`, `completed` and `cancelled` to the corresponding Booking_Status.
7. WHEN a customer views a Booking, THE Platform SHALL display its status history as a timeline in chronological order.

### Requirement 11: Booking References

**User Story:** As a customer, I want a short unique booking reference, so that I can quote it to support and use it to access my booking.

#### Acceptance Criteria

1. WHEN a Booking is created, THE Booking_Engine SHALL assign a reference in the format `HR-YYMMDD-XXXXXX`, where `XXXXXX` is six characters from an alphabet that excludes `0`, `O`, `1`, `I` and `L`.
2. THE Booking_Engine SHALL guarantee every booking reference is unique through a database unique constraint.
3. IF a generated reference collides with an existing reference, THEN THE Booking_Engine SHALL generate a new reference and retry up to 5 times before failing the transaction.
4. THE Booking_Engine SHALL keep every existing booking reference unchanged during migration.

### Requirement 12: Server-Side Pricing Engine

**User Story:** As a Finance_Manager, I want every price calculated on the server from configured rules, so that customers cannot manipulate the amount they pay.

#### Acceptance Criteria

1. WHEN a customer requests a Quote, THE Pricing_Engine SHALL calculate it on the server from the vehicle, Service_Type, Rental_Window, selected extras, Discount_Code and customer identity.
2. THE Booking_Engine SHALL ignore every client-supplied price, discount, tax or total value when creating a Booking.
3. THE Pricing_Engine SHALL select the base rate from the most specific active Pricing_Rule, ordered by vehicle over Vehicle_Category over global, and by higher configured priority when specificity is equal.
4. THE Pricing_Engine SHALL support rates per hour, per day, per week, per month and per fixed transfer.
5. WHEN the Rental_Window is 7 days or longer and a weekly rate exists, THE Pricing_Engine SHALL charge the lower of the weekly-rate calculation and the daily-rate calculation.
6. WHEN the Rental_Window is 30 days or longer and a monthly rate exists, THE Pricing_Engine SHALL charge the lowest of the monthly, weekly and daily rate calculations.
7. WHEN any portion of the Rental_Window falls within an active seasonal, weekend or peak Pricing_Rule, THE Pricing_Engine SHALL apply that rule's adjustment only to the billable units inside that period.
8. WHERE the Service_Type requires a chauffeur, THE Pricing_Engine SHALL add the configured chauffeur fee for the Rental_Window.
9. WHEN extras are selected, THE Pricing_Engine SHALL add each extra's configured price multiplied by quantity and, for per-day extras, by billable days.
10. THE Pricing_Engine SHALL add the configured tax rate to the taxable subtotal and show the tax as a separate line item.
11. THE Pricing_Engine SHALL show the configured security deposit as a separate line item that is not included in the rental total.
12. THE Pricing_Engine SHALL round every monetary line item and total to two decimal places using half-up rounding.
13. THE Pricing_Engine SHALL produce a Quote whose total equals base price plus line items minus discount plus tax.
14. THE Pricing_Engine SHALL never produce a negative line item, discount greater than the pre-discount subtotal, or negative total.
15. WHEN identical inputs and identical active Pricing_Rules are supplied, THE Pricing_Engine SHALL return identical Quotes.
16. WHEN a customer is signed in and opts to redeem loyalty points, THE Pricing_Engine SHALL apply the loyalty discount according to the existing loyalty conversion rules, limited to the customer's current balance.
17. IF no active Pricing_Rule produces a base rate for the request, THEN THE Pricing_Engine SHALL reject the Quote with a "pricing unavailable, please contact us" message.

### Requirement 13: Price Snapshots and Pricing Rule Auditing

**User Story:** As a Finance_Manager, I want confirmed booking prices locked, so that changes to rates never silently alter what a customer agreed to pay.

#### Acceptance Criteria

1. WHEN a Booking is created, THE Booking_Engine SHALL store the full Quote, including the IDs and versions of the Pricing_Rules used, as the Price_Snapshot.
2. THE Platform SHALL prevent modification of a Price_Snapshot after the Booking is created.
3. WHEN a Pricing_Rule is created, updated, activated or deactivated, THE Audit_Logger SHALL record the previous and new values.
4. WHEN a Pricing_Rule is updated, THE Pricing_Engine SHALL store the change as a new version and keep previous versions readable.
5. WHEN a staff member with the `bookings.update` Permission changes a Booking's vehicle, Rental_Window or extras, THE Pricing_Engine SHALL produce a new Quote and THE Booking_Engine SHALL store the difference as a price adjustment linked to the original Price_Snapshot.
6. WHEN a price adjustment increases the amount due, THE Booking_Engine SHALL record the outstanding balance on the Booking.

### Requirement 14: Discount Codes

**User Story:** As a Finance_Manager, I want to issue discount codes with limits, so that promotions are controlled and measurable.

#### Acceptance Criteria

1. WHERE a user holds the `promotions.manage` Permission, THE Platform SHALL allow creating Discount_Codes with code, type (percentage or fixed amount), value, validity start and end, minimum subtotal, maximum discount amount, total usage limit, per-customer usage limit and applicable Service_Types or Vehicle_Categories.
2. THE Platform SHALL store Discount_Code values case-insensitively and unique.
3. WHEN a valid Discount_Code is applied to a Quote, THE Pricing_Engine SHALL reduce the pre-tax subtotal by the code's value, limited by the code's maximum discount amount and by the pre-discount subtotal.
4. IF a Discount_Code is expired, not yet valid, exhausted, below its minimum subtotal, not applicable to the request, or exceeds the per-customer usage limit, THEN THE Pricing_Engine SHALL reject the code with a message stating which condition failed.
5. WHEN a Booking using a Discount_Code is created, THE Booking_Engine SHALL reserve one use of the code in the same transaction as the Booking.
6. WHEN two Bookings are created concurrently with a Discount_Code that has one remaining use, THE Booking_Engine SHALL reserve the use for at most one of them and reject the other with a "code no longer available" message.
7. WHEN a Booking that reserved a Discount_Code use is cancelled before reaching Confirmed, THE Booking_Engine SHALL release the reserved use.
8. THE Pricing_Engine SHALL apply at most one Discount_Code per Booking.

### Requirement 15: Payment Records and Initialisation

**User Story:** As a customer, I want to pay securely through Paystack, so that my booking is confirmed without sharing card details with Hilton-Rides.

#### Acceptance Criteria

1. THE Payment_Service SHALL store every payment attempt as a Payment record with Booking ID, Payment_Provider, Transaction_Reference, amount, currency, purpose (full, deposit, balance or adjustment), status and timestamps.
2. THE Payment_Service SHALL generate a Transaction_Reference that is unique across all Payment records through a database unique constraint.
3. WHEN a customer initialises payment, THE Payment_Service SHALL take the amount due from the Booking's Price_Snapshot and Payment_Plan on the server and ignore any client-supplied amount.
4. WHEN a customer initialises payment, THE Payment_Service SHALL use Paystack unless the customer selects another enabled Payment_Provider.
5. WHERE a Payment_Provider is disabled in configuration, THE Platform SHALL hide it from the payment selector and reject initialisation requests for it.
6. THE Payment_Service SHALL send amounts to Paystack in kobo as integers.
7. IF the Booking is not in Pending or Awaiting_Payment status, or its Hold has expired, THEN THE Payment_Service SHALL reject payment initialisation with an explanatory message.
8. THE Platform SHALL read Payment_Provider secret keys only from server-side environment variables.
9. THE Platform SHALL never store card numbers, CVVs or card PINs.
10. WHEN a customer has an unfinished Payment for a Booking and initialises payment again, THE Payment_Service SHALL mark the earlier Payment as Abandoned and create a new Payment with a new Transaction_Reference.

### Requirement 16: Payment Verification and Booking Confirmation

**User Story:** As a business owner, I want bookings confirmed only after the provider verifies payment, so that no booking is confirmed without real money received.

#### Acceptance Criteria

1. THE Booking_Engine SHALL confirm a Booking only through a server-only function called by the Webhook_Processor or by the payment callback handler after provider verification.
2. THE Platform SHALL not expose any client-callable server action that sets a Booking to Confirmed without a verified Payment.
3. WHEN a customer returns from the Payment_Provider checkout, THE Payment_Service SHALL verify the transaction by calling the provider's verification API with the Transaction_Reference.
4. WHEN verification reports success and the verified amount and currency equal the Payment's expected amount and currency, THE Payment_Service SHALL mark the Payment as Succeeded and THE Booking_Engine SHALL confirm the Booking in the same database transaction.
5. IF the verified amount or currency differs from the Payment's expected amount or currency, THEN THE Payment_Service SHALL mark the Payment as Amount_Mismatch, leave the Booking unconfirmed and flag it for Finance_Manager review.
6. IF verification reports failure, THEN THE Payment_Service SHALL mark the Payment as Failed and show the customer a retry option while the Hold is valid.
7. WHEN a Booking is confirmed, THE Platform SHALL award loyalty points and redeem any loyalty points used in the same transaction as the confirmation.
8. WHERE the Payment_Plan is Deposit_Payment, THE Booking_Engine SHALL confirm the Booking when the succeeded Payments total at least the configured deposit amount and SHALL record the remaining balance as outstanding.
9. WHEN the succeeded Payments for a Booking total the Price_Snapshot total plus any adjustments, THE Payment_Service SHALL mark the Booking's payment status as Paid.

### Requirement 17: Webhook Processing and Idempotency

**User Story:** As a Finance_Manager, I want webhook events processed exactly once, so that retries never create duplicate payments, duplicate loyalty points or duplicate confirmations.

#### Acceptance Criteria

1. WHEN the Webhook_Processor receives an event, THE Webhook_Processor SHALL verify the provider signature over the raw request body before parsing it.
2. IF the signature is missing or invalid, THEN THE Webhook_Processor SHALL respond with HTTP status 401 and perform no data change.
3. THE Webhook_Processor SHALL process events using the Service_Role_Client.
4. THE Webhook_Processor SHALL record each event with a unique key composed of the provider and the provider's event identifier or, if none exists, the provider, event type and Transaction_Reference.
5. WHEN the Webhook_Processor receives an event whose unique key has already been processed, THE Webhook_Processor SHALL respond with HTTP status 200 and perform no further data change.
6. WHEN the Webhook_Processor receives a charge success event, THE Webhook_Processor SHALL re-verify the transaction with the provider's verification API before updating any record.
7. WHEN the callback handler and the Webhook_Processor process the same successful transaction in any order or concurrently, THE Platform SHALL produce exactly one Succeeded Payment, one confirmation status change and one loyalty award.
8. IF processing fails after signature verification, THEN THE Webhook_Processor SHALL respond with HTTP status 500 so that the provider retries, and SHALL leave the event marked unprocessed.
9. THE Webhook_Processor SHALL not include internal error messages in responses.

### Requirement 18: Payment Reconciliation and Failed-Payment Recovery

**User Story:** As a Finance_Manager, I want unresolved payments reconciled automatically, so that bookings are not left stuck when a webhook or callback is missed.

#### Acceptance Criteria

1. WHEN the reconciliation job runs, THE Payment_Service SHALL verify with the provider every Payment that has been in Initiated status for longer than 10 minutes and less than 48 hours.
2. THE reconciliation job SHALL run at least once every 15 minutes.
3. WHEN reconciliation finds a successful transaction, THE Payment_Service SHALL apply the same confirmation logic as Requirement 16.4.
4. WHEN reconciliation finds a Payment still unresolved after 48 hours, THE Payment_Service SHALL mark it as Abandoned.
5. WHEN a payment fails, THE Platform SHALL show the customer the booking reference, the Hold expiry time and a retry payment action.
6. WHERE a user holds the `payments.view` Permission, THE Platform SHALL list Payments filterable by status, provider, date range and booking reference, with Amount_Mismatch and flagged items shown first.

### Requirement 19: Refunds

**User Story:** As a Finance_Manager, I want to issue full or partial refunds through the provider, so that cancellations are settled accurately and traceably.

#### Acceptance Criteria

1. WHERE a user holds the `refunds.create` Permission, THE Refund_Service SHALL allow creating a refund for a Booking with a succeeded Payment.
2. WHEN a customer cancels a Confirmed Booking, THE Refund_Service SHALL calculate the refundable amount using the existing cancellation policy tiers and create a refund request for staff approval.
3. IF a requested refund would make total refunds exceed total succeeded Payments for the Booking, THEN THE Refund_Service SHALL reject the refund.
4. WHEN a refund is approved, THE Refund_Service SHALL submit it to the Payment_Provider that processed the original Payment and record the provider refund reference.
5. WHEN the Payment_Provider confirms a refund, THE Refund_Service SHALL mark the refund as Processed.
6. WHEN processed refunds equal the total succeeded Payments, THE Booking_Engine SHALL set the Booking status to Refunded.
7. IF the Payment_Provider rejects a refund, THEN THE Refund_Service SHALL mark it Failed, record the provider's reason and notify users holding the `refunds.create` Permission.
8. THE Refund_Service SHALL process refund webhook events with the idempotency rules of Requirement 17.

### Requirement 20: Invoices and Receipts

**User Story:** As a customer, I want a downloadable invoice and receipt, so that I can claim business expenses.

#### Acceptance Criteria

1. WHEN a Booking is confirmed, THE Invoice_Service SHALL create an invoice with a unique sequential number in the format `INV-YYYY-NNNNNN`.
2. THE Invoice_Service SHALL include on each invoice the business name, booking reference, customer name, vehicle, Service_Type, Rental_Window, every Price_Snapshot line item, discount, tax, total, amount paid and balance due.
3. WHEN a Payment succeeds, THE Invoice_Service SHALL create a receipt listing the Transaction_Reference, provider, amount and payment date.
4. WHEN an authorised user requests an invoice or receipt, THE Invoice_Service SHALL return a PDF document.
5. THE Platform SHALL allow a customer to download invoices and receipts only for the customer's own Bookings.
6. THE Invoice_Service SHALL prevent modification of an issued invoice.
7. WHEN a price adjustment or processed refund changes the amount owed on an invoiced Booking, THE Invoice_Service SHALL issue a credit note or supplementary invoice that references the original invoice.
8. THE Invoice_Service SHALL include the configured business legal name and address on each invoice.
9. THE Invoice_Service SHALL exclude any statement or logo implying affiliation with Hilton or Transcorp Hilton from invoices and receipts.

### Requirement 21: Guest Checkout and Reference Access

**User Story:** As a hotel guest in a hurry, I want to book without creating an account, so that I can reserve transport in a few minutes.

#### Acceptance Criteria

1. WHERE guest checkout is enabled in configuration, THE Booking_Engine SHALL allow a Guest_Customer to create a Booking with full name, email and phone number.
2. WHEN a Guest_Customer creates a Booking, THE Booking_Engine SHALL generate a Guest_Access_Token with at least 128 bits of randomness and store only its hash.
3. WHEN a Guest_Customer creates a Booking, THE Platform SHALL send the booking reference and a link containing the Guest_Access_Token to the supplied email address.
4. WHEN a request presents a valid booking reference and matching Guest_Access_Token, THE Platform SHALL show that Booking and allow payment, receipt download and cancellation according to the cancellation policy.
5. IF a request presents a booking reference with a missing or non-matching Guest_Access_Token, THEN THE Platform SHALL show a generic "booking not found" message that does not reveal whether the reference exists.
6. IF more than 10 failed guest access attempts come from one IP address within 15 minutes, THEN THE Platform SHALL block further guest access attempts from that address for 15 minutes.
7. WHEN a Guest_Customer later registers with the same verified email address, THE Platform SHALL link that email's guest Bookings to the new account.

### Requirement 22: Configuration Settings

**User Story:** As an Administrator, I want operational parameters configurable without code changes, so that I can tune the business rules.

#### Acceptance Criteria

1. THE Platform SHALL store these settings in the database: default Buffer minutes, hold duration minutes, payment window minutes, minimum lead time minutes, maximum rental days, minimum hourly booking hours, billable-day grace minutes, default pickup and return times, tax rate, default security deposit, Payment_Plan, deposit percentage, enabled Payment_Providers, guest checkout enabled, and business legal name and address.
2. WHERE a user holds the `settings.manage` Permission, THE Platform SHALL allow editing these settings through the admin dashboard.
3. IF a submitted setting value is outside its allowed range, THEN THE Platform SHALL reject it with a validation message stating the allowed range.
4. WHEN a setting changes, THE Audit_Logger SHALL record the previous and new values.
5. WHEN a setting changes, THE Platform SHALL apply the new value to Bookings created after the change and leave existing Price_Snapshots unchanged.
