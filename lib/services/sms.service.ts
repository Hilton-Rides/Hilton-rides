/**
 * SMS Service for Hilton Rides
 * Supports Termii and Africa's Talking SMS providers
 * Optimized for Nigerian market with cost-effective African providers
 */

// Termii API endpoint
const TERMII_API_URL = "https://api.ng.termii.com/api/sms/send";

// Africa's Talking API endpoint
const AFRICAS_TALKING_API_URL =
  "https://api.africastalking.com/version1/messaging";

export interface SMSOptions {
  to: string;
  message: string;
}

/**
 * Get SMS provider configuration from environment
 */
function getSMSConfig() {
  return {
    provider: process.env.SMS_PROVIDER || "termii",
    termiiApiKey: process.env.TERMII_API_KEY,
    termiiSenderId: process.env.TERMII_SENDER_ID || "HiltonRides",
    africasTalkingApiKey: process.env.AFRICAS_TALKING_API_KEY,
    africasTalkingUsername: process.env.AFRICAS_TALKING_USERNAME,
  };
}

/**
 * Send SMS using Termii provider
 */
async function sendViaTermii(options: SMSOptions): Promise<boolean> {
  const config = getSMSConfig();

  if (!config.termiiApiKey) {
    console.error("Termii API key not configured");
    return false;
  }

  try {
    const response = await fetch(TERMII_API_URL, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        to: options.to,
        from: config.termiiSenderId,
        sms: options.message,
        type: "plain",
        channel: "generic",
        api_key: config.termiiApiKey,
      }),
    });

    const data = await response.json();

    if (response.ok && data.message_id) {
      console.log(`SMS sent successfully via Termii to ${options.to}`);
      return true;
    } else {
      console.error("Failed to send SMS via Termii:", data);
      return false;
    }
  } catch (error) {
    console.error("Error sending SMS via Termii:", error);
    return false;
  }
}

/**
 * Send SMS using Africa's Talking provider
 */
async function sendViaAfricasTalking(options: SMSOptions): Promise<boolean> {
  const config = getSMSConfig();

  if (!config.africasTalkingApiKey || !config.africasTalkingUsername) {
    console.error("Africa's Talking credentials not configured");
    return false;
  }

  try {
    const response = await fetch(AFRICAS_TALKING_API_URL, {
      method: "POST",
      headers: {
        "Content-Type": "application/x-www-form-urlencoded",
        apiKey: config.africasTalkingApiKey,
        Accept: "application/json",
      },
      body: new URLSearchParams({
        username: config.africasTalkingUsername,
        to: options.to,
        message: options.message,
      }),
    });

    const data = await response.json();

    if (response.ok && data.SMSMessageData?.Recipients?.length > 0) {
      console.log(
        `SMS sent successfully via Africa's Talking to ${options.to}`,
      );
      return true;
    } else {
      console.error("Failed to send SMS via Africa's Talking:", data);
      return false;
    }
  } catch (error) {
    console.error("Error sending SMS via Africa's Talking:", error);
    return false;
  }
}

/**
 * Send SMS using configured provider
 * Includes retry logic and error logging
 */
export async function sendSMS(options: SMSOptions): Promise<boolean> {
  // Validate phone number format (basic validation)
  if (!options.to || !options.message) {
    console.error("Invalid SMS options: phone number and message are required");
    return false;
  }

  const config = getSMSConfig();

  // Choose provider based on configuration
  let sendFunction: (options: SMSOptions) => Promise<boolean>;

  if (config.provider === "africas_talking") {
    sendFunction = sendViaAfricasTalking;
  } else {
    // Default to Termii
    sendFunction = sendViaTermii;
  }

  try {
    const success = await sendFunction(options);

    if (success) {
      return true;
    }

    // Retry once on failure
    console.log("Retrying SMS send...");
    const retrySuccess = await sendFunction(options);

    if (retrySuccess) {
      console.log(`SMS sent successfully on retry to ${options.to}`);
      return true;
    } else {
      console.error(`Failed to send SMS on retry to ${options.to}`);
      return false;
    }
  } catch (error) {
    console.error("Failed to send SMS:", error);
    return false;
  }
}

/**
 * Send booking confirmation SMS
 * Requirements: 22.1, 22.4
 */
export async function sendBookingConfirmationSMS(
  phone: string,
  bookingData: {
    referenceNumber: string;
    customerName: string;
    vehicleName: string;
    startDate: string;
    endDate: string;
  },
): Promise<boolean> {
  const message = `Hi ${bookingData.customerName}, your Hilton Rides booking is confirmed! 
Ref: ${bookingData.referenceNumber}
Vehicle: ${bookingData.vehicleName}
Dates: ${bookingData.startDate} - ${bookingData.endDate}
Thank you for choosing Hilton Rides.`;

  return sendSMS({
    to: phone,
    message,
  });
}

/**
 * Send booking reminder SMS (2 hours before)
 * Requirements: 22.2, 22.4
 */
export async function sendBookingReminderSMS(
  phone: string,
  bookingData: {
    referenceNumber: string;
    customerName: string;
    vehicleName: string;
    startDate: string;
    pickupLocation: string;
  },
): Promise<boolean> {
  const message = `Reminder: Your Hilton Rides booking starts in 2 hours!
Ref: ${bookingData.referenceNumber}
Vehicle: ${bookingData.vehicleName}
Pickup: ${bookingData.pickupLocation}
Date: ${bookingData.startDate}`;

  return sendSMS({
    to: phone,
    message,
  });
}

/**
 * Send driver details SMS when chauffeur is assigned
 * Requirements: 22.3, 22.4
 */
export async function sendDriverDetailsSMS(
  phone: string,
  bookingData: {
    referenceNumber: string;
    customerName: string;
    driverName: string;
    driverPhone: string;
    vehicleName: string;
  },
): Promise<boolean> {
  const message = `Hi ${bookingData.customerName}, your chauffeur has been assigned!
Ref: ${bookingData.referenceNumber}
Driver: ${bookingData.driverName}
Contact: ${bookingData.driverPhone}
Vehicle: ${bookingData.vehicleName}
Safe travels with Hilton Rides!`;

  return sendSMS({
    to: phone,
    message,
  });
}
