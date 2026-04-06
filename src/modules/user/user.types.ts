export interface RegisterDto {
  email: string;
  name: string;
  password: string;
}

export interface LoginDto {
  email: string;
  password: string;
}

export interface UserAuthResponse {
  token: string;
  user: {
    id: string;
    email: string;
    name: string | null;
    isActive: boolean;
  };
}

export interface EnrollResult {
  id: string;
  courseId: string;
  userId: string;
  enrolledAt: Date;
}

export interface EnrolledCourseItem {
  enrollmentId: string;
  enrolledAt: Date;
  course: {
    id: string;
    title: string;
    description: string | null;
    price: number;
    capacity: number;
    sessionCount: number;
    startDate: Date;
    sessionsGenerated: number;
  };
}

export interface UserSessionItem {
  id: string;
  title: string;
  startTime: Date;
  endTime: Date;
  meetLink: string | null;
  status: "upcoming" | "completed";
}

export interface PublicCourseItem {
  id: string;
  title: string;
  description: string | null;
  price: number;
  capacity: number;
  sessionCount: number;
  startDate: Date;
  sessionsGenerated: number;
  createdAt: Date;
}

export interface PublicCourseRuleItem {
  id: string;
  recurrenceType: string;
  interval: number;
  dayOfWeek: number | null;
  startTime: string;
  duration: number;
}

export interface PublicCourseDetail {
  id: string;
  title: string;
  description: string | null;
  price: number;
  capacity: number;
  sessionCount: number;
  sessionTitles: string[];
  startDate: Date;
  createdAt: Date;
  scheduleRules: PublicCourseRuleItem[];
}
