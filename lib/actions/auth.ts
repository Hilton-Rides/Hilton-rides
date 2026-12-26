/**
 * Authentication Server Actions
 *
 * Server-side actions for user authentication and session management.
 * Requirements: 1.1, 1.2, 1.3, 1.5, 53.1
 */

"use server";

import { linkGuestBookingsToUser } from "@/lib/guest/link";
import { revalidatePath } from "next/cache";
import { headers } from "next/headers";
import { createClient } from "@/lib/supabase/server";
import {
  SignUpSchema,
  SignInSchema,
  OTPSchema,
  type SignUpInput,
  type SignInInput,
  type OTPInput,
} from "@/lib/validations/auth.schema";
import { authRateLimit, getClientIdentifier } from "@/lib/utils/rate-limit";

/**
 * Action result type for consistent error handling
 */
type ActionResult<T = void> = {
  success: boolean;
  error?: string;
  data?: T;
};

/**
 * Sign Up Action
 * Creates a new user account with email/password and profile
 * Requirements: 1.1, 1.5
 */
export async function signUp(
  input: SignUpInput,
): Promise<ActionResult<{ userId: string }>> {
  try {
    // Validate input
    const validatedData = SignUpSchema.parse(input);

    const supabase = await createClient();

    // Create auth user
    const { data: authData, error: authError } = await supabase.auth.signUp({
      email: validatedData.email,
      password: validatedData.password,
      options: {
        data: {
          full_name: validatedData.fullName,
          phone: validatedData.phone || null,
        },
      },
    });

    if (authError) {
      return {
        success: false,
        error: authError.message,
      };
    }

    if (!authData.user) {
      return {
        success: false,
        error: "Failed to create user account",
      };
    }

    // Create profile record
    const { error: profileError } = await supabase.from("profiles").insert({
      id: authData.user.id,
      email: validatedData.email,
      full_name: validatedData.fullName,
      phone: validatedData.phone || null,
      role: "customer",
      loyalty_points: 0,
      loyalty_tier: "bronze",
      preferences: {},
    } as any);

    if (profileError) {
      return {
        success: false,
        error: "Failed to create user profile",
      };
    }

    return {
      success: true,
      data: { userId: authData.user.id },
    };
  } catch (error) {
    if (error instanceof Error) {
      return {
        success: false,
        error: error.message,
      };
    }
    return {
      success: false,
      error: "An unexpected error occurred",
    };
  }
}

/**
 * Sign In Action
 * Authenticates user with email/password and creates session
 * Requirements: 1.1, 1.5, 53.1
 */
export async function signIn(
  input: SignInInput,
): Promise<ActionResult<{ redirectTo: string }>> {
  try {
    // Rate limiting: 5 attempts per 15 minutes
    const headersList = await headers();
    const request = new Request("http://localhost", { headers: headersList });
    const identifier = getClientIdentifier(request);

    const { success: rateLimitSuccess } = await authRateLimit.limit(identifier);

    if (!rateLimitSuccess) {
      return {
        success: false,
        error: "Too many login attempts. Please try again in 15 minutes.",
      };
    }

    // Validate input
    const validatedData = SignInSchema.parse(input);

    const supabase = await createClient();

    // Sign in with Supabase
    const { data, error } = await supabase.auth.signInWithPassword({
      email: validatedData.email,
      password: validatedData.password,
    });

    if (error) {
      return {
        success: false,
        error: error.message,
      };
    }

    if (!data.user) {
      return {
        success: false,
        error: "Authentication failed",
      };
    }

    // 21.7: attach guest bookings with the same verified email (idempotent;
    // does nothing until the email is verified).
    await linkGuestBookingsToUser(data.user.id);

    // Staff (any non-customer role) land on the admin area; the redirect is
    // only a convenience, access is enforced server-side per permission.
    const { data: isStaff } = await (supabase as any).rpc("auth_is_staff");

    const redirectTo = isStaff === true ? "/admin" : "/dashboard";

    revalidatePath("/", "layout");

    return {
      success: true,
      data: { redirectTo },
    };
  } catch (error) {
    if (error instanceof Error) {
      return {
        success: false,
        error: error.message,
      };
    }
    return {
      success: false,
      error: "An unexpected error occurred",
    };
  }
}

/**
 * Sign In with OTP Action
 * Sends OTP to phone number for authentication
 * Requirements: 1.2
 */
export async function signInWithOTP(
  input: OTPInput,
): Promise<ActionResult<{ message: string }>> {
  try {
    // Validate input
    const validatedData = OTPSchema.parse(input);

    const supabase = await createClient();

    if (validatedData.otp) {
      // Verify OTP
      const { data, error } = await supabase.auth.verifyOtp({
        phone: validatedData.phone,
        token: validatedData.otp,
        type: "sms",
      });

      if (error) {
        return {
          success: false,
          error: error.message,
        };
      }

      if (!data.user) {
        return {
          success: false,
          error: "OTP verification failed",
        };
      }

      revalidatePath("/", "layout");

      return {
        success: true,
        data: { message: "Successfully authenticated" },
      };
    } else {
      // Send OTP
      const { error } = await supabase.auth.signInWithOtp({
        phone: validatedData.phone,
      });

      if (error) {
        return {
          success: false,
          error: error.message,
        };
      }

      return {
        success: true,
        data: { message: "OTP sent to your phone" },
      };
    }
  } catch (error) {
    if (error instanceof Error) {
      return {
        success: false,
        error: error.message,
      };
    }
    return {
      success: false,
      error: "An unexpected error occurred",
    };
  }
}

/**
 * Sign In with Google Action
 * Initiates Google OAuth authentication flow
 * Requirements: 1.3
 */
export async function signInWithGoogle(
  redirectTo?: string,
): Promise<ActionResult<{ url: string }>> {
  try {
    const supabase = await createClient();

    const { data, error } = await supabase.auth.signInWithOAuth({
      provider: "google",
      options: {
        redirectTo: `${process.env.NEXT_PUBLIC_SITE_URL}/auth/callback${redirectTo ? `?redirectTo=${encodeURIComponent(redirectTo)}` : ""}`,
      },
    });

    if (error) {
      return {
        success: false,
        error: error.message,
      };
    }

    if (!data.url) {
      return {
        success: false,
        error: "Failed to generate OAuth URL",
      };
    }

    return {
      success: true,
      data: { url: data.url },
    };
  } catch (error) {
    if (error instanceof Error) {
      return {
        success: false,
        error: error.message,
      };
    }
    return {
      success: false,
      error: "An unexpected error occurred",
    };
  }
}

/**
 * Sign Out Action
 * Clears the user session. Callers navigate home on success (the navbar
 * does `router.push("/")` then `router.refresh()`).
 * Requirements: 1.5, 8.5
 */
export async function signOut(): Promise<ActionResult> {
  try {
    const supabase = await createClient();

    const { error } = await supabase.auth.signOut();

    if (error) {
      return {
        success: false,
        error: error.message,
      };
    }

    revalidatePath("/", "layout");
    // No server-side redirect: `redirect()` throws NEXT_REDIRECT, which this
    // try/catch turned into `{ success: false, error: "NEXT_REDIRECT" }` even
    // though the session had been ended. Callers navigate on success.
    return { success: true };
  } catch (error) {
    if (error instanceof Error) {
      return {
        success: false,
        error: error.message,
      };
    }
    return {
      success: false,
      error: "An unexpected error occurred",
    };
  }
}
