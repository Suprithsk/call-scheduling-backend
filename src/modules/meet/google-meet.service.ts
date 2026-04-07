import { google } from "googleapis";
import { randomUUID } from "crypto";

const ADMIN_EMAIL = process.env.ADMIN_EMAIL ?? "";

function getOAuthClient() {
  const client = new google.auth.OAuth2(
    process.env.GOOGLE_CLIENT_ID,
    process.env.GOOGLE_CLIENT_SECRET,
    process.env.GOOGLE_REDIRECT_URI ?? "https://developers.google.com/oauthplayground",
  );

  client.setCredentials({
    refresh_token: process.env.GOOGLE_REFRESH_TOKEN,
  });

  return client;
}

export interface CreateMeetOptions {
  startTime: Date;
  endTime: Date;
  title?: string;
  customerEmail?: string;
  customerName?: string;
}

export interface CreateMeetResult {
  meetLink: string;
  eventId: string;
}

export async function createMeetLink(options: CreateMeetOptions): Promise<CreateMeetResult> {
  const auth = getOAuthClient();
  const calendar = google.calendar({ version: "v3", auth });

  const { customerEmail, customerName, startTime, endTime, title } = options;

  const attendees: { email: string; displayName: string }[] = [
    { email: ADMIN_EMAIL, displayName: "Host" },
  ];
  if (customerEmail && customerName) {
    attendees.push({ email: customerEmail, displayName: customerName });
  }

  const response = await calendar.events.insert({
    calendarId: "primary",
    conferenceDataVersion: 1,
    sendUpdates: "all",
    requestBody: {
      summary: title ?? (customerName ? `Call with ${customerName}` : "Session"),
      start: { dateTime: startTime.toISOString(), timeZone: "UTC" },
      end:   { dateTime: endTime.toISOString(),   timeZone: "UTC" },
      attendees,
      conferenceData: {
        createRequest: {
          requestId: randomUUID(),
          conferenceSolutionKey: { type: "hangoutsMeet" },
        },
      },
    },
  });

  const meetLink = response.data.hangoutLink;
  const eventId  = response.data.id;
  if (!meetLink || !eventId) {
    throw new Error(
      "Google Calendar did not return a Meet link. Ensure Calendar API is enabled and OAuth scopes include calendar.events.",
    );
  }

  return { meetLink, eventId };
}

export async function deleteMeetEvent(eventId: string): Promise<void> {
  const auth = getOAuthClient();
  const calendar = google.calendar({ version: "v3", auth });

  await calendar.events.delete({
    calendarId: "primary",
    eventId,
    sendUpdates: "all", // notifies attendees of cancellation
  });
}

export interface UpdateMeetOptions {
  eventId: string;
  startTime: Date;
  endTime: Date;
}

export async function updateMeetEvent(options: UpdateMeetOptions): Promise<void> {
  const auth = getOAuthClient();
  const calendar = google.calendar({ version: "v3", auth });

  await calendar.events.patch({
    calendarId: "primary",
    eventId: options.eventId,
    conferenceDataVersion: 1,
    sendUpdates: "all", // notifies attendees of the new time
    requestBody: {
      start: { dateTime: options.startTime.toISOString(), timeZone: "UTC" },
      end:   { dateTime: options.endTime.toISOString(),   timeZone: "UTC" },
    },
  });
}
