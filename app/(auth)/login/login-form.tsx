"use client";

import { useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { SignInSchema, type SignInInput } from "@/lib/validations/auth.schema";
import { signIn, signInWithGoogle } from "@/lib/actions/auth";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import Link from "next/link";

export interface LoginFormProps {
  /**
   * Validated same-site return path from `?redirectTo=`, or null. When set,
   * it wins over the role-based default the sign-in action returns.
   */
  redirectTo: string | null;
}

/**
 * Login form island
 * Requirements: 1.9, 38.1, 38.2, 38.3; premium-redesign 18.3 (return path)
 */
export function LoginForm({ redirectTo }: LoginFormProps) {
  const router = useRouter();
  const [isLoading, setIsLoading] = useState(false);
  const [isGoogleLoading, setIsGoogleLoading] = useState(false);

  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<SignInInput>({
    resolver: zodResolver(SignInSchema),
  });

  const onSubmit = async (data: SignInInput) => {
    setIsLoading(true);
    try {
      const result = await signIn(data);

      if (!result.success) {
        toast.error(result.error || "Failed to sign in");
        return;
      }

      toast.success("Successfully signed in!");
      router.push(redirectTo ?? result.data?.redirectTo ?? "/dashboard");
    } catch (error) {
      toast.error("An unexpected error occurred");
    } finally {
      setIsLoading(false);
    }
  };

  const handleGoogleSignIn = async () => {
    setIsGoogleLoading(true);
    try {
      const result = await signInWithGoogle(redirectTo ?? "/dashboard");

      if (!result.success) {
        toast.error(result.error || "Failed to sign in with Google");
        return;
      }

      if (result.data?.url) {
        window.location.href = result.data.url;
      }
    } catch (error) {
      toast.error("An unexpected error occurred");
      setIsGoogleLoading(false);
    }
  };

  return (
    <div className="rounded-xl border border-border bg-surface-raised p-6 shadow-lg sm:p-8">
      <div className="mb-6 text-center">
        <h1 className="mb-2 font-display text-3xl font-bold text-text-primary">
          Welcome Back
        </h1>
        <p className="text-sm text-text-muted">
          Sign in to your Hilton-Rides account
        </p>
      </div>

      <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
        <div className="space-y-2">
          <Label htmlFor="email">Email</Label>
          <Input
            id="email"
            type="email"
            placeholder="your@email.com"
            {...register("email")}
            disabled={isLoading}
            error={errors.email?.message}
          />
        </div>

        <div className="space-y-2">
          <Label htmlFor="password">Password</Label>
          <Input
            id="password"
            type="password"
            placeholder="••••••••"
            {...register("password")}
            disabled={isLoading}
            error={errors.password?.message}
          />
        </div>

        <Button type="submit" className="h-11 w-full" disabled={isLoading}>
          {isLoading ? "Signing in..." : "Sign In"}
        </Button>
      </form>

      <div className="mt-6">
        <div className="relative">
          <div className="absolute inset-0 flex items-center">
            <span className="w-full border-t border-border" />
          </div>
          <div className="relative flex justify-center text-xs uppercase">
            <span className="bg-surface-raised px-2 text-text-muted">
              Or continue with
            </span>
          </div>
        </div>

        <Button
          type="button"
          variant="outline"
          className="mt-4 h-11 w-full"
          onClick={handleGoogleSignIn}
          disabled={isGoogleLoading}
        >
          {isGoogleLoading ? "Connecting..." : "Sign in with Google"}
        </Button>
      </div>

      <p className="mt-6 text-center text-sm text-text-muted">
        Don&apos;t have an account?{" "}
        <Link
          href="/register"
          className="font-medium text-accent-blue underline-offset-4 hover:underline"
        >
          Sign up
        </Link>
      </p>
    </div>
  );
}
