/**
 * Unit tests for SMS Service
 * Tests SMS sending functionality with different providers
 */

import { describe, it, expect, beforeEach, vi } from "vitest";
import {
  sendSMS,
  sendBookingConfirmationSMS,
  sendBookingReminderSMS,
  sendDriverDetailsSMS,
} from "./sms.service";

// Mock fetch globally
global.fetch = vi.fn();

describe("SMS Service", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    // Reset environment variables
    process.env.SMS_PROVIDER = "termii";
    process.env.TERMII_API_KEY = "test_termii_key";
    process.env.TERMII_SENDER_ID = "HiltonRides";
  });

  describe("sendSMS", () => {
    it("should send SMS successfully via Termii", async () => {
      (global.fetch as any).mockResolvedValueOnce({
        ok: true,
        json: async () => ({ message_id: "123456" }),
      });

      const result = await sendSMS({
        to: "+2348012345678",
        message: "Test message",
      });

      expect(result).toBe(true);
      expect(global.fetch).toHaveBeenCalledWith(
        "https://api.ng.termii.com/api/sms/send",
        expect.objectContaining({
          method: "POST",
          headers: { "Content-Type": "application/json" },
        }),
      );
    });

    it("should return false when phone number is missing", async () => {
      const result = await sendSMS({
        to: "",
        message: "Test message",
      });

      expect(result).toBe(false);
      expect(global.fetch).not.toHaveBeenCalled();
    });

    it("should return false when message is missing", async () => {
      const result = await sendSMS({
        to: "+2348012345678",
        message: "",
      });

      expect(result).toBe(false);
      expect(global.fetch).not.toHaveBeenCalled();
    });

    it("should retry once on failure", async () => {
      (global.fetch as any)
        .mockResolvedValueOnce({
          ok: false,
          json: async () => ({ error: "Failed" }),
        })
        .mockResolvedValueOnce({
          ok: true,
          json: async () => ({ message_id: "123456" }),
        });

      const result = await sendSMS({
        to: "+2348012345678",
        message: "Test message",
      });

      expect(result).toBe(true);
      expect(global.fetch).toHaveBeenCalledTimes(2);
    });

    it("should return false when API key is not configured", async () => {
      delete process.env.TERMII_API_KEY;

      const result = await sendSMS({
        to: "+2348012345678",
        message: "Test message",
      });

      expect(result).toBe(false);
      expect(global.fetch).not.toHaveBeenCalled();
    });
  });

  describe("sendBookingConfirmationSMS", () => {
    it("should send booking confirmation SMS with correct format", async () => {
      (global.fetch as any).mockResolvedValueOnce({
        ok: true,
        json: async () => ({ message_id: "123456" }),
      });

      const result = await sendBookingConfirmationSMS("+2348012345678", {
        referenceNumber: "HR-2024-001",
        customerName: "John Doe",
        vehicleName: "Mercedes S-Class",
        startDate: "2024-01-15",
        endDate: "2024-01-20",
      });

      expect(result).toBe(true);
      expect(global.fetch).toHaveBeenCalled();

      const callArgs = (global.fetch as any).mock.calls[0];
      const body = JSON.parse(callArgs[1].body);
      expect(body.sms).toContain("HR-2024-001");
      expect(body.sms).toContain("John Doe");
      expect(body.sms).toContain("Mercedes S-Class");
    });
  });

  describe("sendBookingReminderSMS", () => {
    it("should send booking reminder SMS with correct format", async () => {
      (global.fetch as any).mockResolvedValueOnce({
        ok: true,
        json: async () => ({ message_id: "123456" }),
      });

      const result = await sendBookingReminderSMS("+2348012345678", {
        referenceNumber: "HR-2024-001",
        customerName: "John Doe",
        vehicleName: "Mercedes S-Class",
        startDate: "2024-01-15",
        pickupLocation: "Transcorp Hilton Hotel Abuja",
      });

      expect(result).toBe(true);
      expect(global.fetch).toHaveBeenCalled();

      const callArgs = (global.fetch as any).mock.calls[0];
      const body = JSON.parse(callArgs[1].body);
      expect(body.sms).toContain("Reminder");
      expect(body.sms).toContain("HR-2024-001");
      expect(body.sms).toContain("2 hours");
    });
  });

  describe("sendDriverDetailsSMS", () => {
    it("should send driver details SMS with correct format", async () => {
      (global.fetch as any).mockResolvedValueOnce({
        ok: true,
        json: async () => ({ message_id: "123456" }),
      });

      const result = await sendDriverDetailsSMS("+2348012345678", {
        referenceNumber: "HR-2024-001",
        customerName: "John Doe",
        driverName: "Ahmed Ibrahim",
        driverPhone: "+2348098765432",
        vehicleName: "Mercedes S-Class",
      });

      expect(result).toBe(true);
      expect(global.fetch).toHaveBeenCalled();

      const callArgs = (global.fetch as any).mock.calls[0];
      const body = JSON.parse(callArgs[1].body);
      expect(body.sms).toContain("chauffeur");
      expect(body.sms).toContain("Ahmed Ibrahim");
      expect(body.sms).toContain("+2348098765432");
    });
  });
});
