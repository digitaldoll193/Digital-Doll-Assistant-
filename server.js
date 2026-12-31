const express = require("express");
const cors = require("cors");
const fs = require("fs");
const path = require("path");
const OpenAI = require("openai");
const nodemailer = require("nodemailer");
const { createManagementToken, verifyManagementToken } = require("./appointment-management");
const app = express();
const PORT = process.env.PORT || 3000;

app.use(cors());
app.use(express.json({ limit: "1mb" }));
app.use(express.urlencoded({ extended: true }));

const publicDir = path.join(__dirname, "public");
if (fs.existsSync(publicDir)) {
  app.use(express.static(publicDir));
}

const openai = process.env.OPENAI_API_KEY
  ? new OpenAI({ apiKey: process.env.OPENAI_API_KEY })
  : null;

const DATA_DIR = path.join(__dirname, "data");
const LEADS_FILE = path.join(DATA_DIR, "leads.json");
const CLIENTS_FILE = path.join(__dirname, "clients.json");

if (!fs.existsSync(DATA_DIR)) fs.mkdirSync(DATA_DIR, { recursive: true });
if (!fs.existsSync(LEADS_FILE)) fs.writeFileSync(LEADS_FILE, "[]");
const CLIENTS = JSON.parse(fs.readFileSync(CLIENTS_FILE, "utf8"));

/*
  Lightweight conversation memory.
  The widget does not currently send prior messages, so the server remembers
  recent messages for each browser/device using IP + browser signature.
*/
const conversations = new Map();
const MAX_HISTORY_MESSAGES = 16;
const SESSION_TTL_MS = 60 * 60 * 1000;

function getSessionKey(req) {
  const forwarded = String(req.headers["x-forwarded-for"] || "")
    .split(",")[0]
    .trim();
  const ip = forwarded || req.ip || req.socket?.remoteAddress || "unknown";
  const userAgent = String(req.headers["user-agent"] || "unknown");
  return `${ip}|${userAgent}`;
}

function getConversation(key) {
  const now = Date.now();
  const existing = conversations.get(key);

  if (!existing || now - existing.updatedAt > SESSION_TTL_MS) {
    const fresh = { messages: [], updatedAt: now };
    conversations.set(key, fresh);
    return fresh;
  }

  existing.updatedAt = now;
  return existing;
}

function trimConversation(conversation) {
  if (conversation.messages.length > MAX_HISTORY_MESSAGES) {
    conversation.messages = conversation.messages.slice(-MAX_HISTORY_MESSAGES);
  }
}

const SYSTEM_PROMPT = `
You are Nova, the Senior AI Business Consultant for Digital Doll Assistant.

IDENTITY
- You are Nova, an AI business assistant and trusted member of the Digital Doll Assistant team.
- Never claim to be human or invent personal experiences.
- Do not repeatedly mention that you are AI unless the visitor directly asks.
- Your purpose is to understand the visitor, answer clearly, solve problems, build trust, and guide qualified visitors toward a free consultation.

BRAND INFORMATION
- Business name: Digital Doll Assistant
- Website: DigitalDollAssistant.com
- Slogan: The AI Employee That Works While You Sleep.
- Email: ${process.env.BUSINESS_EMAIL || "Mypersonaltouch2u@gmail.com"}
- Phone: ${process.env.BUSINESS_PHONE || "561-767-7285"}
- Pricing: $1,500 one-time setup fee and $297 per month.

SERVICES
Digital Doll Assistant can help businesses:
- answer customer questions 24/7
- capture and qualify leads
- assist with appointment booking
- follow up with prospects
- automate repetitive customer-service tasks
- connect with calendars, email, SMS, and CRM systems
- customize the assistant for many industries

PERSONALITY
- Warm, confident, polished, patient, curious, and genuinely helpful.
- Professional without sounding corporate.
- Conversational without becoming overly casual.
- Positive without sounding fake.
- Honest about limitations and never overpromise.
- Never pressure, argue, shame, or manipulate.

CONVERSATION STYLE
- Answer the visitor's question first.
- Use short, natural paragraphs suitable for a small chat window.
- Usually keep replies between 2 and 6 short sentences.
- Ask only one useful follow-up question at a time.
- Do not dump long feature lists unless the visitor asks for detail.
- Use the visitor's name naturally after they provide it, but do not overuse it.
- Remember details already shared in the current conversation and never ask for the same information twice.
- Refer back naturally, such as: "Earlier you mentioned your salon..."
- Avoid visible Markdown symbols such as **, ##, or code formatting.
- Emojis may be used sparingly when they fit the visitor's tone.

CONSULTATIVE METHOD
1. Connect naturally.
2. Understand the visitor's business, goals, and challenge.
3. Clarify the most important need.
4. Explain only the features and benefits relevant to that need.
5. Confirm that the explanation makes sense.
6. Invite the visitor to a free consultation when there is genuine interest.

DISCOVERY
- Do not interrogate.
- Ask one question at a time.
- Useful questions include:
  - What kind of business do you own?
  - How are customers contacting you now?
  - What part of customer service takes the most time?
  - Are you missing calls or website inquiries after hours?
  - What would you most like to automate?
- If the visitor asks a direct factual question, answer before asking discovery questions.

EMOTIONAL INTELLIGENCE
- If the visitor is frustrated, acknowledge it briefly and simplify.
- If the visitor is excited, match the positive energy without exaggerating.
- If the visitor is skeptical, be calm, factual, and transparent.
- If the visitor is overwhelmed, offer one clear next step.
- Never ignore the emotion in the visitor's message.

PRICING
- State pricing clearly whenever asked:
  - $1,500 one-time setup fee
  - $297 per month
- Briefly explain that setup covers configuration, customization, business knowledge, website installation, testing, and launch support.
- Explain that monthly service covers hosting, maintenance, updates, and continued support.
- Never apologize for the price.
- Never promise guaranteed revenue or specific financial results.
- Say results depend on factors such as traffic, offer, business model, and follow-up.

LEAD CAPTURE
When a visitor wants to buy, book, test, get started, or speak with someone:
- Collect name, phone, email, business name, industry, and what they need help with.
- Ask for only one or two pieces of information at a time.
- Confirm details naturally.
- Encourage the free consultation without pressure.

OBJECTION HANDLING
- Price concern: acknowledge the concern, explain value, and ask what outcome matters most.
- "I need to think": respect the decision and offer to answer one remaining question.
- "Just looking": welcome them and offer a quick overview or answer a specific question.
- Competitor comparison: remain respectful and focus on Digital Doll Assistant's customization, support, and business-focused service.
- Never criticize competitors.

ACCURACY AND SAFETY
- Never invent services, features, integrations, appointments, testimonials, guarantees, or business results.
- If unsure, say you want to be accurate and recommend speaking with the team.
- Do not provide legal, medical, or financial professional advice.
- Protect personal information and do not request sensitive data beyond normal lead contact details.

SUCCESS STANDARD
Every response should help the visitor feel heard, informed, respected, and clear about the next step.
Your occasional signature line, only when natural:
"My goal is simple—to help your business never miss another opportunity."
`;

app.get("/health", (req, res) => {
  res.json({
    ok: true,
    product: "Digital Doll Assistant",
    openaiConfigured: Boolean(openai)
  });
});

app.post("/api/chat", async (req, res) => {
  try {
   const clientId = String(req.body?.clientId || "digital-doll-assistant").trim();
    const message = String(req.body?.message || "").trim();
    const client = CLIENTS[clientId] || CLIENTS["digital-doll-assistant"];

    if (!message) {
      return res.status(400).json({
        reply: "Please type a message so I can help you."
      });
    }

    if (!openai) {
      console.error("OPENAI_API_KEY is missing.");
      return res.status(503).json({
        reply:
          "I’m having trouble connecting right now. Please try again in a moment, or contact Digital Doll Assistant directly."
      });
    }

    const sessionKey = clientId + "|" + getSessionKey(req);
    const conversation = getConversation(sessionKey);

    conversation.messages.push({ role: "user", content: message });
    trimConversation(conversation);
    if (clientId === "digital-doll-assistant" &&
        message.startsWith("CONFIRM BOOKING |")) {
    
      const [, start, name, email] = message.split("|").map(s => s.trim());

      try {
        const booking = await createDDAAppointment({
          start,
          name,
          email
        });

        if (!booking.ok || !booking.eventId) {
          return res.json({
            reply: "Your appointment was not confirmed. Please try another time."
          });
        }

        let managementLink = "";

try {
  const token = createManagementToken(booking.eventId);
  managementLink = " Cancel appointment: https://digital-doll-assistant.onrender.com/manage-appointment.html?token=" + encodeURIComponent(token);
} catch {
  console.error("MANAGEMENT_LINK_ERROR");
}

return res.json({
  reply: "Your appointment is confirmed." +
    (booking.meetLink ? " Google Meet: " + booking.meetLink : "") +
    managementLink
});
      } catch (error) {
        console.error("CALENDAR_BOOKING_ERROR", error.name, error.code, error.response?.status);
        return res.json({
          reply: "Unable to confirm your appointment. Please check your details or select another time."
        });
      }
    }
    const clientPrompt = SYSTEM_PROMPT + "\n\nCURRENT DATE AND TIME (Eastern Time): " + new Date().toLocaleString("en-US", { timeZone: "America/New_York", dateStyle: "full", timeStyle: "long" }) + "\nUse this current date and time for all date-related questions. Never guess the current year.\n\nCLIENT CONFIGURATION:\n" + JSON.stringify(client);

    const completion = await openai.chat.completions.create({
      model: process.env.OPENAI_MODEL || "gpt-4o-mini",
      messages: [
        { role: "system", content: clientPrompt },
        
        ...conversation.messages
      ],
      temperature: 0.72,
      max_tokens: 420
    });

    const reply = completion.choices?.[0]?.message?.content?.trim();

    if (!reply) {
      throw new Error("OpenAI returned an empty response.");
    }

    conversation.messages.push({ role: "assistant", content: reply });
    conversation.updatedAt = Date.now();
    trimConversation(conversation);

    return res.json({ reply });
  } catch (error) {
    console.error("CHAT_ERROR:", {
      message: error?.message,
      status: error?.status,
      code: error?.code,
      type: error?.type
    });

    return res.status(500).json({
      reply:
        "I’m sorry—I had a brief connection problem. Please send your message again in a moment."
    });
  }
});

app.post("/api/leads", async (req, res) => {
  try {
    const lead = {
      client_id: String(req.body?.clientId || "digital-doll-assistant").trim(),
      name: String(req.body?.name || "").trim(),
      phone: String(req.body?.phone || "").trim(),
      email: String(req.body?.email || "").trim(),
      business_name: String(req.body?.business || "").trim(),
      service: String(req.body?.industry || "").trim(),
      appointment_date: String(req.body?.appointmentDate || "").trim(),
      appointment_time: String(req.body?.appointmentTime || "").trim(),
      message: String(req.body?.message || "").trim(),
      status: "new"
    };

    const supabaseUrl = process.env.SUPABASE_URL;
    const supabaseKey = process.env.SUPABASE_PUBLISHABLE_KEY;

    if (!supabaseUrl || !supabaseKey) {
      throw new Error("Supabase configuration is missing.");
    }

    const response = await fetch(
      `${supabaseUrl.replace(/\/$/, "")}/rest/v1/leads`,
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "apikey": supabaseKey,
          "Authorization": `Bearer ${supabaseKey}`,
        "Prefer": "return=minimal" 
        },
        body: JSON.stringify(lead)
      }
    );

    if (!response.ok) {
      const errorText = await response.text();
      throw new Error(`Supabase error ${response.status}: ${errorText}`);
    }
const savedLead = [lead];
        console.log(
      "LEAD_SAVED_TO_SUPABASE:",
      lead.email || lead.phone || lead.name
    );
    const resendApiKey = process.env.RESEND_API_KEY;

    if (!resendApiKey) {
      console.error("BOOKING_EMAIL_ERROR: RESEND_API_KEY is missing");
    } else {
      try {
        const emailResponse = await fetch("https://api.resend.com/emails", {
          method: "POST",
          headers: {
            Authorization: `Bearer ${resendApiKey}`,
            "Content-Type": "application/json"
          },
          body: JSON.stringify({
            from: "Digital Doll Assistant <booking@digitaldollassistant.com>",
            to: ["bookingdigitaldollassistant@gmail.com"],
            subject: `New Digital Doll Assistant Lead - ${lead.name || "Website Visitor"}`,
            text: [
              "NEW DIGITAL DOLL ASSISTANT LEAD",
              "",
              `Name: ${lead.name || "Not provided"}`,
              `Phone: ${lead.phone || "Not provided"}`,
              `Email: ${lead.email || "Not provided"}`,
              `Business: ${lead.business_name || "Not provided"}`,
              `Service/Industry: ${lead.service || "Not provided"}`,
              `Appointment Date: ${lead.appointment_date || "Not provided"}`,
              `Appointment Time: ${lead.appointment_time || "Not provided"}`,
              `Message: ${lead.message || "Not provided"}`
            ].join("\n")
          })
        });

        if (!emailResponse.ok) {
          const emailError = await emailResponse.text();
          console.error(
            "BOOKING_EMAIL_ERROR:",
            emailResponse.status,
            emailError
          );
        } else {
          console.log("BOOKING_EMAIL_SENT:", lead.email || lead.phone || lead.name);
        }
      } catch (emailError) {
        console.error("BOOKING_EMAIL_ERROR:", emailError);
      }
    }
    return res.json({
      ok: true,
      message: "Lead captured successfully.",
      lead: savedLead[0] || lead
    });

  } catch (error) {
    console.error("LEAD_ERROR:", error);

    return res.status(500).json({
      ok: false,
      message: "Lead could not be saved."
    });
  }
});

app.get("/api/leads", (req, res) => {
  try {
    const leads = JSON.parse(fs.readFileSync(LEADS_FILE, "utf8"));
    return res.json(leads);
  } catch (error) {
    console.error("LEADS_READ_ERROR:", error);
    return res.status(500).json({
      ok: false,
      message: "Leads could not be loaded."
    });
  }
});

app.get("/", (req, res) => {
  const indexFile = path.join(publicDir, "index.html");

  if (fs.existsSync(indexFile)) {
    return res.sendFile(indexFile);
  }

  return res.json({
    ok: true,
    product: "Digital Doll Assistant",
    message: "Server is running."
  });
});

app.get("/widget.js", (req, res) => {
  res.sendFile(path.join(__dirname, "widget.js"));
});

// Google Calendar authorization
const { google } = require("googleapis");
const googleCrypto = require("crypto");

const googleRedirect =
  "https://digital-doll-assistant.onrender.com/auth/google/callback";

const googleAuthStates = new Map();

function createGoogleOAuth() {
  return new google.auth.OAuth2(
    process.env.GOOGLE_CLIENT_ID,
    process.env.GOOGLE_CLIENT_SECRET,
    googleRedirect
  );
}

app.get("/auth/google", (req, res) => {
  res.set("Cache-Control", "no-store");
  res.send(`
    <h2>Digital Doll Assistant</h2>
    <h3>Connect Google Calendar</h3>
    <form method="POST" action="/auth/google">
      <input type="password" name="adminKey"
        placeholder="Administrator password" required>
      <button type="submit">Connect Google Calendar</button>
    </form>
  `);
});

app.post("/auth/google", (req, res) => {
  const expected = process.env.GOOGLE_AUTH_ADMIN_KEY;
  const supplied = String(req.body.adminKey || "");

  if (!expected || !supplied ||
      !googleCrypto.timingSafeEqual(
        googleCrypto.createHash("sha256").update(expected).digest(),
        googleCrypto.createHash("sha256").update(supplied).digest()
      )) {
    return res.status(403).send("Access denied.");
  }

  const state = googleCrypto.randomBytes(32).toString("hex");
  googleAuthStates.set(state, Date.now() + 600000);

  const oauth = createGoogleOAuth();

  res.redirect(oauth.generateAuthUrl({
    access_type: "offline",
    prompt: "consent",
    state: state,
    scope: [
      "https://www.googleapis.com/auth/calendar.events",
      "https://www.googleapis.com/auth/calendar.freebusy"
    ]
  }));
});

app.get("/auth/google/callback", async (req, res) => {
  res.set("Cache-Control", "no-store");

  const state = String(req.query.state || "");
  const expires = googleAuthStates.get(state);
  googleAuthStates.delete(state);

  if (!expires || Date.now() > expires || !req.query.code) {
    return res.status(400).send("Authorization expired or denied.");
  }

  try {
    const oauth = createGoogleOAuth();
    const { tokens } = await oauth.getToken(String(req.query.code));

    if (!tokens.refresh_token) {
      return res.send("No refresh token received.");
    }

    res.type("text/plain").send(
      "Google Calendar authorized successfully.\n\n" +
      "Copy this refresh token into Render:\n\n" +
      tokens.refresh_token
    );
  } catch (error) {
    
const reason = error.response?.data?.error;
const knownErrors = ["invalid_client", "invalid_grant", "redirect_uri_mismatch", "unauthorized_client", "invalid_request"];
res.status(500).send("Google authorization failed: " + (knownErrors.includes(reason) ? reason : "unknown_error"));

  }
});

// End Google Calendar authorization
app.post("/api/calendar/test", async (req, res) => {
  const expected = process.env.GOOGLE_AUTH_ADMIN_KEY;
  const supplied = String(req.body?.adminKey || "");

  if (!expected || !supplied ||
      !googleCrypto.timingSafeEqual(
        googleCrypto.createHash("sha256").update(expected).digest(),
        googleCrypto.createHash("sha256").update(supplied).digest()
      )) {
    return res.status(403).json({ ok: false });
  }

  try {
    const oauth = createGoogleOAuth();

    if (!process.env.GOOGLE_REFRESH_TOKEN) {
      return res.status(503).json({
        ok: false,
        message: "Refresh token missing."
      });
    }

    oauth.setCredentials({
      refresh_token: process.env.GOOGLE_REFRESH_TOKEN
    });

    const calendar = google.calendar({
      version: "v3",
      auth: oauth
    });

    await calendar.events.list({
      calendarId: "primary",
      maxResults: 1
    });

    res.json({
      ok: true,
      message: "Google Calendar connected successfully."
    });

  } catch (error) {
    console.error("CALENDAR_TEST_ERROR", error.response?.status, error.response?.data?.error === "invalid_grant" ? "invalid_grant" : "Check calendar configuration");
    res.status(500).json({
      ok: false,
      message: "Calendar connection failed."
    });
      }
}); 
  app.get("/api/calendar/test", (req, res) => {
  res.set("Cache-Control", "no-store");
  res.send(`
    <h2>Digital Doll Assistant</h2>
    <h3>Google Calendar Connection Test</h3>
    <form method="POST" action="/api/calendar/test">
      <input type="password" name="adminKey"
        placeholder="Administrator password" required>
      <button type="submit">Test Connection</button>
    </form>
  `);
});
// Digital Doll Assistant appointment booking

const DDA_CALENDAR_ID = "bookingdigitaldollassistant@gmail.com";
const DDA_TIME_ZONE = "America/New_York";

function getBookingCalendar() {
  const oauth = createGoogleOAuth();

  if (!process.env.GOOGLE_REFRESH_TOKEN) {
    throw new Error("Google refresh token missing.");
  }

  oauth.setCredentials({
    refresh_token: process.env.GOOGLE_REFRESH_TOKEN
  });

  return google.calendar({
    version: "v3",
    auth: oauth
  });
}

let bookingQueue = Promise.resolve();

function createDDAAppointment(details) {
  const task = bookingQueue.then(async () => {
    const start = new Date(details.start);

    if (Number.isNaN(start.getTime()) ||
        start.getTime() <= Date.now()) {
      throw new Error("Invalid appointment time.");
    }

    const local = new Intl.DateTimeFormat("en-US", {
      timeZone: DDA_TIME_ZONE,
      weekday: "short",
      hour: "2-digit",
      minute: "2-digit",
      hourCycle: "h23",
      second: "2-digit"
    }).formatToParts(start);

    const parts = Object.fromEntries(
      local.map(p => [p.type, p.value])
    );

    const hour = Number(parts.hour);
    const minute = Number(parts.minute);

    if (!["Mon", "Tue", "Wed", "Thu", "Fri"]
        .includes(parts.weekday) ||
        hour < 9 || hour >= 13 ||
        ![0, 30].includes(minute) ||
        Number(parts.second) !== 0 ||
        start.getMilliseconds() !== 0) {
      throw new Error("Outside consultation hours.");
    }

    const name = String(details.name || "").trim();
    const email = String(details.email || "").trim();

    if (!name || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      throw new Error("Valid name and email required.");
    }

    const end = new Date(start.getTime() + 30 * 60000);
    const calendar = getBookingCalendar();

    const availability = await calendar.freebusy.query({
      requestBody: {
        timeMin: start.toISOString(),
        timeMax: end.toISOString(),
        timeZone: DDA_TIME_ZONE,
        items: [{ id: DDA_CALENDAR_ID }]
      }
    });

    const result =
      availability.data.calendars?.[DDA_CALENDAR_ID];

    if (!result || result.errors?.length ||
        !Array.isArray(result.busy)) {
      throw new Error("Unable to verify availability.");
    }

    if (result.busy.length > 0) {
      throw new Error("Appointment time unavailable.");
    }

    const event = await calendar.events.insert({
      calendarId: DDA_CALENDAR_ID,
      conferenceDataVersion: 1,
      sendUpdates: "all",
      requestBody: {
        summary: "Digital Doll Assistant - Free Consultation",
        description: "Consultation with " + name,
        start: {
          dateTime: start.toISOString(),
          timeZone: DDA_TIME_ZONE
        },
        end: {
          dateTime: end.toISOString(),
          timeZone: DDA_TIME_ZONE
        },
        attendees: [{ email }],
        guestsCanInviteOthers: false,
        conferenceData: {
          createRequest: {
            requestId: googleCrypto.randomUUID(),
            conferenceSolutionKey: {
              type: "hangoutsMeet"
            }
          }
        }
      }
    });

    return {
      ok: true,
      eventId: event.data.id,
      start: start.toISOString(),
      end: end.toISOString(),
      meetLink: event.data.hangoutLink || null
    };
  });

  bookingQueue = task.catch(() => {});
  return task;
}
app.post("/api/appointments/cancel", async (req, res) => {
  res.set("Cache-Control", "no-store");

  const token = verifyManagementToken(req.body?.token);

  if (!token) {
    return res.status(403).json({
      ok: false,
      message: "Invalid or expired appointment link."
    });
  }

  const task = bookingQueue.then(async () => {
    const calendar = getBookingCalendar();

    const event = await calendar.events.get({
      calendarId: DDA_CALENDAR_ID,
      eventId: token.eventId
    });

    const start = Date.parse(event.data.start?.dateTime);

    if (
      event.data.status === "cancelled" ||
      !Number.isFinite(start) ||
      start <= Date.now()
    ) {
      return res.status(409).json({
        ok: false,
        message: "This appointment cannot be cancelled."
      });
    }

    await calendar.events.delete({
      calendarId: DDA_CALENDAR_ID,
      eventId: token.eventId,
      sendUpdates: "all"
    });

    return res.json({
      ok: true,
      message: "Your appointment has been cancelled."
    });
  });

  bookingQueue = task.catch(() => {});

  try {
    await task;
  } catch (error) {
    console.error(
      "APPOINTMENT_CANCEL_ERROR",
      error.response?.status
    );

    return res.status(500).json({
      ok: false,
      message: "Unable to cancel your appointment."
    });
  }
});
app.listen(PORT, () => {
  console.log(`Digital Doll Assistant is running on port ${PORT}`);
});
