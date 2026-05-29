import prisma from "../../config/prisma.js";
import { createMeetLink } from "../meet/google-meet.service.js";
import type {
  CreateCourseDto,
  UpdateCourseDto,
  CourseResponse,
  CourseListItem,
  EnrollmentItem,
  SessionListItem,
  GenerateSessionsResult,
  PreviewSessionsResult,
} from "./course.types.js";

const ISO_DATE  = /^\d{4}-\d{2}-\d{2}$/;
const HH_MM     = /^([01]\d|2[0-3]):[0-5]\d$/;
const DAY_NAMES = ["Sunday","Monday","Tuesday","Wednesday","Thursday","Friday","Saturday"];

// ─── Shared slot-walking logic ────────────────────────────────────────────────

interface SlotCandidate {
  date:      Date;    // midnight UTC
  startTime: string;  // "HH:mm"
  duration:  number;  // minutes
  dayOfWeek: number;
}

interface ChosenSlot extends SlotCandidate {
  index:     number;
  title:     string;
  startTime: string;
  endTime:   string;  // ISO string
  startISO:  string;  // ISO string
}

function buildChosenSlots(
  startDate:    Date,
  sessionCount: number,
  sessionTitles: string[],
  rules: { recurrenceType: string; dayOfWeek: number | null; startTime: string; duration: number; interval: number }[],
): ChosenSlot[] {
  const MAX_PER_RULE = sessionCount * 10;
  const candidates: SlotCandidate[] = [];

  for (const rule of rules) {
    const interval = rule.interval ?? 1;
    if (rule.recurrenceType === "WEEKLY") {
      const dow  = rule.dayOfWeek!;
      const cur  = new Date(startDate);
      const diff = (dow - cur.getUTCDay() + 7) % 7;
      cur.setUTCDate(cur.getUTCDate() + diff);
      for (let i = 0; i < MAX_PER_RULE; i++) {
        candidates.push({ date: new Date(cur), startTime: rule.startTime, duration: rule.duration, dayOfWeek: dow });
        cur.setUTCDate(cur.getUTCDate() + interval * 7);
      }
    } else {
      const cur = new Date(startDate);
      for (let i = 0; i < MAX_PER_RULE; i++) {
        candidates.push({ date: new Date(cur), startTime: rule.startTime, duration: rule.duration, dayOfWeek: cur.getUTCDay() });
        cur.setUTCDate(cur.getUTCDate() + interval);
      }
    }
  }

  candidates.sort((a, b) => {
    const dt = a.date.getTime() - b.date.getTime();
    return dt !== 0 ? dt : a.startTime.localeCompare(b.startTime);
  });

  const seen    = new Set<string>();
  const chosen: ChosenSlot[] = [];
  for (const c of candidates) {
    if (chosen.length >= sessionCount) break;
    const key = `${c.date.toISOString().slice(0, 10)}|${c.startTime}`;
    if (seen.has(key)) continue;
    seen.add(key);

    const [hh, mm] = c.startTime.split(":").map(Number);
    const start    = new Date(c.date);
    start.setUTCHours(hh, mm, 0, 0);
    const end      = new Date(start.getTime() + c.duration * 60_000);
    const i        = chosen.length;

    chosen.push({ ...c, index: i, title: sessionTitles[i], startISO: start.toISOString(), endTime: end.toISOString() });
  }

  if (chosen.length < sessionCount)
    throw Object.assign(
      new Error(`Rules only produce ${chosen.length} unique slots but sessionCount is ${sessionCount}. Add more rules or increase their intervals.`),
      { status: 400 },
    );

  return chosen;
}

function validateDto(dto: CreateCourseDto): string | null {
  if (!dto.title?.trim())
    return '"title" is required.';
  if (!Number.isInteger(dto.price) || dto.price < 0)
    return '"price" must be a non-negative integer (in paise).';
  if (!Number.isInteger(dto.capacity) || dto.capacity < 1)
    return '"capacity" must be a positive integer.';
  if (!Number.isInteger(dto.sessionCount) || dto.sessionCount < 1)
    return '"sessionCount" must be a positive integer.';
  if (!Array.isArray(dto.sessionTitles) || dto.sessionTitles.length !== dto.sessionCount)
    return `"sessionTitles" must be an array of exactly ${dto.sessionCount} strings.`;
  if (dto.sessionTitles.some((t) => !t?.trim()))
    return '"sessionTitles" must not contain empty strings.';
  if (!ISO_DATE.test(dto.startDate))
    return '"startDate" must be "YYYY-MM-DD".';
  if (!Array.isArray(dto.scheduleRules) || dto.scheduleRules.length === 0)
    return '"scheduleRules" must be a non-empty array.';

  for (const [i, rule] of dto.scheduleRules.entries()) {
    const prefix = `scheduleRules[${i}]`;
    if (!["WEEKLY", "DAILY"].includes(rule.recurrenceType))
      return `${prefix}.recurrenceType must be "WEEKLY" or "DAILY".`;
    if (rule.recurrenceType === "WEEKLY") {
      if (!Number.isInteger(rule.dayOfWeek) || (rule.dayOfWeek as number) < 0 || (rule.dayOfWeek as number) > 6)
        return `${prefix}.dayOfWeek must be 0–6 when recurrenceType is WEEKLY.`;
    }
    if (!HH_MM.test(rule.startTime))
      return `${prefix}.startTime must be "HH:mm".`;
    if (!Number.isInteger(rule.duration) || rule.duration < 1)
      return `${prefix}.duration must be a positive integer (minutes).`;
    if (rule.interval !== undefined && (!Number.isInteger(rule.interval) || rule.interval < 1))
      return `${prefix}.interval must be a positive integer.`;
  }

  // startDate must land on a day covered by at least one rule
  const startDayOfWeek = new Date(dto.startDate + "T00:00:00.000Z").getUTCDay();
  const hasDaily       = dto.scheduleRules.some((r) => r.recurrenceType === "DAILY");
  const weeklyDays     = dto.scheduleRules
    .filter((r) => r.recurrenceType === "WEEKLY")
    .map((r) => r.dayOfWeek as number);

  if (!hasDaily && !weeklyDays.includes(startDayOfWeek)) {
    const covered = weeklyDays.map((d) => DAY_NAMES[d]).join(", ");
    return `"startDate" (${dto.startDate}) is a ${DAY_NAMES[startDayOfWeek]}, but schedule rules only cover: ${covered}. Adjust "startDate" to one of those days.`;
  }

  return null;
}

export class CourseService {
  async getCourseById(adminId: string, courseId: string): Promise<CourseResponse> {
    const course = await prisma.course.findFirst({
      where: { id: courseId, adminId },
      include: { scheduleRules: true },
    });
    if (!course) throw Object.assign(new Error("Course not found."), { status: 404 });
    return course;
  }

  async getCourseSessions(adminId: string, courseId: string): Promise<SessionListItem[]> {
    const course = await prisma.course.findFirst({ where: { id: courseId, adminId } });
    if (!course) throw Object.assign(new Error("Course not found."), { status: 404 });

    const now = new Date();
    const sessions = await prisma.session.findMany({
      where: { courseId },
      orderBy: { startTime: "asc" },
      select: { id: true, title: true, startTime: true, endTime: true, meetLink: true },
    });

    return sessions.map((s) => ({
      ...s,
      status: s.startTime > now ? "upcoming" : "completed",
    }));
  }

  async getCourseEnrollments(adminId: string, courseId: string): Promise<EnrollmentItem[]> {
    // verify the course belongs to this admin
    const course = await prisma.course.findFirst({ where: { id: courseId, adminId } });
    if (!course) throw Object.assign(new Error("Course not found."), { status: 404 });

    return prisma.enrollment.findMany({
      where: { courseId },
      orderBy: { enrolledAt: "asc" },
      select: {
        id:         true,
        enrolledAt: true,
        user: {
          select: { id: true, email: true, name: true, isActive: true },
        },
      },
    });
  }

  async getCourses(adminId: string): Promise<CourseListItem[]> {
    const courses = await prisma.course.findMany({
      where: { adminId },
      orderBy: { createdAt: "desc" },
      select: {
        id:           true,
        title:        true,
        description:  true,
        price:        true,
        capacity:     true,
        sessionCount: true,
        startDate:    true,
        createdAt:    true,
        _count:       { select: { sessions: true } },
      },
    });

    return courses.map((c) => ({
      id:                c.id,
      title:             c.title,
      description:       c.description,
      price:             c.price,
      capacity:          c.capacity,
      sessionCount:      c.sessionCount,
      startDate:         c.startDate,
      sessionsGenerated: c._count.sessions,
      createdAt:         c.createdAt,
    }));
  }

  async updateCourse(adminId: string, courseId: string, dto: UpdateCourseDto): Promise<CourseResponse> {
    // 1. Ownership check
    const existing = await prisma.course.findFirst({
      where: { id: courseId, adminId },
      include: { scheduleRules: true },
    });
    if (!existing) throw Object.assign(new Error("Course not found."), { status: 404 });

    // 2. Block structural changes if sessions already exist or course has started
    const isChangingStructural = dto.startDate !== undefined || dto.scheduleRules !== undefined;
    if (isChangingStructural) {
      const sessionCount = await prisma.session.count({ where: { courseId } });
      if (sessionCount > 0) {
        throw Object.assign(
          new Error('Cannot change "startDate" or "scheduleRules" while sessions exist. Delete all sessions first.'),
          { status: 409 },
        );
      }

      const todayUTC = new Date();
      todayUTC.setUTCHours(0, 0, 0, 0);
      if (existing.startDate <= todayUTC) {
        throw Object.assign(
          new Error('Cannot change "startDate" or "scheduleRules" after the course has already started.'),
          { status: 400 },
        );
      }
    }

    // 3. Merge existing values with incoming patch, then run the same validateDto
    const merged: CreateCourseDto = {
      title:         dto.title         ?? existing.title,
      description:   dto.description   !== undefined ? dto.description ?? undefined : existing.description ?? undefined,
      price:         dto.price         ?? existing.price,
      capacity:      dto.capacity      ?? existing.capacity,
      sessionCount:  dto.sessionCount  ?? existing.sessionCount,
      sessionTitles: dto.sessionTitles ?? existing.sessionTitles,
      startDate:     dto.startDate     ?? existing.startDate.toISOString().slice(0, 10),
      scheduleRules: dto.scheduleRules ?? existing.scheduleRules.map((r) => ({
        recurrenceType: r.recurrenceType,
        dayOfWeek:      r.dayOfWeek ?? undefined,
        startTime:      r.startTime,
        duration:       r.duration,
        interval:       r.interval,
      })),
    };

    const error = validateDto(merged);
    if (error) throw Object.assign(new Error(error), { status: 400 });

    // 4. Persist — Prisma wraps nested writes in an implicit transaction
    const updatedCourse = await prisma.course.update({
      where: { id: courseId },
      data: {
        ...(dto.title         !== undefined && { title:         dto.title.trim() }),
        ...(dto.description   !== undefined && { description:   dto.description?.trim() ?? null }),
        ...(dto.price         !== undefined && { price:         dto.price }),
        ...(dto.capacity      !== undefined && { capacity:      dto.capacity }),
        ...(dto.sessionCount  !== undefined && { sessionCount:  dto.sessionCount }),
        ...(dto.sessionTitles !== undefined && { sessionTitles: dto.sessionTitles.map((t) => t.trim()) }),
        ...(dto.startDate     !== undefined && { startDate:     new Date(dto.startDate + "T00:00:00.000Z") }),
        ...(dto.scheduleRules !== undefined && {
          scheduleRules: {
            deleteMany: {},
            create: dto.scheduleRules.map((rule) => ({
              recurrenceType: rule.recurrenceType,
              dayOfWeek:      rule.dayOfWeek ?? null,
              startTime:      rule.startTime,
              duration:       rule.duration,
              interval:       rule.interval ?? 1,
            })),
          },
        }),
      },
      include: { scheduleRules: true },
    });

    return updatedCourse;
  }

  async previewSessions(adminId: string, courseId: string): Promise<PreviewSessionsResult> {
    const course = await prisma.course.findFirst({
      where: { id: courseId, adminId },
      include: { scheduleRules: true },
    });
    if (!course) throw Object.assign(new Error("Course not found."), { status: 404 });
    if (course.scheduleRules.length === 0)
      throw Object.assign(new Error("No schedule rules defined for this course."), { status: 400 });

    const startDate = new Date(course.startDate);
    startDate.setUTCHours(0, 0, 0, 0);

    const chosen = buildChosenSlots(startDate, course.sessionCount, course.sessionTitles, course.scheduleRules);

    return {
      sessionCount: course.sessionCount,
      sessions: chosen.map((c) => ({
        index:    c.index,
        title:    c.title,
        date:     c.date.toISOString().slice(0, 10),
        day:      DAY_NAMES[c.dayOfWeek],
        startTime: c.startISO,
        endTime:   c.endTime,
      })),
    };
  }

  async deleteAllSessions(adminId: string, courseId: string): Promise<{ deleted: number }> {
    const course = await prisma.course.findFirst({
      where: { id: courseId, adminId },
      select: { id: true, _count: { select: { enrollments: true } } },
    });
    if (!course) throw Object.assign(new Error("Course not found."), { status: 404 });
    if (course._count.enrollments > 0)
      throw Object.assign(new Error("Cannot delete sessions while users are enrolled in this course."), { status: 409 });

    const { count } = await prisma.session.deleteMany({ where: { courseId } });
    return { deleted: count };
  }

  async deleteSessionsByIds(adminId: string, courseId: string, sessionIds: string[]): Promise<{ deleted: number }> {
    const course = await prisma.course.findFirst({
      where: { id: courseId, adminId },
      select: { id: true, _count: { select: { enrollments: true } } },
    });
    if (!course) throw Object.assign(new Error("Course not found."), { status: 404 });
    if (course._count.enrollments > 0)
      throw Object.assign(new Error("Cannot delete sessions while users are enrolled in this course."), { status: 409 });

    const { count } = await prisma.session.deleteMany({
      where: { id: { in: sessionIds }, courseId },
    });
    return { deleted: count };
  }

  async generateSessions(adminId: string, courseId: string): Promise<GenerateSessionsResult> {
    // 1. Load course + rules, verify ownership
    const course = await prisma.course.findFirst({
      where: { id: courseId, adminId },
      include: { scheduleRules: true, sessions: { select: { id: true } } },
    });
    if (!course) throw Object.assign(new Error("Course not found."), { status: 404 });
    if (course.sessions.length > 0)
      throw Object.assign(new Error("Sessions already generated for this course. Delete existing sessions first."), { status: 409 });
    if (course.scheduleRules.length === 0)
      throw Object.assign(new Error("No schedule rules defined for this course."), { status: 400 });

    const startDate = new Date(course.startDate);
    startDate.setUTCHours(0, 0, 0, 0);

    // 2. Build sorted, deduped, capped slot list
    const chosen = buildChosenSlots(startDate, course.sessionCount, course.sessionTitles, course.scheduleRules);

    // 3. Resolve matching Availability rows (dayOfWeek + startTime)
    const uniqueSlotKeys = [...new Set(chosen.map((c) => `${c.dayOfWeek}|${c.startTime}`))];
    const availabilities = await prisma.availability.findMany({
      where: {
        adminId,
        OR: uniqueSlotKeys.map((k) => {
          const [dow, st] = k.split("|");
          return { dayOfWeek: Number(dow), startTime: st };
        }),
      },
    });

    const availabilityMap = new Map(availabilities.map((a) => [`${a.dayOfWeek}|${a.startTime}`, a]));

    for (const c of chosen) {
      if (!availabilityMap.has(`${c.dayOfWeek}|${c.startTime}`)) {
        throw Object.assign(
          new Error(`No availability slot found for ${DAY_NAMES[c.dayOfWeek]} at ${c.startTime}. Create it first via POST /api/availability.`),
          { status: 400 },
        );
      }
    }

    // 4. Generate Google Meet links for every session before DB write
    const meetLinks = await Promise.all(
      chosen.map((c) =>
        createMeetLink({
          title:     c.title,
          startTime: new Date(c.startISO),
          endTime:   new Date(c.endTime),
        })
          .then((r) => r.meetLink)
          .catch(() => null as string | null), // degrade gracefully if Google API is unavailable
      ),
    );

    // 5. Bulk create sessions + AvailabilityBlocks in one transaction
    const sessions = await prisma.$transaction(async (tx) => {
      const created = await tx.session.createManyAndReturn({
        data: chosen.map((c, i) => ({
          courseId:  course.id,
          title:     c.title,
          startTime: new Date(c.startISO),
          endTime:   new Date(c.endTime),
          meetLink:  meetLinks[i] ?? null,
        })),
      });

      await tx.availabilityBlock.createMany({
        data: created.map((session, i) => ({
          availabilityId: availabilityMap.get(`${chosen[i].dayOfWeek}|${chosen[i].startTime}`)!.id,
          date:           chosen[i].date,
          reason:         `Course: ${course.title}`,
          sessionId:      session.id,
        })),
      });

      return created;
    });

    return { generated: sessions.length, sessions };
  }

  async createCourse(adminId: string, dto: CreateCourseDto): Promise<CourseResponse> {
    const error = validateDto(dto);
    if (error) throw Object.assign(new Error(error), { status: 400 });

    const course = await prisma.course.create({
      data: {
        adminId,
        title:         dto.title.trim(),
        description:   dto.description?.trim() ?? null,
        price:         dto.price,
        capacity:      dto.capacity,
        sessionCount:  dto.sessionCount,
        sessionTitles: dto.sessionTitles.map((t) => t.trim()),
        startDate:     new Date(dto.startDate + "T00:00:00.000Z"),
        scheduleRules: {
          create: dto.scheduleRules.map((rule) => ({
            recurrenceType: rule.recurrenceType,
            dayOfWeek:      rule.dayOfWeek ?? null,
            startTime:      rule.startTime,
            duration:       rule.duration,
            interval:       rule.interval ?? 1,
          })),
        },
      },
      include: { scheduleRules: true },
    });

    return course;
  }
}

export default new CourseService();
