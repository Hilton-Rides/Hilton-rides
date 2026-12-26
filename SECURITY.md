# Security Hardening Documentation

This document outlines the security measures implemented in the Hilton-Rides platform.

## Overview

The platform implements comprehensive security hardening measures to protect against common web vulnerabilities and abuse. All security implementations follow OWASP best practices and industry standards.

## Implemented Security Measures

### 1. Rate Limiting (Requirements: 53.1, 53.2, 53.3, 53.4)

Rate limiting is implemented to prevent abuse and excessive API usage:

#### Authentication Endpoints

- **Limit**: 5 attempts per 15 minutes
- **Scope**: Per IP address
- **Response**: 429 status code with `Retry-After` header
- **Implementation**: `lib/utils/rate-limit.ts` - `authRateLimit`

#### Booking Creation

- **Limit**: 3 bookings per hour
- **Scope**: Per user ID
- **Response**: 429 status code with `Retry-After` header
- **Implementation**: `lib/utils/rate-limit.ts` - `bookingRateLimit`

#### Email Sending

- **Limit**: 10 emails per hour
- **Scope**: Per user ID or email address
- **Response**: Silent failure with logging
- **Implementation**: `lib/utils/rate-limit.ts` - `emailRateLimit`

#### Configuration

Rate limiting uses Upstash Redis for distributed rate limiting in production. If Redis is not configured, it falls back to an in-memory implementation suitable for development.

**Environment Variables:**

```env
UPSTASH_REDIS_REST_URL=your_upstash_redis_rest_url
UPSTASH_REDIS_REST_TOKEN=your_upstash_redis_rest_token
```

**Note**: The in-memory fallback is not suitable for production with multiple server instances.

### 2. XSS Sanitization (Requirement: 26.6)

All user-generated content is sanitized to prevent Cross-Site Scripting (XSS) attacks:

#### Sanitized Content Types

- **Review Comments**: Basic formatting allowed (bold, italic, line breaks)
- **Support Ticket Descriptions**: Extended formatting (lists, paragraphs)
- **All Other User Inputs**: Plain text only (HTML stripped)

#### Implementation

- **Library**: `isomorphic-dompurify`
- **Location**: `lib/utils/sanitize.ts`
- **Functions**:
  - `sanitizeReviewComment()` - For review comments
  - `sanitizeSupportTicket()` - For support tickets
  - `sanitizeText()` - For plain text inputs
  - `escapeHtml()` - For HTML escaping

#### Usage in Server Actions

- `lib/actions/reviews.ts` - Review submission
- `lib/actions/support.ts` - Support ticket creation

### 3. CSRF Protection (Requirement: 26.9)

Cross-Site Request Forgery (CSRF) protection is implemented at multiple levels:

#### Next.js Server Actions

- **Built-in Protection**: Next.js 15 Server Actions have built-in CSRF protection
- **Token Validation**: Automatic token validation for all POST requests

#### Origin Validation

- **Implementation**: `middleware.ts`
- **Validation**: All state-changing requests (POST, PUT, DELETE, PATCH) validate the `Origin` header
- **Response**: 403 Forbidden for mismatched origins

#### Same-Site Cookies

- **Configuration**: Supabase session cookies use `SameSite=Lax`
- **Protection**: Prevents CSRF attacks via cookie-based authentication

### 4. Security Headers (Requirement: 26.7)

Comprehensive security headers are configured in `next.config.ts`:

#### Content-Security-Policy (CSP)

```
default-src 'self'
script-src 'self' 'unsafe-eval' 'unsafe-inline' https://maps.googleapis.com
style-src 'self' 'unsafe-inline' https://fonts.googleapis.com
img-src 'self' data: https: blob:
font-src 'self' data: https://fonts.gstatic.com
connect-src 'self' https://*.supabase.co https://maps.googleapis.com wss://*.supabase.co
frame-src 'self' https://www.google.com https://checkout.paystack.com https://checkout.flutterwave.com
object-src 'none'
base-uri 'self'
form-action 'self'
frame-ancestors 'none'
upgrade-insecure-requests
```

#### X-Frame-Options

- **Value**: `DENY`
- **Purpose**: Prevents clickjacking attacks

#### X-Content-Type-Options

- **Value**: `nosniff`
- **Purpose**: Prevents MIME type sniffing

#### X-XSS-Protection

- **Value**: `1; mode=block`
- **Purpose**: Enables browser XSS filtering

#### Referrer-Policy

- **Value**: `strict-origin-when-cross-origin`
- **Purpose**: Controls referrer information

#### Permissions-Policy

- **Value**: `camera=(), microphone=(), geolocation=(self)`
- **Purpose**: Restricts browser features

### 5. Input Validation (Requirement: 26.5)

All inputs are validated using Zod schemas before processing:

#### Validation Schemas

- **Authentication**: `lib/validations/auth.schema.ts`
- **Bookings**: `lib/validations/booking.schema.ts`
- **Vehicles**: `lib/validations/vehicle.schema.ts`
- **Reviews**: `lib/validations/review.schema.ts`
- **General**: `lib/utils/input-validation.ts`

#### File Upload Validation

- **Max Size**: 5MB per file
- **Allowed Types**: JPEG, PNG, WebP
- **Max Files**: 10 files per upload
- **Implementation**: `lib/utils/input-validation.ts`

#### SQL Injection Prevention

- **Method**: Parameterized queries via Supabase client
- **Protection**: All database queries use Supabase's built-in SQL injection prevention
- **No Raw SQL**: Direct SQL queries are avoided

### 6. Authentication Security

#### Password Requirements

- Minimum 8 characters
- Enforced by Supabase Auth

#### Session Management

- **Method**: Supabase SSR with secure cookies
- **Expiration**: Configurable in Supabase dashboard
- **Refresh**: Automatic token refresh

#### Multi-Factor Authentication

- **Support**: Phone OTP via Supabase Auth
- **Implementation**: `lib/actions/auth.ts`

### 7. Row Level Security (RLS)

Database-level security implemented in Supabase:

#### Customer Access

- Users can only view/modify their own data
- Bookings, reviews, support tickets restricted by user ID

#### Admin Access

- Full access to all data when role = 'admin'
- Role verification in middleware and RLS policies

#### Public Access

- Vehicle listings and reviews are publicly readable
- Write operations require authentication

### 8. Additional Security Measures

#### Secure Headers

- `poweredByHeader: false` - Hides Next.js version
- `X-Powered-By` header removed

#### HTTPS Enforcement

- `upgrade-insecure-requests` in CSP
- Production deployment requires HTTPS

#### Error Handling

- Generic error messages to users
- Detailed errors logged server-side only
- No stack traces exposed to clients

#### Logging

- Failed authentication attempts logged
- Rate limit violations logged
- Security events tracked in activity log

## Testing Security Measures

### Rate Limiting Tests

```bash
# Test authentication rate limiting
for i in {1..6}; do curl -X POST http://localhost:3000/api/auth/login; done

# Test booking rate limiting
for i in {1..4}; do curl -X POST http://localhost:3000/api/bookings; done
```

### XSS Prevention Tests

```javascript
// Test XSS sanitization
const maliciousInput = '<script>alert("XSS")</script>';
// Should be sanitized to plain text or safe HTML
```

### CSRF Protection Tests

```bash
# Test CSRF protection
curl -X POST http://localhost:3000/api/bookings \
  -H "Origin: https://malicious-site.com"
# Should return 403 Forbidden
```

## Security Best Practices for Developers

### 1. Always Validate Inputs

```typescript
// ✅ Good
const result = schema.safeParse(input);
if (!result.success) {
  return { error: result.error };
}

// ❌ Bad
const data = input; // No validation
```

### 2. Sanitize User Content

```typescript
// ✅ Good
const sanitized = sanitizeReviewComment(userInput);

// ❌ Bad
const comment = userInput; // No sanitization
```

### 3. Use Server Actions

```typescript
// ✅ Good
"use server";
export async function createBooking(data) {
  // Server-side validation and processing
}

// ❌ Bad
// Client-side only processing
```

### 4. Check Authentication

```typescript
// ✅ Good
const {
  data: { user },
} = await supabase.auth.getUser();
if (!user) {
  return { error: "Authentication required" };
}

// ❌ Bad
// No authentication check
```

### 5. Apply Rate Limiting

```typescript
// ✅ Good
const { success } = await rateLimit.limit(identifier);
if (!success) {
  return { error: "Rate limit exceeded" };
}

// ❌ Bad
// No rate limiting
```

## Security Incident Response

### Reporting Security Issues

- **Email**: security@hiltonrides.com
- **Response Time**: 24 hours
- **Disclosure**: Responsible disclosure policy

### Incident Response Plan

1. **Detection**: Monitor logs and alerts
2. **Assessment**: Evaluate severity and impact
3. **Containment**: Isolate affected systems
4. **Remediation**: Apply fixes and patches
5. **Recovery**: Restore normal operations
6. **Review**: Post-incident analysis

## Compliance

### Data Protection

- GDPR compliance for EU users
- Data encryption at rest (Supabase)
- Data encryption in transit (HTTPS)

### PCI DSS

- No card data stored locally
- Payment processing via certified providers (Paystack, Flutterwave)

### Audit Logging

- All admin actions logged
- Activity log retention: 1 year minimum
- Immutable audit trail

## Security Checklist

- [x] Rate limiting implemented
- [x] XSS sanitization implemented
- [x] CSRF protection enabled
- [x] Security headers configured
- [x] Input validation with Zod
- [x] File upload validation
- [x] SQL injection prevention
- [x] Authentication security
- [x] Row Level Security (RLS)
- [x] HTTPS enforcement
- [x] Error handling
- [x] Audit logging

## Maintenance

### Regular Security Tasks

- [ ] Review and update dependencies monthly
- [ ] Audit security logs weekly
- [ ] Test rate limiting quarterly
- [ ] Review CSP policy quarterly
- [ ] Update security documentation as needed

### Security Updates

- Monitor security advisories for dependencies
- Apply critical patches within 24 hours
- Test security updates in staging first
- Document all security changes

## Resources

- [OWASP Top 10](https://owasp.org/www-project-top-ten/)
- [Next.js Security](https://nextjs.org/docs/app/building-your-application/configuring/security)
- [Supabase Security](https://supabase.com/docs/guides/platform/security)
- [Upstash Rate Limiting](https://upstash.com/docs/redis/features/ratelimiting)
