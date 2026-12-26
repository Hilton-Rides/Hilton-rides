# Hilton-Rides - Luxury Car Rental Platform

Premium luxury car rental platform exclusively for Transcorp Hilton Hotel Abuja guests and business service users.

## Tech Stack

- **Frontend**: Next.js 15, React 19, TypeScript, Tailwind CSS v4
- **Backend**: Supabase (PostgreSQL, Auth, Realtime, Storage)
- **State Management**: Zustand, TanStack Query v5
- **UI Components**: shadcn/ui, Framer Motion, Sonner
- **Payments**: Paystack, Flutterwave

## Getting Started

### Prerequisites

- Node.js 20+ installed
- A Supabase account and project

### Setup Instructions

1. **Install dependencies**:

   ```bash
   npm install
   ```

2. **Set up Supabase**:
   - Go to [supabase.com](https://supabase.com) and create a new project
   - Copy your project URL and anon key
   - Update `.env.local` with your Supabase credentials:
     ```
     NEXT_PUBLIC_SUPABASE_URL=your_supabase_project_url
     NEXT_PUBLIC_SUPABASE_ANON_KEY=your_supabase_anon_key
     SUPABASE_SERVICE_ROLE_KEY=your_supabase_service_role_key
     ```

3. **Configure payment providers** (optional for now):
   - Update `.env.local` with your payment provider keys when ready

4. **Run the development server**:

   ```bash
   npm run dev
   ```

5. **Open your browser**:
   - Navigate to [http://localhost:3000](http://localhost:3000)

## Project Structure

```
hilton-rides/
├── app/                    # Next.js App Router
│   ├── (auth)/            # Authentication routes
│   ├── (customer)/        # Customer-facing routes
│   ├── (admin)/           # Admin panel routes
│   └── layout.tsx         # Root layout with providers
├── components/
│   ├── ui/                # shadcn/ui components
│   ├── customer/          # Customer components
│   ├── admin/             # Admin components
│   ├── shared/            # Shared components
│   └── providers/         # Context providers
├── lib/
│   ├── supabase/          # Supabase client utilities
│   ├── actions/           # Server Actions
│   ├── services/          # Service layer
│   ├── hooks/             # Custom React hooks
│   ├── stores/            # Zustand stores
│   ├── validations/       # Zod schemas
│   └── utils/             # Utility functions
├── types/                 # TypeScript types
└── emails/                # React Email templates
```

## Design System

### Color Palette

- **Black**: `#000000` - Primary text and backgrounds
- **Gold**: `#D4AF37` - Accent color for luxury feel
- **Cream**: `#F5F0E1` - Background and secondary elements

### Glassmorphism

The platform uses glassmorphism design for a modern, elegant look:

- `.glass` - Light glassmorphism effect
- `.glass-dark` - Dark glassmorphism effect

## Next Steps

1. Complete database schema setup (Task 2)
2. Implement authentication system (Task 3)
3. Build vehicle management features (Task 5)
4. Integrate payment providers (Task 11)

## Documentation

- [Requirements Document](.kiro/specs/hilton-rides/requirements.md)
- [Design Document](.kiro/specs/hilton-rides/design.md)
- [Implementation Tasks](.kiro/specs/hilton-rides/tasks.md)

## License

Proprietary - Transcorp Hilton Hotel Abuja
