/**
 * Bookings API client - talks to the Express backend (/api/bookings).
 *
 * Flow (same as lib/api.ts): ask BetterAuth for a JWT, send it as
 * `Authorization: Bearer <token>`. Only the six form fields are ever
 * sent - totalAmount, bookingStatus, paymentStatus, customerId and
 * managerId are computed SERVER-side and come back in the response.
 *
 * Errors: createBooking throws BookingApiError carrying the HTTP
 * status plus the server's field-level `errors[]` array.
 */
import { getAuthToken, API_BASE } from "@/lib/api";

export type BookingStatus = "Pending" | "Confirmed" | "Cancelled";
export type PaymentStatus = "Pending" | "Paid" | "Failed";

/** A booking exactly as the backend returns it (see booking.model.js). */
export interface Booking {
  _id: string;
  packageId: string;
  customerId: string;
  managerId: string | null;
  eventType: string;
  eventDate: string;
  eventLocation: string;
  guestCount: number;
  specialInstructions: string;
  /** Computed by the server: pricePerPerson * guestCount. */
  totalAmount: number;
  bookingStatus: BookingStatus;
  paymentStatus: PaymentStatus;
  createdAt: string;
  updatedAt: string;
}

/** Only these fields are sent - never amount or status. */
export interface CreateBookingInput {
  packageId: string;
  eventType: string;
  eventDate: string;
  eventLocation: string;
  guestCount: number;
  specialInstructions?: string;
}

interface ApiResponse<T> {
  success: boolean;
  message: string;
  data: T;
  errors?: string[];
}

/** Error with the HTTP status + server validation messages attached. */
export class BookingApiError extends Error {
  readonly status: number;
  readonly errors: string[];

  constructor(message: string, status: number, errors: string[] = []) {
    super(message);
    this.name = "BookingApiError";
    this.status = status;
    this.errors = errors;
  }
}

/**
 * Create a booking for the logged-in customer.
 * Throws BookingApiError on 401 (no session), 400 (validation) etc.
 */
export async function createBooking(input: CreateBookingInput): Promise<Booking> {
  const token = await getAuthToken();
  if (!token) {
    throw new BookingApiError("Please log in to book this package", 401);
  }

  const res = await fetch(`${API_BASE}/api/bookings`, {
    method: "POST",
    credentials: "include",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${token}`,
    },
    // Only the whitelisted form fields - the server ignores anything else
    body: JSON.stringify(input),
  });

  const body: ApiResponse<Booking> | null = await res.json().catch(() => null);

  if (!res.ok || !body?.success) {
    throw new BookingApiError(
      body?.message || `Booking failed (${res.status})`,
      res.status,
      body?.errors ?? []
    );
  }

  return body.data;
}
