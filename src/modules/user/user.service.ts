import bcrypt from "bcryptjs";
import prisma from "../../config/prisma.js";
import { generateUserToken } from "../../middleware/auth.middleware.js";
import type {
  RegisterDto,
  LoginDto,
  UserAuthResponse,
  EnrollResult,
  EnrolledCourseItem,
  UserSessionItem,
  PublicCourseItem,
  PublicCourseDetail,
} from "./user.types.js";

const SALT_ROUNDS = 10;

export class UserService {
  async register(dto: RegisterDto): Promise<UserAuthResponse> {
    if (!dto.email?.trim())    throw Object.assign(new Error('"email" is required.'), { status: 400 });
    if (!dto.name?.trim())     throw Object.assign(new Error('"name" is required.'), { status: 400 });
    if (!dto.password?.trim()) throw Object.assign(new Error('"password" is required.'), { status: 400 });
    if (dto.password.length < 8)
      throw Object.assign(new Error('"password" must be at least 8 characters.'), { status: 400 });

    const hashed = await bcrypt.hash(dto.password, SALT_ROUNDS);
    const email  = dto.email.trim().toLowerCase();

    const existing = await prisma.user.findUnique({ where: { email } });

    if (existing?.isActive) {
      throw Object.assign(new Error("An account with this email already exists."), { status: 409 });
    }

    const user = existing
      ? await prisma.user.update({
          where: { id: existing.id },
          data: { name: dto.name.trim(), password: hashed, isActive: true },
        })
      : await prisma.user.create({
          data: { email, name: dto.name.trim(), password: hashed, isActive: true },
        });

    return {
      token: generateUserToken(user.id),
      user:  { id: user.id, email: user.email, name: user.name, isActive: user.isActive },
    };
  }

  async login(dto: LoginDto): Promise<UserAuthResponse> {
    if (!dto.email?.trim())    throw Object.assign(new Error('"email" is required.'), { status: 400 });
    if (!dto.password?.trim()) throw Object.assign(new Error('"password" is required.'), { status: 400 });

    const email = dto.email.trim().toLowerCase();
    const user  = await prisma.user.findUnique({ where: { email } });

    if (!user || !user.isActive || !user.password) {
      throw Object.assign(new Error("Invalid email or password."), { status: 401 });
    }

    const valid = await bcrypt.compare(dto.password, user.password);
    if (!valid) throw Object.assign(new Error("Invalid email or password."), { status: 401 });

    return {
      token: generateUserToken(user.id),
      user:  { id: user.id, email: user.email, name: user.name, isActive: user.isActive },
    };
  }

  async enroll(userId: string, courseId: string): Promise<EnrollResult> {
    const course = await prisma.course.findUnique({
      where: { id: courseId },
      select: { id: true, capacity: true, _count: { select: { enrollments: true } } },
    });

    if (!course) {
      throw Object.assign(new Error("Course not found."), { status: 404 });
    }

    if (course._count.enrollments >= course.capacity) {
      throw Object.assign(new Error("Course is at full capacity."), { status: 409 });
    }

    try {
      const enrollment = await prisma.enrollment.create({
        data: { userId, courseId },
      });
      return enrollment;
    } catch (err: unknown) {
      const e = err as { code?: string };
      if (e.code === "P2002") {
        throw Object.assign(new Error("You are already enrolled in this course."), { status: 409 });
      }
      throw err;
    }
  }

  async getEnrollments(userId: string): Promise<EnrolledCourseItem[]> {
    const enrollments = await prisma.enrollment.findMany({
      where: { userId },
      orderBy: { enrolledAt: "desc" },
      include: {
        course: {
          select: {
            id: true,
            title: true,
            description: true,
            price: true,
            capacity: true,
            sessionCount: true,
            startDate: true,
            _count: { select: { sessions: true } },
          },
        },
      },
    });

    return enrollments.map((e) => ({
      enrollmentId: e.id,
      enrolledAt: e.enrolledAt,
      course: {
        id: e.course.id,
        title: e.course.title,
        description: e.course.description,
        price: e.course.price,
        capacity: e.course.capacity,
        sessionCount: e.course.sessionCount,
        startDate: e.course.startDate,
        sessionsGenerated: e.course._count.sessions,
      },
    }));
  }

  async getEnrollmentSessions(userId: string, courseId: string): Promise<UserSessionItem[]> {
    const enrollment = await prisma.enrollment.findUnique({
      where: { userId_courseId: { userId, courseId } },
    });

    if (!enrollment) {
      throw Object.assign(new Error("You are not enrolled in this course."), { status: 403 });
    }

    const sessions = await prisma.session.findMany({
      where: { courseId },
      orderBy: { startTime: "asc" },
    });

    const now = new Date();
    return sessions.map((s) => ({
      id: s.id,
      title: s.title,
      startTime: s.startTime,
      endTime: s.endTime,
      meetLink: s.meetLink,
      status: s.startTime > now ? "upcoming" : "completed",
    }));
  }

  async getCourseById(courseId: string): Promise<PublicCourseDetail> {
    const course = await prisma.course.findUnique({
      where: { id: courseId },
      include: { scheduleRules: true },
    });

    if (!course) {
      throw Object.assign(new Error("Course not found."), { status: 404 });
    }

    return {
      id: course.id,
      title: course.title,
      description: course.description,
      price: course.price,
      capacity: course.capacity,
      sessionCount: course.sessionCount,
      sessionTitles: course.sessionTitles,
      startDate: course.startDate,
      createdAt: course.createdAt,
      scheduleRules: course.scheduleRules.map((r) => ({
        id: r.id,
        recurrenceType: r.recurrenceType,
        interval: r.interval,
        dayOfWeek: r.dayOfWeek,
        startTime: r.startTime,
        duration: r.duration,
      })),
    };
  }

  async browseCourses(): Promise<PublicCourseItem[]> {
    const courses = await prisma.course.findMany({
      orderBy: { createdAt: "desc" },
      select: {
        id: true,
        title: true,
        description: true,
        price: true,
        capacity: true,
        sessionCount: true,
        startDate: true,
        createdAt: true,
        _count: { select: { sessions: true } },
      },
    });

    return courses.map((c) => ({
      id: c.id,
      title: c.title,
      description: c.description,
      price: c.price,
      capacity: c.capacity,
      sessionCount: c.sessionCount,
      startDate: c.startDate,
      createdAt: c.createdAt,
      sessionsGenerated: c._count.sessions,
    }));
  }
}

export default new UserService();
