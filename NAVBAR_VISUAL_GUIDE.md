# Navbar Visual Guide

## Desktop Layout (1024px+)

```
┌─────────────────────────────────────────────────────────────────────────────┐
│  [🚗 Hilton-Rides]  Home  Vehicles▾  Services▾  Contact  [📞]  [🌙]  [👤▾]  [Book Now]  │
│     Luxury Car Rental                                                        │
└─────────────────────────────────────────────────────────────────────────────┘
```

### Components Breakdown

```
┌──────────────┬──────────────────────────────────┬─────────────────────────┐
│              │                                  │                         │
│   LOGO       │      NAVIGATION LINKS            │    ACTIONS              │
│              │                                  │                         │
│ [🚗 Icon]    │  • Home                          │  • Phone: +234...       │
│  Hilton-     │  • Vehicles (dropdown)           │  • Theme Toggle         │
│  Rides       │  • Services (dropdown)           │  • User Menu            │
│  Luxury...   │  • Contact                       │  • Book Now (CTA)       │
│              │                                  │                         │
└──────────────┴──────────────────────────────────┴─────────────────────────┘
```

## Dropdown Menu - Vehicles

```
┌─────────────────────────────┐
│  Vehicles ▾                 │
│  ┌───────────────────────┐  │
│  │ 🚗 All Vehicles       │  │
│  │ 🚗 Sedans             │  │
│  │ 🚗 SUVs               │  │
│  │ 🚗 Limousines         │  │
│  │ 🛡️ Compare Vehicles   │  │
│  └───────────────────────┘  │
└─────────────────────────────┘
```

## Dropdown Menu - Services

```
┌─────────────────────────────┐
│  Services ▾                 │
│  ┌───────────────────────┐  │
│  │ 👤 Chauffeur Service  │  │
│  │ 🛡️ Premium Insurance  │  │
│  │ 🏆 Loyalty Program    │  │
│  └───────────────────────┘  │
└─────────────────────────────┘
```

## User Account Menu

```
┌─────────────────────────────┐
│  👤 Account ▾               │
│  ┌───────────────────────┐  │
│  │ My Account            │  │
│  │ ─────────────────     │  │
│  │ 📅 My Bookings        │  │
│  │ ❤️ Favorites          │  │
│  │ ⚙️ Settings           │  │
│  │ ─────────────────     │  │
│  │ 🚪 Sign Out           │  │
│  └───────────────────────┘  │
└─────────────────────────────┘
```

## Mobile Layout (< 1024px)

### Closed State

```
┌─────────────────────────────────────────┐
│  [🚗 Hilton-Rides]      [🌙]  [☰]      │
│     Luxury Car Rental                   │
└─────────────────────────────────────────┘
```

### Open State

```
┌─────────────────────────────────────────┐
│  [🚗 Hilton-Rides]      [🌙]  [✕]      │
│     Luxury Car Rental                   │
├─────────────────────────────────────────┤
│                                         │
│  Home                                   │
│                                         │
│  Vehicles                          ▾    │
│    🚗 All Vehicles                      │
│    🚗 Sedans                            │
│    🚗 SUVs                              │
│    🚗 Limousines                        │
│    🛡️ Compare Vehicles                 │
│                                         │
│  Services                          ▾    │
│    👤 Chauffeur Service                 │
│    🛡️ Premium Insurance                │
│    🏆 Loyalty Program                   │
│                                         │
│  Contact                                │
│                                         │
│  ─────────────────────────────────      │
│  📞 +234 801 234 5678                   │
│  ✉️ info@hiltonrides.com                │
│  ─────────────────────────────────      │
│                                         │
│  [        Book Now        ]             │
│  [   👤 My Account   ]                  │
│                                         │
└─────────────────────────────────────────┘
```

## State Variations

### 1. At Top of Page (Transparent)

```
┌─────────────────────────────────────────────────────────────┐
│  [Logo]  Nav Links...                    Actions...         │
│  ↑ Transparent background                                   │
│  ↑ No border                                                │
│  ↑ No shadow                                                │
└─────────────────────────────────────────────────────────────┘
```

### 2. Scrolled (Glassmorphism)

```
┌─────────────────────────────────────────────────────────────┐
│  [Logo]  Nav Links...                    Actions...         │
│  ↑ Blurred background (backdrop-filter)                     │
│  ↑ Gold border bottom                                       │
│  ↑ Shadow effect                                            │
└─────────────────────────────────────────────────────────────┘
```

### 3. Active Link Highlight

```
Home  [Vehicles]  Services  Contact
      ↑ Gold color
      ↑ Gold background (10% opacity)
```

### 4. Hover State

```
Home  [Vehicles]  Services  Contact
      ↑ Gold color
      ↑ Gold background (10% opacity)
      ↑ Smooth transition
```

## Animation Sequences

### 1. Page Load

```
Frame 1: Navbar at y: -100 (above viewport)
Frame 2: Navbar slides down
Frame 3: Navbar at y: 0 (visible)
Duration: 0.5s
```

### 2. Logo Hover

```
Frame 1: Icon at 0° rotation, scale 1.0
Frame 2: Icon rotating
Frame 3: Icon at 360° rotation, scale 1.1
Duration: 0.6s
```

### 3. Mobile Menu Open

```
Frame 1: Menu height: 0, opacity: 0
Frame 2: Menu expanding
Frame 3: Menu height: auto, opacity: 1
Duration: 0.3s
```

### 4. Mobile Menu Items (Staggered)

```
Item 1: Delay 0.0s → Slide in from left
Item 2: Delay 0.1s → Slide in from left
Item 3: Delay 0.2s → Slide in from left
Item 4: Delay 0.3s → Slide in from left
```

### 5. Menu Icon Toggle

```
☰ → Rotate 90° → ✕
✕ → Rotate -90° → ☰
Duration: 0.2s
```

## Color States

### Light Mode

```
Background: rgba(255, 255, 255, 0.7) + blur
Text: #000000 (black)
Accent: #D4AF37 (gold)
Border: rgba(212, 175, 55, 0.2)
```

### Dark Mode

```
Background: rgba(0, 0, 0, 0.7) + blur
Text: #F5F0E1 (cream)
Accent: #D4AF37 (gold)
Border: rgba(212, 175, 55, 0.2)
```

## Interaction Patterns

### Desktop Navigation

```
1. Hover over "Vehicles"
   → Text turns gold
   → Background appears (gold 10%)

2. Click "Vehicles"
   → Dropdown opens below
   → Glassmorphism effect
   → Items with icons

3. Hover over dropdown item
   → Item background changes
   → Cursor: pointer

4. Click dropdown item
   → Navigate to page
   → Dropdown closes
```

### Mobile Navigation

```
1. Tap hamburger icon
   → Icon rotates to X
   → Menu slides down
   → Items animate in

2. Tap "Vehicles"
   → Chevron rotates 180°
   → Sub-items expand
   → Smooth height transition

3. Tap sub-item
   → Navigate to page
   → Menu closes
   → Icon rotates back
```

## Spacing & Sizing

### Desktop

```
Navbar Height: 80px (5rem)
Logo Size: 40px × 40px
Logo Text: 24px (2xl)
Nav Links: 14px (sm)
Padding: 16px horizontal
Gap between items: 4px
```

### Mobile

```
Navbar Height: 80px (5rem)
Touch Target: 44px × 44px minimum
Menu Item Height: 44px minimum
Padding: 16px horizontal
Gap between items: 8px
```

## Responsive Breakpoints

```
Mobile:    0px - 767px
  • Hamburger menu
  • Stacked layout
  • Full-width buttons

Tablet:    768px - 1023px
  • Hamburger menu
  • Larger touch targets
  • Optimized spacing

Desktop:   1024px+
  • Horizontal layout
  • Dropdown menus
  • All features visible
```

## Z-Index Layers

```
Layer 5: Dropdown Menus (z-50)
Layer 4: Mobile Menu (z-50)
Layer 3: Navbar (z-50)
Layer 2: Content (z-10)
Layer 1: Background (z-0)
```

## Accessibility Features

### Keyboard Navigation

```
Tab Order:
1. Logo
2. Home link
3. Vehicles dropdown trigger
4. Services dropdown trigger
5. Contact link
6. Phone link
7. Theme toggle
8. User menu trigger
9. Book Now button

Escape: Close dropdowns
Enter/Space: Activate buttons
Arrow Keys: Navigate dropdown items
```

### Screen Reader Announcements

```
"Main navigation"
"Hilton Rides home"
"Vehicles, button, has popup"
"Current page: Home"
"Menu, button, expanded"
"Menu, button, collapsed"
```

## Performance Metrics

### Target Metrics

```
First Paint: < 100ms
Time to Interactive: < 500ms
Animation FPS: 60fps
Bundle Size: < 50KB
```

### Optimization Techniques

```
✓ GPU-accelerated transforms
✓ Will-change hints
✓ Debounced scroll events
✓ Conditional rendering
✓ Code splitting
✓ Lazy loading
```

## Common Use Cases

### 1. Booking Flow

```
User clicks "Book Now"
→ Navigate to /vehicles
→ Navbar stays fixed at top
→ Active link updates to "Vehicles"
```

### 2. Account Access

```
User clicks User Menu
→ Dropdown opens
→ User clicks "My Bookings"
→ Navigate to /dashboard
→ Dropdown closes
```

### 3. Vehicle Search

```
User clicks "Vehicles"
→ Dropdown opens
→ User clicks "SUVs"
→ Navigate to /vehicles?type=suv
→ Dropdown closes
→ Filtered results show
```

### 4. Mobile Navigation

```
User taps hamburger
→ Menu slides down
→ User taps "Services"
→ Sub-menu expands
→ User taps "Chauffeur Service"
→ Navigate to page
→ Menu closes automatically
```

---

**Legend:**

- 🚗 = Car icon
- 👤 = User icon
- 🌙 = Theme toggle
- ☰ = Hamburger menu
- ✕ = Close icon
- ▾ = Dropdown indicator
- 📞 = Phone icon
- ✉️ = Email icon
- ❤️ = Heart icon
- 📅 = Calendar icon
- ⚙️ = Settings icon
- 🚪 = Logout icon
- 🛡️ = Shield icon
- 🏆 = Award icon
