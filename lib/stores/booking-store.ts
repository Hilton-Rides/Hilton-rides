/**
 * Booking Store - Zustand State Management
 *
 * Manages booking wizard state with sessionStorage persistence.
 * Holds the customer's choices and the quote returned by the server. It does
 * no price maths: every amount shown comes from `getBookingQuote`
 * (Requirements 12.1, 12.2).
 */

import { create } from "zustand";
import { persist, createJSONStorage } from "zustand/middleware";
import type {
  BookingExtraInput,
  GuestInfoInput,
} from "@/lib/validations/booking.schema";
import type { Vehicle } from "@/types/database.types";
import type { Quote } from "@/lib/pricing/types";
import { CHAUFFEUR_SERVICE_TYPES, type ServiceType } from "@/lib/booking/types";
import { lagosInstant, toYmd } from "@/lib/booking/ui";

export type QuoteStatus = "idle" | "loading" | "ready" | "error";

export interface GuestContactState {
  fullName: string;
  email: string;
  phone: string;
}

/** The held booking created at the payment step. */
export interface CreatedBooking {
  bookingId: string;
  referenceNumber: string;
  holdExpiresAt: string;
  /** Guest bookings only; held in this tab's session so we can open the pay link. */
  guestAccessToken?: string;
}

export const DEFAULT_PICKUP_TIME = "10:00";
export const DEFAULT_LOCATION = "Transcorp Hilton Hotel Abuja";

export interface BookingState {
  // Current step (1-5)
  currentStep: number;

  // Vehicle information
  vehicle: Vehicle | null;
  vehicleId: string | null;

  // Step 1: Service and rental window (Africa/Lagos wall-clock)
  serviceType: ServiceType;
  startDate: Date | null;
  endDate: Date | null;
  pickupTime: string;
  returnTime: string;
  /** Derived ISO instants; null until both dates and valid times are set. */
  pickupAt: string | null;
  returnAt: string | null;
  chauffeurRequested: boolean;

  // Step 2: Extras (type + quantity only; the server prices them)
  extras: BookingExtraInput[];

  // Step 3: Server quote
  quote: Quote | null;
  quoteStatus: QuoteStatus;
  quoteError: string | null;
  discountCode: string;
  redeemLoyalty: boolean;

  // Step 4: Details
  guestInfo: GuestInfoInput;
  pickupLocation: string;
  dropoffLocation: string;
  flightNumber: string;
  flightArrivalAt: string;
  guestContact: GuestContactState;

  // Step 5: Payment
  paymentProvider: "paystack" | "flutterwave" | null;
  createdBooking: CreatedBooking | null;

  // Actions
  setVehicle: (vehicle: Vehicle) => void;
  setServiceType: (serviceType: ServiceType) => void;
  setDates: (startDate: Date, endDate: Date) => void;
  setTimes: (pickupTime: string, returnTime: string) => void;
  addExtra: (extra: BookingExtraInput) => void;
  removeExtra: (extraType: BookingExtraInput["extraType"]) => void;
  updateExtraQuantity: (
    extraType: BookingExtraInput["extraType"],
    quantity: number,
  ) => void;
  setDiscountCode: (code: string) => void;
  setRedeemLoyalty: (redeem: boolean) => void;
  setQuoteState: (state: {
    quote: Quote | null;
    quoteStatus: QuoteStatus;
    quoteError: string | null;
  }) => void;
  setGuestInfo: (guestInfo: GuestInfoInput) => void;
  setBookingDetails: (details: {
    pickupLocation: string;
    dropoffLocation: string;
    flightNumber: string;
    flightArrivalAt: string;
  }) => void;
  setGuestContact: (contact: GuestContactState) => void;
  setPaymentProvider: (provider: "paystack" | "flutterwave") => void;
  setCreatedBooking: (booking: CreatedBooking | null) => void;
  nextStep: () => void;
  prevStep: () => void;
  goToStep: (step: number) => void;
  resetBooking: () => void;
}

const initialState = {
  currentStep: 1,
  vehicle: null,
  vehicleId: null,
  serviceType: "daily_rental" as ServiceType,
  startDate: null,
  endDate: null,
  pickupTime: DEFAULT_PICKUP_TIME,
  returnTime: DEFAULT_PICKUP_TIME,
  pickupAt: null,
  returnAt: null,
  chauffeurRequested: false,
  extras: [],
  quote: null,
  quoteStatus: "idle" as QuoteStatus,
  quoteError: null,
  discountCode: "",
  redeemLoyalty: false,
  guestInfo: {
    roomNumber: "",
    flightNumber: "",
    arrivalTime: "",
    specialRequests: "",
  },
  pickupLocation: DEFAULT_LOCATION,
  dropoffLocation: DEFAULT_LOCATION,
  flightNumber: "",
  flightArrivalAt: "",
  guestContact: { fullName: "", email: "", phone: "" },
  paymentProvider: "paystack" as const,
  createdBooking: null,
};

/** Recompute the ISO window from the chosen dates and times. */
function windowFrom(
  startDate: Date | null,
  endDate: Date | null,
  pickupTime: string,
  returnTime: string,
): { pickupAt: string | null; returnAt: string | null } {
  return {
    pickupAt: startDate ? lagosInstant(toYmd(startDate), pickupTime) : null,
    returnAt: endDate ? lagosInstant(toYmd(endDate), returnTime) : null,
  };
}

export const useBookingStore = create<BookingState>()(
  persist(
    (set) => ({
      ...initialState,

      setVehicle: (vehicle) =>
        set((state) =>
          // A different vehicle invalidates the choices made for the previous one.
          state.vehicleId && state.vehicleId !== vehicle.id
            ? { ...initialState, vehicle, vehicleId: vehicle.id }
            : { vehicle, vehicleId: vehicle.id },
        ),

      setServiceType: (serviceType) =>
        set({
          serviceType,
          chauffeurRequested: CHAUFFEUR_SERVICE_TYPES.has(serviceType),
        }),

      setDates: (startDate, endDate) =>
        set((state) => ({
          startDate,
          endDate,
          ...windowFrom(startDate, endDate, state.pickupTime, state.returnTime),
        })),

      setTimes: (pickupTime, returnTime) =>
        set((state) => ({
          pickupTime,
          returnTime,
          ...windowFrom(state.startDate, state.endDate, pickupTime, returnTime),
        })),

      addExtra: (extra) =>
        set((state) => {
          const existingIndex = state.extras.findIndex(
            (e) => e.extraType === extra.extraType,
          );
          if (existingIndex >= 0) {
            const newExtras = [...state.extras];
            newExtras[existingIndex] = extra;
            return { extras: newExtras };
          }
          return { extras: [...state.extras, extra] };
        }),

      removeExtra: (extraType) =>
        set((state) => ({
          extras: state.extras.filter((e) => e.extraType !== extraType),
        })),

      updateExtraQuantity: (extraType, quantity) =>
        set((state) => ({
          extras: state.extras.map((e) =>
            e.extraType === extraType ? { ...e, quantity } : e,
          ),
        })),

      setDiscountCode: (discountCode) => set({ discountCode }),
      setRedeemLoyalty: (redeemLoyalty) => set({ redeemLoyalty }),
      setQuoteState: (quoteState) => set(quoteState),

      setGuestInfo: (guestInfo) => set({ guestInfo }),
      setBookingDetails: (details) => set(details),
      setGuestContact: (guestContact) => set({ guestContact }),

      setPaymentProvider: (provider) => set({ paymentProvider: provider }),
      setCreatedBooking: (createdBooking) => set({ createdBooking }),

      nextStep: () =>
        set((state) => ({
          currentStep: Math.min(state.currentStep + 1, 5),
        })),

      prevStep: () =>
        set((state) => ({
          currentStep: Math.max(state.currentStep - 1, 1),
        })),

      goToStep: (step) =>
        set({
          currentStep: Math.max(1, Math.min(step, 5)),
        }),

      resetBooking: () => set(initialState),
    }),
    {
      name: "hilton-rides-booking",
      storage: createJSONStorage(() => sessionStorage),
      // Persist choices only. The quote is always re-fetched from the server,
      // so a stale price can never be restored from storage.
      partialize: (state) => {
        const { quote, quoteStatus, quoteError, vehicle, ...rest } = state;
        void quote;
        void quoteStatus;
        void quoteError;
        void vehicle;
        return {
          ...rest,
          startDate: state.startDate?.toISOString(),
          endDate: state.endDate?.toISOString(),
        };
      },
      onRehydrateStorage: () => (state) => {
        if (state) {
          if (state.startDate) {
            state.startDate = new Date(state.startDate as unknown as string);
          }
          if (state.endDate) {
            state.endDate = new Date(state.endDate as unknown as string);
          }
        }
      },
    },
  ),
);
