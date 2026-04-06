import type { RecurrenceType } from "@prisma/client";

export interface ScheduleRuleInput {
  recurrenceType: RecurrenceType;  // "WEEKLY" | "DAILY"
  dayOfWeek?: number;              // 0–6, required when recurrenceType = WEEKLY
  startTime: string;               // "HH:mm" UTC
  duration: number;                // minutes
  interval?: number;               // every N weeks/days, default 1
}

export interface CreateCourseDto {
  title: string;
  description?: string;
  price: number;           // in paise
  capacity: number;
  sessionCount: number;
  sessionTitles: string[]; // length must equal sessionCount
  startDate: string;       // "YYYY-MM-DD" — when to start generating sessions
  scheduleRules: ScheduleRuleInput[];
}

export interface CourseRuleResponse {
  id: string;
  recurrenceType: RecurrenceType;
  dayOfWeek: number | null;
  startTime: string;
  duration: number;
  interval: number;
}

export interface UpdateCourseDto {
  // Metadata — always updatable
  title?: string;
  description?: string | null;
  price?: number;
  capacity?: number;
  sessionCount?: number;
  sessionTitles?: string[];
  // Structural — only updatable when startDate has NOT passed
  startDate?: string;
  scheduleRules?: ScheduleRuleInput[];
}

export interface SessionResponse {
  id: string;
  courseId: string;
  title: string;
  startTime: Date;
  endTime: Date;
  meetLink: string | null;
}

export interface PreviewSession {
  index: number;
  title: string;
  date: string;      // "YYYY-MM-DD"
  day: string;       // "Saturday"
  startTime: string; // ISO
  endTime: string;   // ISO
}

export interface PreviewSessionsResult {
  sessionCount: number;
  sessions: PreviewSession[];
}

export interface GenerateSessionsResult {
  generated: number;
  sessions: SessionResponse[];
}

export interface EnrollmentItem {
  id: string;
  enrolledAt: Date;
  user: {
    id: string;
    email: string;
    name: string | null;
    isActive: boolean;
  };
}

export interface SessionListItem {
  id: string;
  title: string;
  startTime: Date;
  endTime: Date;
  meetLink: string | null;
  status: "upcoming" | "completed";
}

export interface CourseListItem {
  id: string;
  title: string;
  description: string | null;
  price: number;
  capacity: number;
  sessionCount: number;
  startDate: Date;
  sessionsGenerated: number;  // how many sessions have been created so far
  createdAt: Date;
}

export interface CourseResponse {
  id: string;
  adminId: string;
  title: string;
  description: string | null;
  price: number;
  capacity: number;
  sessionCount: number;
  sessionTitles: string[];
  startDate: Date;
  scheduleRules: CourseRuleResponse[];
  createdAt: Date;
  updatedAt: Date;
}
