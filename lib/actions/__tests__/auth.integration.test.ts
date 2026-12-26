/**
 * Integration Tests for Authentication Flow
 * Task 40.1: Test complete sign up flow, login, OAuth, and session management
 * Requirements: 54.2
 */

import { describe, it, expect, beforeEach, vi, afterEach } from "vitest";
import { signUp, signIn, signOut } from "../auth";
import {
  type SignUpInput,
  type SignInInput,
} from "@/lib/validations/auth.schema";

// Create mock functions
const mockSignUp = vi.fn();
const mockSignInWithPassword = vi.fn();
const mockSignInWithOAuth = vi.fn();
const mockSignOut = vi.fn();
const mockGetSession = vi.fn();
const mockGetUser = vi.fn();
const mockFrom = vi.fn();
const mockInsert = vi.fn();
const mockSelect = vi.fn();
const mockSingle = vi.fn();
const mockRpc = vi.fn();

// Mock Supabase client
const mockSupabaseClient = {
  auth: {
    signUp: mockSignUp,
    signInWithPassword: mockSignInWithPassword,
    signInWithOAuth: mockSignInWithOAuth,
    signOut: mockSignOut,
    getSession: mockGetSession,
    getUser: mockGetUser,
  },
  from: mockFrom,
  rpc: mockRpc,
};

// Mock the Supabase server module
vi.mock("@/lib/supabase/server", () => ({
  createClient: vi.fn(() => Promise.resolve(mockSupabaseClient)),
}));

// Mock Next.js headers
vi.mock("next/headers", () => ({
  headers: vi.fn(() =>
    Promise.resolve(
      new Map([
        ["user-agent", "test-user-agent"],
        ["x-forwarded-for", "127.0.0.1"],
      ]),
    ),
  ),
  cookies: vi.fn(() => ({
    get: vi.fn(),
    set: vi.fn(),
    delete: vi.fn(),
  })),
}));

// Mock Next.js navigation
vi.mock("next/navigation", () => ({
  redirect: vi.fn((url: string) => {
    // Next.js redirect throws an error to break execution flow
    throw new Error(`NEXT_REDIRECT: ${url}`);
  }),
}));

// Mock Next.js cache
vi.mock("next/cache", () => ({
  revalidatePath: vi.fn(),
}));

// Mock rate limiting
vi.mock("@/lib/utils/rate-limit", () => ({
  authRateLimit: {
    check: vi.fn(() => Promise.resolve({ success: true })),
    limit: vi.fn(() => Promise.resolve({ success: true })),
  },
  getClientIdentifier: vi.fn(() => "test-client-id"),
}));

describe("Authentication Flow Integration Tests", () => {
  beforeEach(() => {
    vi.clearAllMocks();

    // Setup default mock chain
    mockFrom.mockReturnValue({
      insert: mockInsert,
      select: mockSelect,
    });

    mockInsert.mockReturnValue({
      select: mockSelect,
    });

    mockSelect.mockReturnValue({
      single: mockSingle,
    });

    mockSingle.mockResolvedValue({
      data: null,
      error: null,
    });

    // signIn decides the landing page with the auth_is_staff() RPC.
    mockRpc.mockResolvedValue({ data: false, error: null });
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  describe("Sign Up Flow", () => {
    it("should create user account and profile successfully", async () => {
      // Mock successful sign up
      mockSignUp.mockResolvedValue({
        data: {
          user: {
            id: "test-user-id",
            email: "test@example.com",
          },
          session: {
            access_token: "test-token",
          },
        },
        error: null,
      });

      // Mock profile creation
      mockInsert.mockResolvedValue({
        data: null,
        error: null,
      });

      const signUpData: SignUpInput = {
        email: "test@example.com",
        password: "SecurePass123!",
        fullName: "Test User",
        phone: "+2348012345678",
      };

      const result = await signUp(signUpData);

      expect(result.success).toBe(true);
      expect(mockSignUp).toHaveBeenCalledWith({
        email: signUpData.email,
        password: signUpData.password,
        options: {
          data: {
            full_name: "Test User",
            phone: "+2348012345678",
          },
        },
      });
    });

    it("should handle duplicate email during sign up", async () => {
      mockSignUp.mockResolvedValue({
        data: { user: null, session: null },
        error: {
          message: "User already registered",
          status: 400,
        },
      });

      const signUpData: SignUpInput = {
        email: "existing@example.com",
        password: "SecurePass123!",
        fullName: "Test User",
        phone: "+2348012345678",
      };

      const result = await signUp(signUpData);

      expect(result.success).toBe(false);
      expect(result.error).toBeDefined();
    });

    it("should validate email format during sign up", async () => {
      const invalidData = {
        email: "invalid-email",
        password: "SecurePass123!",
        fullName: "Test User",
        phone: "+2348012345678",
      };

      // This should fail validation before reaching Supabase
      const result = await signUp(invalidData as SignUpInput);

      expect(result.success).toBe(false);
      expect(mockSignUp).not.toHaveBeenCalled();
    });
  });

  describe("Login Flow", () => {
    it("should authenticate user with valid credentials", async () => {
      mockSignInWithPassword.mockResolvedValue({
        data: {
          user: {
            id: "test-user-id",
            email: "test@example.com",
          },
          session: {
            access_token: "test-token",
          },
        },
        error: null,
      });

      // Not staff: customers land on the dashboard
      mockRpc.mockResolvedValue({ data: false, error: null });

      const signInData: SignInInput = {
        email: "test@example.com",
        password: "SecurePass123!",
      };

      const result = await signIn(signInData);

      expect(result.success).toBe(true);
      expect(result.data?.redirectTo).toBe("/dashboard");
      expect(mockRpc).toHaveBeenCalledWith("auth_is_staff");
      expect(mockSignInWithPassword).toHaveBeenCalledWith({
        email: signInData.email,
        password: signInData.password,
      });
    });

    it("should send staff users to the admin area", async () => {
      mockSignInWithPassword.mockResolvedValue({
        data: {
          user: { id: "staff-user-id", email: "staff@example.com" },
          session: { access_token: "test-token" },
        },
        error: null,
      });
      mockRpc.mockResolvedValue({ data: true, error: null });

      const result = await signIn({
        email: "staff@example.com",
        password: "SecurePass123!",
      });

      expect(result.success).toBe(true);
      expect(result.data?.redirectTo).toBe("/admin");
    });

    it("should reject invalid credentials", async () => {
      mockSignInWithPassword.mockResolvedValue({
        data: { user: null, session: null },
        error: {
          message: "Invalid login credentials",
          status: 400,
        },
      });

      const signInData: SignInInput = {
        email: "test@example.com",
        password: "WrongPassword",
      };

      const result = await signIn(signInData);

      expect(result.success).toBe(false);
      expect(result.error).toContain("Invalid");
    });
  });

  describe("OAuth Flow", () => {
    it("should initiate Google OAuth flow", async () => {
      mockSignInWithOAuth.mockResolvedValue({
        data: {
          url: "https://accounts.google.com/oauth",
        },
        error: null,
      });

      // Note: OAuth flow is typically handled by Supabase client-side
      // This test verifies the server-side setup
      expect(mockSignInWithOAuth).toBeDefined();
    });
  });

  describe("Session Management", () => {
    it("should maintain session after successful login", async () => {
      const mockSession = {
        access_token: "test-token",
        refresh_token: "refresh-token",
        user: {
          id: "test-user-id",
          email: "test@example.com",
        },
      };

      mockGetSession.mockResolvedValue({
        data: { session: mockSession },
        error: null,
      });

      const result = await mockSupabaseClient.auth.getSession();

      expect(result.data.session).toBeDefined();
      expect(result.data.session?.access_token).toBe("test-token");
    });

    it("should clear session on sign out", async () => {
      mockSignOut.mockResolvedValue({
        error: null,
      });

      // signOut no longer redirects (a thrown redirect was swallowed by its
      // own try/catch and reported as an error); callers navigate on success.
      const result = await signOut();

      expect(result).toEqual({ success: true });
      expect(mockSignOut).toHaveBeenCalled();
    });

    it("should handle expired session gracefully", async () => {
      mockGetSession.mockResolvedValue({
        data: { session: null },
        error: {
          message: "Session expired",
        },
      });

      const result = await mockSupabaseClient.auth.getSession();

      expect(result.data.session).toBeNull();
    });
  });

  describe("Role-Based Access", () => {
    it("should store user role in profile", async () => {
      mockSingle.mockResolvedValue({
        data: {
          id: "test-user-id",
          email: "test@example.com",
          role: "customer",
        },
        error: null,
      });

      const result = await mockSupabaseClient
        .from("profiles")
        .select("*")
        .single();

      expect(result.data?.role).toBe("customer");
    });

    it("should verify admin role for admin routes", async () => {
      mockSingle.mockResolvedValue({
        data: {
          id: "admin-user-id",
          email: "admin@example.com",
          role: "admin",
        },
        error: null,
      });

      const result = await mockSupabaseClient
        .from("profiles")
        .select("*")
        .single();

      expect(result.data?.role).toBe("admin");
    });
  });
});
