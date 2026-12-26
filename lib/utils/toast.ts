import { toast as sonnerToast } from "sonner";

export const toast = {
  success: (message: string, description?: string) => {
    sonnerToast.success(message, {
      description,
      duration: 5000,
    });
  },

  error: (message: string, description?: string) => {
    sonnerToast.error(message, {
      description,
      duration: 5000,
    });
  },

  info: (message: string, description?: string) => {
    sonnerToast.info(message, {
      description,
      duration: 5000,
    });
  },

  warning: (message: string, description?: string) => {
    sonnerToast.warning(message, {
      description,
      duration: 5000,
    });
  },

  loading: (message: string) => {
    return sonnerToast.loading(message);
  },

  promise: <T>(
    promise: Promise<T>,
    {
      loading,
      success,
      error,
    }: {
      loading: string;
      success: string | ((data: T) => string);
      error: string | ((error: Error) => string);
    },
  ) => {
    return sonnerToast.promise(promise, {
      loading,
      success,
      error,
    });
  },

  // Pre-configured messages for common actions
  bookingConfirmed: () => {
    toast.success(
      "Booking Confirmed!",
      "Your luxury vehicle has been reserved.",
    );
  },

  bookingCancelled: () => {
    toast.success(
      "Booking Cancelled",
      "Your booking has been cancelled successfully.",
    );
  },

  paymentSuccess: () => {
    toast.success("Payment Successful", "Your payment has been processed.");
  },

  paymentFailed: () => {
    toast.error(
      "Payment Failed",
      "There was an issue processing your payment. Please try again.",
    );
  },

  profileUpdated: () => {
    toast.success(
      "Profile Updated",
      "Your profile has been updated successfully.",
    );
  },

  reviewSubmitted: () => {
    toast.success("Review Submitted", "Thank you for your feedback!");
  },

  loyaltyPointsEarned: (points: number) => {
    toast.success("Loyalty Points Earned!", `You've earned ${points} points.`);
  },

  networkError: () => {
    toast.error("Network Error", "Please check your connection and try again.");
  },

  unauthorized: () => {
    toast.error("Unauthorized", "Please sign in to continue.");
  },

  validationError: (message?: string) => {
    toast.error(
      "Validation Error",
      message || "Please check your input and try again.",
    );
  },
};
