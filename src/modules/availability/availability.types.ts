export interface AvailabilitySlotInput {
  dayOfWeek: number; // 0 = Sunday … 6 = Saturday
  startTime: string; // "HH:mm"
  endTime: string;   // "HH:mm"
}

/** Body for POST /api/availability */
export interface BulkCreateAvailabilityDto {
  slots: AvailabilitySlotInput[];
}

export interface BulkCreateResult {
  created: number;
  skipped: number;
  slots: AvailabilityResponse[];
}

export interface BlockSlotDto {
  availabilityId: string;
  date: string; // "YYYY-MM-DD"
  reason?: string;
}

export interface BlockSlotResponse {
  id: string;
  availabilityId: string;
  date: string;
  reason: string | null;
}

/** One open slot returned by GET /slots?date=YYYY-MM-DD */
export interface AvailableSlotForDate {
  id: string;        // availabilityId — used when creating a booking
  startTime: string; // "HH:mm"
  endTime: string;   // "HH:mm"
}

export interface AvailabilityResponse {
  id: string;
  adminId: string;
  dayOfWeek: number;
  startTime: string;
  endTime: string;
}
