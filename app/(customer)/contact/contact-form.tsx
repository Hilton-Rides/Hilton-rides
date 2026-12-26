"use client";

/**
 * Contact form island (Requirements 58.1-58.7).
 * `prefill` comes from the server's vehicle lookup for `?vehicle=`
 * (premium-redesign Requirements 9.4, 14.6) and is null otherwise.
 */

import { useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { toast } from "sonner";
import { useRouter } from "next/navigation";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { submitContactForm } from "@/lib/actions/support";
import type { EnquiryPrefill } from "@/lib/contact/enquiry";

const contactSchema = z.object({
  name: z.string().min(2, "Name must be at least 2 characters"),
  email: z.string().email("Invalid email address"),
  phone: z.string().optional(),
  subject: z.string().min(5, "Subject must be at least 5 characters"),
  message: z.string().min(10, "Message must be at least 10 characters"),
});

type ContactFormData = z.infer<typeof contactSchema>;

export interface ContactFormProps {
  prefill: EnquiryPrefill | null;
}

export function ContactForm({ prefill }: ContactFormProps) {
  const router = useRouter();
  const [isSubmitting, setIsSubmitting] = useState(false);

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<ContactFormData>({
    resolver: zodResolver(contactSchema),
    defaultValues: {
      subject: prefill?.subject ?? "",
      message: prefill?.message ?? "",
    },
  });

  const onSubmit = async (data: ContactFormData) => {
    setIsSubmitting(true);
    try {
      const result = await submitContactForm(data);

      if (!result.success) {
        if (result.error === "Authentication required") {
          toast.error("Please sign in to send us a message.", {
            action: {
              label: "Sign in",
              onClick: () => router.push("/login"),
            },
          });
        } else {
          toast.error(result.error || "Failed to send message.");
        }
        return;
      }

      toast.success("Message sent successfully! We'll get back to you soon.");
      // Clear every field, including a vehicle prefill, after sending.
      reset({ name: "", email: "", phone: "", subject: "", message: "" });
    } catch (error) {
      toast.error("Failed to send message. Please try again.");
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <form onSubmit={handleSubmit(onSubmit)} className="space-y-6">
      {/* Name */}
      <div>
        <Label htmlFor="name" className="mb-2 block">
          Full Name *
        </Label>
        <Input
          {...register("name")}
          type="text"
          id="name"
          placeholder="John Doe"
          error={errors.name?.message}
        />
      </div>

      {/* Email */}
      <div>
        <Label htmlFor="email" className="mb-2 block">
          Email Address *
        </Label>
        <Input
          {...register("email")}
          type="email"
          id="email"
          placeholder="john@example.com"
          error={errors.email?.message}
        />
      </div>

      {/* Phone */}
      <div>
        <Label htmlFor="phone" className="mb-2 block">
          Phone Number (Optional)
        </Label>
        <Input
          {...register("phone")}
          type="tel"
          id="phone"
          placeholder="+234 800 000 0000"
          error={errors.phone?.message}
        />
      </div>

      {/* Subject */}
      <div>
        <Label htmlFor="subject" className="mb-2 block">
          Subject *
        </Label>
        <Input
          {...register("subject")}
          type="text"
          id="subject"
          placeholder="How can we help you?"
          error={errors.subject?.message}
        />
      </div>

      {/* Message */}
      <div>
        <Label htmlFor="message" className="mb-2 block">
          Message *
        </Label>
        <Textarea
          {...register("message")}
          id="message"
          rows={6}
          className="resize-none"
          placeholder="Tell us more about your inquiry..."
          error={errors.message?.message}
        />
      </div>

      {/* Submit Button */}
      <button
        type="submit"
        disabled={isSubmitting}
        className="w-full min-h-11 px-6 py-4 bg-accent-gold text-accent-gold-foreground font-semibold rounded-md hover:bg-accent-gold/90 transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring disabled:opacity-50 disabled:cursor-not-allowed"
      >
        {isSubmitting ? "Sending..." : "Send Message"}
      </button>
    </form>
  );
}
