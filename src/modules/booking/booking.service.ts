import prisma from "../../config/prisma.js";
import { createMeetLink, deleteMeetEvent, updateMeetEvent } from "../meet/google-meet.service.js";
import type {
  CreateBookingDto,
  BookingResponse,
  GetBookingsQuery,
  GetBookingsResult,
  RescheduleBookingDto,
} from "./booking.types.js";

const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;

export class BookingService {
  async getBookings(adminId: string, query: GetBookingsQuery): Promise<GetBookingsResult> {
    const page  = Math.max(1, query.page  ?? 1);
    const limit = Math.min(100, Math.max(1, query.limit ?? 10));
    const skip  = (page - 1) * limit;

    const todayUTC = new Date(new Date().toISOString().slice(0, 10) + "T00:00:00.000Z");
    const nowUTC = new Date();
    const currentTimeStr = `${String(nowUTC.getUTCHours()).padStart(2, "0")}:${String(nowUTC.getUTCMinutes()).padStart(2, "0")}`;

    // date+time filter — for same-day bookings, compare slot startTime against current UTC time
    const dateFilter =
      query.filter === "upcoming"
        ? {
            OR: [
              { date: { gt: todayUTC } },
              { date: { equals: todayUTC }, availability: { startTime: { gt: currentTimeStr } } },
            ],
          }
        : query.filter === "completed"
        ? {
            OR: [
              { date: { lt: todayUTC } },
              { date: { equals: todayUTC }, availability: { startTime: { lte: currentTimeStr } } },
            ],
          }
        : {};

    // search filter — match user name or email (case-insensitive)
    const searchFilter = query.search
      ? {
          user: {
            OR: [
              { name:  { contains: query.search, mode: "insensitive" as const } },
              { email: { contains: query.search, mode: "insensitive" as const } },
            ],
          },
        }
      : {};

    const where = { adminId, ...dateFilter, ...searchFilter };

    const [total, rows] = await Promise.all([
      prisma.booking.count({ where }),
      prisma.booking.findMany({
        where,
        skip,
        take: limit,
        orderBy: { date: "desc" },
        include: {
          user:         { select: { name: true, email: true } },
          availability: { select: { startTime: true, endTime: true } },
        },
      }),
    ]);

    return {
      bookings: rows.map((b) => {
        // Derive effective status: treat CONFIRMED as COMPLETED once the slot has passed
        let effectiveStatus = b.status;
        if (b.status === "CONFIRMED") {
          const slotEnd = new Date(b.date);
          const [endH, endM] = b.availability.endTime.split(":").map(Number);
          slotEnd.setUTCHours(endH, endM, 0, 0);
          if (slotEnd <= nowUTC) effectiveStatus = "EXPIRED";
        }

        return {
          id:        b.id,
          date:      b.date.toISOString().slice(0, 10),
          startTime: b.availability.startTime,
          endTime:   b.availability.endTime,
          status:    effectiveStatus,
          meetLink:  b.meetLink,
          user:      b.user,
          createdAt: b.createdAt,
        };
      }),
      total,
      page,
      limit,
      totalPages: Math.ceil(total / limit),
    };
  }

  async createBooking(dto: CreateBookingDto): Promise<BookingResponse> {
    // 1. Validate date format
    if (!ISO_DATE.test(dto.date))
      throw Object.assign(new Error(`Invalid date "${dto.date}". Expected YYYY-MM-DD.`), { status: 400 });

    const date = new Date(dto.date + "T00:00:00.000Z");
    const dayOfWeek = date.getUTCDay();

    // 2. Load the availability slot + verify day matches the requested date
    const slot = await prisma.availability.findUnique({
      where: { id: dto.availabilityId },
    });
    if (!slot)
      throw Object.assign(new Error("Availability slot not found."), { status: 404 });
    if (slot.dayOfWeek !== dayOfWeek)
      throw Object.assign(
        new Error(`This slot is for day ${slot.dayOfWeek} but ${dto.date} is day ${dayOfWeek}.`),
        { status: 400 }
      );

    // 3. Reject if customer email belongs to the admin who owns this slot
    const admin = await prisma.admin.findUnique({ where: { id: slot.adminId } });
    if (admin?.email.toLowerCase() === dto.email.toLowerCase())
      throw Object.assign(new Error("Admin cannot book their own slot."), { status: 400 });

    // 4. Check no block exists for this slot+date
    const block = await prisma.availabilityBlock.findUnique({
      where: { availabilityId_date: { availabilityId: dto.availabilityId, date } },
    });
    if (block)
      throw Object.assign(new Error("This slot is not available on the requested date."), { status: 409 });

    // 5. Check not already booked
    const existing = await prisma.booking.findUnique({
      where: { availabilityId_date: { availabilityId: dto.availabilityId, date } },
    });
    if (existing)
      throw Object.assign(new Error("This slot is already booked."), { status: 409 });

    // 6. Upsert user by email — creates with name if new, leaves existing untouched
    const user = await prisma.user.upsert({
      where: { email: dto.email },
      create: { email: dto.email, name: dto.name },
      update: {},
    });

    // 7. Build start/end DateTime for the meet link
    const [startH, startM] = slot.startTime.split(":").map(Number);
    const [endH, endM] = slot.endTime.split(":").map(Number);
    const startTime = new Date(date);
    startTime.setUTCHours(startH, startM, 0, 0);
    const endTime = new Date(date);
    endTime.setUTCHours(endH, endM, 0, 0);

    // 8. Create Google Meet link
    const { meetLink, eventId } = await createMeetLink({
      customerEmail: dto.email,
      customerName: dto.name,
      startTime,
      endTime,
    });

    // 9. Persist the booking
    const booking = await prisma.booking.create({
      data: {
        availabilityId: dto.availabilityId,
        adminId: slot.adminId,
        userId: user.id,
        date,
        status: "CONFIRMED",
        meetLink,
        calendarEventId: eventId,
      },
    });

    return {
      id: booking.id,
      availabilityId: booking.availabilityId,
      adminId: booking.adminId,
      userId: booking.userId,
      date: booking.date.toISOString().slice(0, 10),
      startTime: slot.startTime,
      endTime: slot.endTime,
      status: booking.status,
      meetLink: booking.meetLink,
      expiresAt: booking.expiresAt,
      createdAt: booking.createdAt,
    };
  }

  async cancelBooking(adminId: string, bookingId: string): Promise<void> {
    const booking = await prisma.booking.findUnique({ where: { id: bookingId } });

    if (!booking)
      throw Object.assign(new Error("Booking not found."), { status: 404 });
    if (booking.adminId !== adminId)
      throw Object.assign(new Error("You do not have permission to cancel this booking."), { status: 403 });
    if (booking.status === "EXPIRED")
      throw Object.assign(new Error("Booking is already cancelled."), { status: 409 });

    // Delete the Google Calendar event (notifies attendees)
    if (booking.calendarEventId) {
      try {
        await deleteMeetEvent(booking.calendarEventId);
      } catch {
        // Log but don't block cancellation if Calendar API fails
        console.error(`Failed to delete Calendar event ${booking.calendarEventId} — booking will still be cancelled.`);
      }
    }

    await prisma.booking.update({
      where: { id: bookingId },
      data: { status: "EXPIRED" },
    });
  }

  async rescheduleBooking(
    adminId: string,
    bookingId: string,
    dto: RescheduleBookingDto
  ): Promise<BookingResponse> {
    if (!ISO_DATE.test(dto.newDate))
      throw Object.assign(new Error(`Invalid date "${dto.newDate}". Expected YYYY-MM-DD.`), { status: 400 });

    const newDate = new Date(dto.newDate + "T00:00:00.000Z");
    const newDayOfWeek = newDate.getUTCDay();

    // Load booking — verify ownership and status
    const booking = await prisma.booking.findUnique({
      where: { id: bookingId },
      include: { user: true },
    });
    if (!booking)
      throw Object.assign(new Error("Booking not found."), { status: 404 });
    if (booking.adminId !== adminId)
      throw Object.assign(new Error("You do not have permission to reschedule this booking."), { status: 403 });
    if (booking.status === "EXPIRED")
      throw Object.assign(new Error("Cannot reschedule a cancelled booking."), { status: 409 });

    // Load the new slot and verify day matches
    const newSlot = await prisma.availability.findUnique({ where: { id: dto.newAvailabilityId } });
    if (!newSlot)
      throw Object.assign(new Error("New availability slot not found."), { status: 404 });
    if (newSlot.adminId !== adminId)
      throw Object.assign(new Error("New slot does not belong to your availability."), { status: 403 });
    if (newSlot.dayOfWeek !== newDayOfWeek)
      throw Object.assign(
        new Error(`New slot is for day ${newSlot.dayOfWeek} but ${dto.newDate} is day ${newDayOfWeek}.`),
        { status: 400 }
      );

    // Check target slot is not blocked
    const block = await prisma.availabilityBlock.findUnique({
      where: { availabilityId_date: { availabilityId: dto.newAvailabilityId, date: newDate } },
    });
    if (block)
      throw Object.assign(new Error("The new slot is blocked on the requested date."), { status: 409 });

    // Check target slot is not already booked (by a different booking)
    const conflict = await prisma.booking.findUnique({
      where: { availabilityId_date: { availabilityId: dto.newAvailabilityId, date: newDate } },
    });
    if (conflict && conflict.id !== bookingId)
      throw Object.assign(new Error("The new slot is already booked."), { status: 409 });

    // Build new start/end DateTimes
    const [startH, startM] = newSlot.startTime.split(":").map(Number);
    const [endH,   endM]   = newSlot.endTime.split(":").map(Number);
    const startTime = new Date(newDate);
    startTime.setUTCHours(startH, startM, 0, 0);
    const endTime = new Date(newDate);
    endTime.setUTCHours(endH, endM, 0, 0);

    // Update the Calendar event (same Meet link, new time)
    if (booking.calendarEventId) {
      try {
        await updateMeetEvent({ eventId: booking.calendarEventId, startTime, endTime });
      } catch {
        console.error(`Failed to update Calendar event ${booking.calendarEventId} — booking will still be rescheduled.`);
      }
    }

    // Persist — store original values on first reschedule only
    const updated = await prisma.booking.update({
      where: { id: bookingId },
      data: {
        availabilityId:         dto.newAvailabilityId,
        date:                   newDate,
        originalAvailabilityId: booking.originalAvailabilityId ?? booking.availabilityId,
        originalDate:           booking.originalDate           ?? booking.date,
        rescheduledAt:          new Date(),
      },
    });

    return {
      id:             updated.id,
      availabilityId: updated.availabilityId,
      adminId:        updated.adminId,
      userId:         updated.userId,
      date:           updated.date.toISOString().slice(0, 10),
      startTime:      newSlot.startTime,
      endTime:        newSlot.endTime,
      status:         updated.status,
      meetLink:       updated.meetLink,
      expiresAt:      updated.expiresAt,
      createdAt:      updated.createdAt,
    };
  }
}

export default new BookingService();
