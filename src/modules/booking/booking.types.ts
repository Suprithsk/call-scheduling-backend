// Booking module types
import type { BookingStatus } from "@prisma/client";

export interface GetBookingsQuery {
  filter?: "upcoming" | "completed" | "all"; // default: all
  search?: string;                            // matches user name or email
  page?: number;                              // 1-based, default 1
  limit?: number;                             // default 10, max 100
}

export interface BookingListItem {
  id: string;
  date: string;           // "YYYY-MM-DD"
  startTime: string;      // "HH:mm"
  endTime: string;        // "HH:mm"
  status: BookingStatus;
  meetLink: string;
  user: { name: string | null; email: string };
  createdAt: Date;
}

export interface GetBookingsResult {
  bookings: BookingListItem[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
}

export interface CreateBookingDto {
  availabilityId: string; // returned by GET /api/availability/slots
  date: string;           // "YYYY-MM-DD"
  name: string;           // customer's name
  email: string;          // customer's email — used to find/create User
}

export interface RescheduleBookingDto {
  newAvailabilityId: string; // the new slot to move to
  newDate: string;           // "YYYY-MM-DD"
}

export interface BookingResponse {
  id: string;
  availabilityId: string;
  adminId: string;
  userId: string;
  date: string;           // "YYYY-MM-DD"
  startTime: string;      // "HH:mm" from the availability slot
  endTime: string;        // "HH:mm" from the availability slot
  status: BookingStatus;
  meetLink: string;
  expiresAt: Date | null;
  createdAt: Date;
}
