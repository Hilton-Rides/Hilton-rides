# Customer Dashboard - Integration Guide

## Quick Start

The customer dashboard is now fully integrated and ready to use. Access it at `/dashboard` when logged in as a customer.

## Component Architecture

```
app/(customer)/dashboard/page.tsx (Server Component)
  └── DashboardContent (Client Component)
      ├── BookingsTab
      │   ├── BookingCard (multiple)
      │   ├── BookingDetailsModal
      │   ├── GPSTracker
      │   └── ReviewModal
      ├── LoyaltyTab
      └── ProfileTab
```

## Usage Examples

### 1. Accessing the Dashboard

```typescript
// Navigate to dashboard
router.push('/dashboard');

// Or use a link
<Link href="/dashboard">My Dashboard</Link>
```

### 2. Viewing Bookings

The BookingsTab automatically:

- Fetches all customer bookings on mount
- Categorizes them by status (active, upcoming, past)
- Displays appropriate action buttons based on status
- Subscribes to real-time updates

### 3. Tracking Active Bookings

```typescript
// GPS tracking is automatically available for active bookings
// Click "Track" button on any active booking card
// The GPSTracker component will:
// - Display Google Maps with vehicle location
// - Subscribe to real-time GPS updates
// - Show pickup location (Transcorp Hilton Hotel)
// - Display last update timestamp
```

### 4. Managing Profile

```typescript
// Profile updates are handled via form submission
// Changes are saved to Supabase profiles table
// Email changes trigger verification flow
```

## API Integration

### Server Actions Used

```typescript
// Fetch bookings
const result = await getCustomerBookings({
  status?: 'active' | 'confirmed' | 'completed' | 'cancelled',
  limit?: number
});

// Cancel booking
const result = await cancelBooking(bookingId, reason);
```

### Real-time Subscriptions

```typescript
// Bookings are automatically updated via Supabase Realtime
// GPS locations are streamed in real-time
// No manual refresh needed
```

## Styling

### Theme Integration

The dashboard uses the luxury theme:

- Primary color: #D4AF37 (Gold)
- Background: #000000 (Black)
- Text: #F5F0E1 (Cream)
- Glassmorphism effects throughout

### Responsive Breakpoints

- Mobile: < 768px (icons only in tabs)
- Tablet: 768px - 1024px
- Desktop: > 1024px (full text in tabs)

## Environment Variables Required

```env
# Google Maps API Key (for GPS tracking)
NEXT_PUBLIC_GOOGLE_MAPS_API_KEY=your_api_key_here

# Supabase credentials (already configured)
NEXT_PUBLIC_SUPABASE_URL=your_supabase_url
NEXT_PUBLIC_SUPABASE_ANON_KEY=your_anon_key
```

## Common Customizations

### 1. Add Custom Tab

```typescript
// In dashboard-content.tsx
<TabsTrigger value="custom">
  <CustomIcon className="h-4 w-4" />
  <span className="hidden sm:inline">Custom</span>
</TabsTrigger>

<TabsContent value="custom">
  <CustomTab userId={userId} />
</TabsContent>
```

### 2. Customize Booking Filters

```typescript
// In bookings-tab.tsx
const result = await getCustomerBookings({
  status: "active",
  limit: 10,
});
```

### 3. Add Profile Fields

```typescript
// In profile-tab.tsx
// Update the profileSchema
const profileSchema = z.object({
  full_name: z.string().min(2),
  phone: z.string().optional(),
  email: z.string().email(),
  // Add new fields here
  address: z.string().optional(),
});
```

## Troubleshooting

### GPS Tracking Not Working

1. Check Google Maps API key is set
2. Verify GPS data exists in database
3. Check browser console for errors
4. Ensure booking status is 'active'

### Bookings Not Loading

1. Verify user is authenticated
2. Check Supabase connection
3. Verify RLS policies allow access
4. Check browser console for errors

### Profile Updates Failing

1. Verify form validation passes
2. Check Supabase connection
3. Verify user has permission to update profile
4. Check for email uniqueness conflicts

## Performance Considerations

### Optimization Tips

1. **Lazy Loading**: GPS tracker only loads when tracking is active
2. **Caching**: TanStack Query caches booking data
3. **Real-time**: Only subscribe to relevant updates
4. **Images**: Use Next.js Image component for vehicle images

### Best Practices

1. Limit booking queries with filters
2. Unsubscribe from real-time channels on unmount
3. Use skeleton loaders for better UX
4. Handle errors gracefully with toast notifications

## Security

### Authentication

- All routes protected by middleware
- Server components verify user session
- Client components use Supabase client

### Authorization

- RLS policies enforce data access
- Users can only see their own bookings
- Profile updates restricted to own profile

### Data Validation

- Zod schemas validate all form inputs
- Server actions validate on backend
- XSS protection via React

## Testing

### Manual Testing Checklist

```bash
# 1. Authentication
- [ ] Redirect to login if not authenticated
- [ ] Load dashboard after login

# 2. Bookings Tab
- [ ] Display all bookings
- [ ] Categorize by status
- [ ] Show correct action buttons
- [ ] GPS tracking works
- [ ] Booking details modal opens
- [ ] Cancel booking works
- [ ] Review submission works

# 3. Loyalty Tab
- [ ] Display points balance
- [ ] Show tier status
- [ ] Display benefits
- [ ] Show transaction history

# 4. Profile Tab
- [ ] Load current profile data
- [ ] Update profile successfully
- [ ] Email change triggers verification
- [ ] Form validation works
```

## Support

For issues or questions:

1. Check the TASK_15_DASHBOARD_SUMMARY.md
2. Review component source code
3. Check Supabase logs
4. Verify environment variables

## Next Steps

Potential enhancements:

1. Add booking modification feature
2. Implement PDF receipt generation
3. Add push notifications
4. Create booking reminders
5. Add favorite vehicles
6. Implement in-app messaging
