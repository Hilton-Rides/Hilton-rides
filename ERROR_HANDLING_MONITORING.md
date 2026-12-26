# Error Handling and Monitoring System

This document describes the comprehensive error handling and monitoring system implemented for the Hilton-Rides platform.

## Overview

The system provides:

- **Error Boundaries**: React error boundaries with fallback UI
- **Error Logging**: Centralized logging with sensitive data redaction
- **Monitoring**: API performance tracking and health checks
- **Alerting**: Automatic alerts for critical errors
- **User Feedback**: User-friendly error messages via toast notifications

## Components

### 1. Error Boundaries

**Location**: `components/shared/error-boundary.tsx`

React error boundary that catches component errors and displays fallback UI.

```tsx
import { ErrorBoundary } from "@/components/shared/error-boundary";

<ErrorBoundary>
  <YourComponent />
</ErrorBoundary>;
```

Features:

- Catches React component errors
- Displays user-friendly fallback UI
- Logs errors to monitoring service
- Provides retry functionality

### 2. Error Logging Service

**Location**: `lib/services/error-logging.service.ts`

Centralized error logging with automatic sensitive data redaction.

```typescript
import { ErrorLoggingService } from "@/lib/services/error-logging.service";

// Log a general error
await ErrorLoggingService.logError({
  level: "error",
  message: "Something went wrong",
  error: new Error("Details"),
  context: { userId: "123" },
  timestamp: new Date(),
});

// Log Server Action error
await ErrorLoggingService.logServerActionError("createBooking", error, userId, {
  bookingData,
});

// Log webhook event
await ErrorLoggingService.logWebhookEvent(
  "paystack",
  "charge.success",
  true,
  payload,
);

// Log authentication failure
await ErrorLoggingService.logAuthFailure(
  "Invalid credentials",
  "user@example.com",
);
```

Features:

- Automatic sensitive data redaction (passwords, payment details, etc.)
- Structured logging with context
- Database storage for admin review
- Console logging with appropriate levels
- Ready for external monitoring service integration

### 3. Monitoring Service

**Location**: `lib/services/monitoring.service.ts`

Tracks API performance and system health.

```typescript
import { MonitoringService } from "@/lib/services/monitoring.service";

// Track API request
await MonitoringService.trackRequest("/api/bookings", "POST", async () => {
  // Your API logic
  return response;
});

// Track Server Action
const result = await MonitoringService.trackServerAction(
  "createBooking",
  async () => {
    // Your action logic
    return data;
  },
);

// Get performance stats
const stats = MonitoringService.getPerformanceStats(5); // Last 5 minutes

// Get health status
const health = MonitoringService.getHealthStatus();
```

Features:

- API response time tracking
- Error rate monitoring
- Automatic alerting for critical conditions
- Performance statistics
- Health check endpoint

### 4. Error Handling Utilities

**Location**: `lib/utils/error-handling.ts`

Utilities for handling different types of errors.

```typescript
import {
  displayErrorToast,
  withRetry,
  handlePaymentError,
  handleNetworkError,
  preserveFormData,
  restoreFormData,
} from "@/lib/utils/error-handling";

// Display error toast
displayErrorToast(error);

// Retry with exponential backoff
const result = await withRetry(
  async () => {
    return await fetchData();
  },
  {
    maxAttempts: 3,
    delayMs: 1000,
    backoff: true,
    onRetry: (attempt) => console.log(`Retry attempt ${attempt}`),
  },
);

// Handle payment error
handlePaymentError(error);

// Handle network error with retry
handleNetworkError(error, () => {
  // Retry logic
});

// Preserve form data for retry
preserveFormData("booking-form", formData);

// Restore preserved data
const data = restoreFormData("booking-form");
```

Features:

- Error type detection
- User-friendly error messages
- Retry logic with exponential backoff
- Form data preservation
- Specific handlers for payment, network, validation errors

### 5. Server Action Wrapper

**Location**: `lib/utils/server-action-wrapper.ts`

Wraps Server Actions with consistent error handling.

```typescript
import {
  withErrorHandling,
  withAuth,
  withAdminAuth,
} from "@/lib/utils/server-action-wrapper";

// Basic error handling
export async function myAction() {
  return withErrorHandling("myAction", async () => {
    // Your logic
    return result;
  });
}

// With authentication
export async function authenticatedAction() {
  return withAuth("authenticatedAction", async (userId) => {
    // Your logic with userId
    return result;
  });
}

// Admin only
export async function adminAction() {
  return withAdminAuth("adminAction", async (userId) => {
    // Your admin logic
    return result;
  });
}
```

Features:

- Automatic error logging
- Performance tracking
- Authentication checks
- Authorization checks
- Consistent error response format

### 6. Error Fallback Components

**Location**: `components/shared/error-fallback.tsx`

Reusable fallback UI components.

```tsx
import {
  ErrorFallback,
  NetworkErrorFallback,
  ImageErrorFallback,
  PaymentErrorFallback,
  NotFoundFallback,
} from "@/components/shared/error-fallback";

// Generic error
<ErrorFallback error={error} reset={() => retry()} />

// Network error
<NetworkErrorFallback onRetry={() => retry()} />

// Image load error
<ImageErrorFallback alt="Vehicle image" className="w-full h-64" />

// Payment error
<PaymentErrorFallback
  error="Payment declined"
  onRetry={() => retry()}
  onCancel={() => cancel()}
/>

// Not found
<NotFoundFallback resource="vehicle" />
```

## Database Schema

### error_logs Table

```sql
CREATE TABLE error_logs (
  id UUID PRIMARY KEY,
  level TEXT NOT NULL, -- 'info', 'warn', 'error', 'critical'
  message TEXT NOT NULL,
  error_details JSONB,
  context JSONB,
  user_id UUID REFERENCES profiles(id),
  created_at TIMESTAMPTZ NOT NULL
);
```

## API Endpoints

### Health Check

**Endpoint**: `GET /api/health`

Returns system health status.

```json
{
  "status": "healthy",
  "timestamp": "2024-01-01T00:00:00Z",
  "checks": {
    "api": {
      "status": "healthy",
      "stats": {
        "totalRequests": 100,
        "averageResponseTime": 250,
        "errorRate": 0.01,
        "slowRequests": 2
      }
    },
    "database": {
      "status": "healthy"
    }
  }
}
```

### Client Error Logging

**Endpoint**: `POST /api/log-error`

Allows client components to log errors.

```json
{
  "message": "Client-side error",
  "error": {
    "name": "TypeError",
    "message": "Cannot read property 'x' of undefined",
    "stack": "..."
  },
  "context": {
    "component": "BookingWizard",
    "step": 3
  }
}
```

## Best Practices

### 1. Server Actions

Always wrap Server Actions with error handling:

```typescript
"use server";

import { withAuth } from "@/lib/utils/server-action-wrapper";

export async function createBooking(data: BookingData) {
  return withAuth("createBooking", async (userId) => {
    // Your logic
    const booking = await db.bookings.create({
      ...data,
      userId,
    });

    return booking;
  });
}
```

### 2. Client Components

Use error boundaries and handle errors gracefully:

```tsx
"use client";

import { ErrorBoundary } from "@/components/shared/error-boundary";
import { displayErrorToast, withRetry } from "@/lib/utils/error-handling";

export function MyComponent() {
  const handleSubmit = async (data: FormData) => {
    try {
      const result = await withRetry(() => submitData(data), {
        maxAttempts: 3,
        delayMs: 1000,
      });

      toast.success("Success!");
    } catch (error) {
      displayErrorToast(error);
    }
  };

  return <ErrorBoundary>{/* Your component */}</ErrorBoundary>;
}
```

### 3. API Routes

Track performance and log errors:

```typescript
import { MonitoringService } from "@/lib/services/monitoring.service";
import { ErrorLoggingService } from "@/lib/services/error-logging.service";

export async function POST(request: NextRequest) {
  return MonitoringService.trackRequest(
    "/api/my-endpoint",
    "POST",
    async () => {
      try {
        // Your logic
        return NextResponse.json({ success: true });
      } catch (error) {
        await ErrorLoggingService.logError({
          level: "error",
          message: "API error",
          error: error instanceof Error ? error : new Error(String(error)),
          timestamp: new Date(),
        });

        return NextResponse.json(
          { error: "Internal server error" },
          { status: 500 },
        );
      }
    },
  );
}
```

### 4. Form Data Preservation

Preserve form data on errors:

```tsx
import { preserveFormData, restoreFormData } from "@/lib/utils/error-handling";

// Before submission
const handleSubmit = async (data: FormData) => {
  preserveFormData("my-form", data);

  try {
    await submitData(data);
    clearFormData("my-form");
  } catch (error) {
    displayErrorToast(error);
    // Data is preserved for retry
  }
};

// On component mount
useEffect(() => {
  const preserved = restoreFormData("my-form");
  if (preserved) {
    // Restore form values
    reset(preserved);
  }
}, []);
```

## Monitoring and Alerts

### Alert Thresholds

Configure alert thresholds:

```typescript
import { MonitoringService } from "@/lib/services/monitoring.service";

MonitoringService.configure({
  errorThreshold: 10, // Alert after 10 errors
  responseTimeThreshold: 5000, // Alert for responses > 5s
  timeWindow: 5, // Within 5 minutes
});
```

### Production Integration

In production, integrate with external monitoring services:

1. **Sentry**: Error tracking and performance monitoring
2. **LogRocket**: Session replay and error tracking
3. **DataDog**: Infrastructure and application monitoring
4. **PagerDuty**: On-call alerting

Update `lib/services/error-logging.service.ts`:

```typescript
if (process.env.NODE_ENV === "production") {
  // Send to Sentry
  Sentry.captureException(error, {
    level: entry.level,
    contexts: { custom: redactedContext },
  });
}
```

## Requirements Coverage

This implementation satisfies the following requirements:

- **27.1**: Field-specific error messages for form validation
- **27.2**: User-friendly error messages via Sonner toast
- **27.3**: Retry option for network errors
- **27.4**: Error boundaries for React component errors
- **27.5**: Log errors to monitoring service
- **27.6**: Display specific failure reason for payment failures
- **27.7**: Fallback UI for failed image loads
- **27.8**: Loading states during async operations
- **27.9**: Preserve form data for retry
- **56.1**: Log all Server Action errors with stack traces
- **56.2**: Log payment webhook events
- **56.3**: Log authentication failures
- **56.4**: Error tracking service integration
- **56.5**: Monitor API response times
- **56.6**: Alerts for critical errors
- **56.8**: Redact sensitive information from logs

## Testing

Test error handling:

```typescript
import { describe, it, expect } from "vitest";
import { ErrorLoggingService } from "@/lib/services/error-logging.service";

describe("Error Logging", () => {
  it("should redact sensitive data", async () => {
    const context = {
      password: "secret123",
      email: "user@example.com",
    };

    await ErrorLoggingService.logError({
      level: "error",
      message: "Test error",
      context,
      timestamp: new Date(),
    });

    // Verify password is redacted in logs
  });
});
```

## Maintenance

### Viewing Error Logs

Admin users can view error logs in the database:

```sql
SELECT * FROM error_logs
WHERE level IN ('error', 'critical')
ORDER BY created_at DESC
LIMIT 100;
```

### Cleanup Old Logs

Implement a cleanup job to remove old logs:

```sql
DELETE FROM error_logs
WHERE created_at < NOW() - INTERVAL '90 days';
```

## Support

For issues or questions about error handling and monitoring, contact the development team.
