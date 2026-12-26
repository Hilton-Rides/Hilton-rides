"use client";

/**
 * Profile Tab Component
 *
 * Profile management form for updating user information.
 * Requirements: 49.1-49.8
 */

import { useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Loader2, Save } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import type { Profile } from "@/types/database.types";
import { formatDate } from "@/lib/format/locale";

interface ProfileTabProps {
  userId: string;
  userProfile: Profile | null;
}

// Profile update schema
const profileSchema = z.object({
  full_name: z.string().min(2, "Name must be at least 2 characters"),
  phone: z.string().optional(),
  email: z.string().email("Invalid email address"),
});

type ProfileFormData = z.infer<typeof profileSchema>;

export function ProfileTab({ userId, userProfile }: ProfileTabProps) {
  const [isUpdating, setIsUpdating] = useState(false);

  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<ProfileFormData>({
    resolver: zodResolver(profileSchema),
    defaultValues: {
      full_name: userProfile?.full_name || "",
      phone: userProfile?.phone || "",
      email: userProfile?.email || "",
    },
  });

  const onSubmit = async (data: ProfileFormData) => {
    setIsUpdating(true);

    try {
      const supabase = createClient();

      // Update profile
      const { error: profileError } = await supabase
        .from("profiles")
        // @ts-ignore - Supabase type inference issue
        .update({
          full_name: data.full_name,
          phone: data.phone || null,
        })
        .eq("id", userId);

      if (profileError) {
        throw profileError;
      }

      // Update email if changed
      if (data.email !== userProfile?.email) {
        const { error: emailError } = await supabase.auth.updateUser({
          email: data.email,
        });

        if (emailError) {
          throw emailError;
        }

        toast.success("Profile updated successfully", {
          description:
            "Please check your new email address to confirm the change.",
        });
      } else {
        toast.success("Profile updated successfully");
      }
    } catch (error) {
      console.error("Error updating profile:", error);
      toast.error("Failed to update profile", {
        description: "Please try again.",
      });
    } finally {
      setIsUpdating(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Profile Information */}
      <div className="rounded-lg border border-border bg-card p-6">
        <h2 className="mb-6 text-lg font-semibold text-foreground">
          Profile Information
        </h2>

        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
          {/* Full Name */}
          <div className="space-y-2">
            <Label htmlFor="full_name">Full Name</Label>
            <Input
              id="full_name"
              {...register("full_name")}
              placeholder="Enter your full name"
              error={errors.full_name?.message}
            />
          </div>

          {/* Email */}
          <div className="space-y-2">
            <Label htmlFor="email">Email Address</Label>
            <Input
              id="email"
              type="email"
              {...register("email")}
              placeholder="Enter your email"
              aria-describedby="email-hint"
              error={errors.email?.message}
            />
            <p id="email-hint" className="text-xs text-muted-foreground">
              Changing your email will require verification
            </p>
          </div>

          {/* Phone */}
          <div className="space-y-2">
            <Label htmlFor="phone">Phone Number</Label>
            <Input
              id="phone"
              type="tel"
              {...register("phone")}
              placeholder="Enter your phone number"
              error={errors.phone?.message}
            />
          </div>

          {/* Submit Button */}
          <Button
            type="submit"
            disabled={isUpdating}
            className="w-full bg-accent-gold text-accent-gold-foreground hover:bg-accent-gold/90"
          >
            {isUpdating ? (
              <>
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                Updating...
              </>
            ) : (
              <>
                <Save className="mr-2 h-4 w-4" />
                Save Changes
              </>
            )}
          </Button>
        </form>
      </div>

      {/* Account Information */}
      <div className="rounded-lg border border-border bg-card p-6">
        <h2 className="mb-4 text-lg font-semibold text-foreground">
          Account Information
        </h2>
        <div className="space-y-3 text-sm">
          <div className="flex justify-between">
            <span className="text-muted-foreground">Account Type:</span>
            <span className="font-medium capitalize">
              {userProfile?.role || "Customer"}
            </span>
          </div>
          <div className="flex justify-between">
            <span className="text-muted-foreground">Member Since:</span>
            <span className="font-medium">
              {userProfile?.created_at
                ? formatDate(userProfile.created_at)
                : "N/A"}
            </span>
          </div>
        </div>
      </div>

      {/* Communication Preferences */}
      <div className="rounded-lg border border-border bg-card p-6">
        <h2 className="mb-4 text-lg font-semibold text-foreground">
          Communication Preferences
        </h2>
        <p className="text-sm text-muted-foreground">
          You will receive booking confirmations, reminders, and important
          updates via email and SMS.
        </p>
      </div>
    </div>
  );
}
