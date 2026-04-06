import prisma from "../../config/prisma.js";
import type {
  AvailabilitySlotInput,
  BulkCreateResult,
  AvailabilityResponse,
  BlockSlotDto,
  BlockSlotResponse,
  AvailableSlotForDate,
} from "./availability.types.js";

const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;

function parseDate(dateStr: string): Date {
  if (!ISO_DATE.test(dateStr))
    throw Object.assign(new Error(`Invalid date "${dateStr}". Expected YYYY-MM-DD.`), { status: 400 });
  return new Date(dateStr + "T00:00:00.000Z");
}

const HH_MM = /^([01]\d|2[0-3]):[0-5]\d$/;

function validateSlots(slots: AvailabilitySlotInput[]): string | null {
  for (const slot of slots) {
    if (!Number.isInteger(slot.dayOfWeek) || slot.dayOfWeek < 0 || slot.dayOfWeek > 6)
      return `Invalid dayOfWeek: ${slot.dayOfWeek}. Must be 0 (Sun) – 6 (Sat).`;
    if (!HH_MM.test(slot.startTime))
      return `Invalid startTime "${slot.startTime}". Expected HH:mm.`;
    if (!HH_MM.test(slot.endTime))
      return `Invalid endTime "${slot.endTime}". Expected HH:mm.`;
    if (slot.startTime >= slot.endTime)
      return `startTime must be before endTime for dayOfWeek ${slot.dayOfWeek}.`;
  }
  return null;
}

export class AvailabilityService {
  /**
   * Bulk-create availability slots for an admin.
   * Slots that already exist (same adminId + dayOfWeek + startTime + endTime)
   * are silently skipped — no error, no overwrite.
   */
  async bulkCreate(
    adminId: string,
    slots: AvailabilitySlotInput[]
  ): Promise<BulkCreateResult> {
    const error = validateSlots(slots);
    if (error) throw Object.assign(new Error(error), { status: 400 });

    const existingCount = await prisma.availability.count({ where: { adminId } });

    await prisma.availability.createMany({
      data: slots.map((s) => ({
        adminId,
        dayOfWeek: s.dayOfWeek,
        startTime: s.startTime,
        endTime: s.endTime,
      })),
      skipDuplicates: true, // ON CONFLICT DO NOTHING
    });

    const allSlots = await prisma.availability.findMany({
      where: { adminId },
      orderBy: [{ dayOfWeek: "asc" }, { startTime: "asc" }],
    });

    const newCount = allSlots.length - existingCount;

    return {
      created: newCount,
      skipped: slots.length - newCount,
      slots: allSlots as AvailabilityResponse[],
    };
  }

  /** Get all configured slots for an admin */
  async getByAdmin(adminId: string): Promise<AvailabilityResponse[]> {
    return prisma.availability.findMany({
      where: { adminId },
      orderBy: [{ dayOfWeek: "asc" }, { startTime: "asc" }],
    });
  }

  /**
   * Return open slots for a specific calendar date.
   * Filters out slots that are blocked (AvailabilityBlock) or already booked (Booking).
   */
  async getSlotsForDate(
    adminEmail: string,
    dateStr: string
  ): Promise<AvailableSlotForDate[]> {
    const date = parseDate(dateStr);
    const dayOfWeek = date.getUTCDay(); // 0=Sun … 6=Sat

    const admin = await prisma.admin.findUnique({ where: { email: adminEmail } });
    if (!admin)
      throw Object.assign(new Error(`Admin not found for email "${adminEmail}".`), { status: 404 });

    const slots = await prisma.availability.findMany({
      where: { adminId: admin.id, dayOfWeek },
      include: {
        blocks: { where: { date } },   // any block for this exact date
        bookings: { where: { date } }, // any confirmed/pending booking for this date
      },
      orderBy: { startTime: "asc" },
    });

    return slots
      .filter((s) => s.blocks.length === 0 && s.bookings.length === 0)
      .map((s) => ({ id: s.id, startTime: s.startTime, endTime: s.endTime }));
  }

  /**
   * Block a specific availability slot for a specific date.
   * Idempotent: if a block already exists for this slot+date, returns it.
   */
  async blockSlot(adminId: string, dto: BlockSlotDto): Promise<BlockSlotResponse> {
    const date = parseDate(dto.date);

    // Verify the slot belongs to this admin
    const slot = await prisma.availability.findUnique({
      where: { id: dto.availabilityId },
    });
    if (!slot || slot.adminId !== adminId)
      throw Object.assign(new Error("Availability slot not found."), { status: 404 });

    const block = await prisma.availabilityBlock.upsert({
      where: { availabilityId_date: { availabilityId: dto.availabilityId, date } },
      create: { availabilityId: dto.availabilityId, date, reason: dto.reason ?? null },
      update: { reason: dto.reason ?? null }, // update reason if re-blocked
    });

    return {
      id: block.id,
      availabilityId: block.availabilityId,
      date: block.date.toISOString().slice(0, 10),
      reason: block.reason,
    };
  }

  /**
   * Remove a block for a specific availability slot + date.
   */
  async unblockSlot(
    adminId: string,
    availabilityId: string,
    dateStr: string
  ): Promise<void> {
    const date = parseDate(dateStr);

    // Verify ownership
    const slot = await prisma.availability.findUnique({ where: { id: availabilityId } });
    if (!slot || slot.adminId !== adminId)
      throw Object.assign(new Error("Availability slot not found."), { status: 404 });

    const deleted = await prisma.availabilityBlock.deleteMany({
      where: { availabilityId, date },
    });
    if (deleted.count === 0)
      throw Object.assign(new Error("No block found for this slot and date."), { status: 404 });
  }
}

export default new AvailabilityService();
