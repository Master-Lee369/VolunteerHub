// server/index.ts
import express from "express";
import cors from "cors";
import helmet from "helmet";
import path3 from "path";
import fs2 from "fs";
import { fileURLToPath as fileURLToPath3 } from "url";

// server/config/env.ts
import crypto from "crypto";
import dotenv from "dotenv";
dotenv.config();
var rawJwtSecret = process.env.JWT_SECRET?.trim();
var warnedMissingSecret = false;
var ephemeralJwtSecret = crypto.randomBytes(32).toString("hex");
function getJwtSecret() {
  if (rawJwtSecret && rawJwtSecret.length >= 16) {
    return rawJwtSecret;
  }
  if (!warnedMissingSecret) {
    warnedMissingSecret = true;
    console.warn(
      "[VolunteerHub] JWT_SECRET is unset or shorter than 16 characters; using an ephemeral in-memory secret for this process. Set JWT_SECRET in your environment for persistent sessions."
    );
  }
  return ephemeralJwtSecret;
}
var env = {
  NODE_ENV: process.env.NODE_ENV || "development",
  IS_PROD: process.env.NODE_ENV === "production",
  PORT: Number(process.env.PORT) || 3e3,
  HOST: "0.0.0.0",
  MONGODB_URI: process.env.MONGODB_URI?.trim() || "",
  APP_URL: process.env.APP_URL?.trim() || "",
  JWT_EXPIRES_IN: process.env.JWT_EXPIRES_IN?.trim() || "7d",
  SEED_ON_START: process.env.SEED_ON_START?.trim().toLowerCase() === "true"
};

// server/config/db.ts
import mongoose from "mongoose";
var isConnecting = false;
async function connectDB() {
  if (!env.MONGODB_URI) {
    console.warn(
      "[VolunteerHub] MONGODB_URI is not set. Database endpoints will remain unavailable until configured."
    );
    return false;
  }
  if (mongoose.connection.readyState === 1) {
    return true;
  }
  if (isConnecting) {
    return false;
  }
  isConnecting = true;
  try {
    mongoose.set("strictQuery", true);
    await mongoose.connect(env.MONGODB_URI, {
      serverSelectionTimeoutMS: 8e3
    });
    console.log("[VolunteerHub] Connected to MongoDB.");
    return true;
  } catch (err) {
    const msg = err instanceof Error ? err.message : "Unknown MongoDB connection error";
    console.error(`[VolunteerHub] MongoDB connection failed: ${msg}`);
    return false;
  } finally {
    isConnecting = false;
  }
}
function isDatabaseConnected() {
  return mongoose.connection.readyState === 1;
}
function getDatabaseState() {
  switch (mongoose.connection.readyState) {
    case 1:
      return "connected";
    case 2:
      return "connecting";
    case 3:
      return "disconnecting";
    default:
      return "disconnected";
  }
}

// server/seed.ts
import bcrypt from "bcryptjs";
import mongoose10 from "mongoose";
import path from "path";
import { fileURLToPath } from "url";

// server/models/User.ts
import mongoose2, { Schema } from "mongoose";
var userSchema = new Schema(
  {
    name: {
      type: String,
      required: true,
      trim: true,
      minlength: 2,
      maxlength: 100
    },
    email: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true,
      maxlength: 160
    },
    passwordHash: {
      type: String,
      required: true,
      select: false
    },
    role: {
      type: String,
      enum: ["volunteer", "coordinator"],
      required: true,
      index: true
    }
  },
  {
    timestamps: true,
    toJSON: {
      transform(_doc, ret) {
        ret.id = ret._id;
        delete ret._id;
        delete ret.__v;
        delete ret.passwordHash;
        return ret;
      }
    }
  }
);
var User = mongoose2.models.User || mongoose2.model("User", userSchema);

// server/models/VolunteerProfile.ts
import mongoose3, { Schema as Schema2 } from "mongoose";
var experienceSchema = new Schema2(
  {
    role: { type: String, required: true, trim: true, maxlength: 100 },
    organisation: { type: String, required: true, trim: true, maxlength: 120 },
    year: { type: String, required: true, trim: true, maxlength: 60 },
    description: { type: String, default: "", trim: true, maxlength: 500 }
  },
  { _id: false }
);
var volunteerProfileSchema = new Schema2(
  {
    user: {
      type: Schema2.Types.ObjectId,
      ref: "User",
      required: true,
      unique: true,
      index: true
    },
    bio: { type: String, default: "", trim: true, maxlength: 1e3 },
    city: { type: String, default: "", trim: true, maxlength: 80, index: true },
    phone: { type: String, default: "", trim: true, maxlength: 30 },
    avatar: { type: String, default: "", trim: true, maxlength: 28e4 },
    skills: { type: [String], default: [], index: true },
    interests: { type: [String], default: [] },
    availability: { type: [String], default: [] },
    experience: { type: [experienceSchema], default: [] }
  },
  {
    timestamps: true
  }
);
var VolunteerProfile = mongoose3.models.VolunteerProfile || mongoose3.model("VolunteerProfile", volunteerProfileSchema);

// server/models/Organisation.ts
import mongoose4, { Schema as Schema3 } from "mongoose";
var organisationSchema = new Schema3(
  {
    user: {
      type: Schema3.Types.ObjectId,
      ref: "User",
      required: true,
      unique: true,
      index: true
    },
    name: { type: String, default: "", trim: true, maxlength: 140 },
    description: { type: String, default: "", trim: true, maxlength: 1500 },
    website: { type: String, default: "", trim: true, maxlength: 300 },
    logo: { type: String, default: "", trim: true, maxlength: 28e4 }
  },
  {
    timestamps: true
  }
);
var Organisation = mongoose4.models.Organisation || mongoose4.model("Organisation", organisationSchema);

// server/models/Event.ts
import mongoose5, { Schema as Schema4 } from "mongoose";
var scheduleItemSchema = new Schema4(
  {
    time: { type: String, required: true, trim: true, maxlength: 40 },
    activity: { type: String, required: true, trim: true, maxlength: 200 }
  },
  { _id: false }
);
var eventRoleSchema = new Schema4(
  {
    name: { type: String, required: true, trim: true, maxlength: 100 },
    count: { type: Number, required: true, min: 1, max: 5e3, default: 1 },
    responsibilities: { type: String, default: "", trim: true, maxlength: 600 }
  },
  { _id: false }
);
var eventSchema = new Schema4(
  {
    coordinator: {
      type: Schema4.Types.ObjectId,
      ref: "User",
      required: true,
      index: true
    },
    slug: {
      type: String,
      trim: true,
      lowercase: true,
      maxlength: 180,
      sparse: true,
      unique: true
    },
    title: { type: String, required: true, trim: true, maxlength: 160 },
    description: { type: String, required: true, trim: true, maxlength: 4e3 },
    category: { type: String, required: true, trim: true, maxlength: 60, index: true },
    coverImage: { type: String, default: "", trim: true, maxlength: 42e4 },
    date: { type: Date, required: true, index: true },
    startTime: { type: String, required: true, trim: true, maxlength: 20 },
    endTime: { type: String, required: true, trim: true, maxlength: 20 },
    location: { type: String, required: true, trim: true, maxlength: 200 },
    isOnline: { type: Boolean, default: false },
    onlineLink: { type: String, default: "", trim: true, maxlength: 500 },
    volunteersNeeded: { type: Number, required: true, min: 1, max: 5e3 },
    roles: { type: [String], default: [] },
    roleDetails: { type: [eventRoleSchema], default: [] },
    skills: { type: [String], default: [], index: true },
    requirements: { type: String, default: "", trim: true, maxlength: 1500 },
    responsibilities: { type: [String], default: [] },
    schedule: { type: [scheduleItemSchema], default: [] },
    deadline: { type: Date },
    perks: { type: String, default: "", trim: true, maxlength: 1e3 },
    whatToBring: { type: String, default: "", trim: true, maxlength: 1e3 },
    applicantQuestion: { type: String, default: "", trim: true, maxlength: 500 },
    status: {
      type: String,
      enum: ["draft", "published", "closed"],
      default: "draft",
      index: true
    }
  },
  {
    timestamps: true
  }
);
eventSchema.index({ status: 1, date: 1 });
eventSchema.index({ title: "text", description: "text", location: "text", category: "text" });
var Event = mongoose5.models.Event || mongoose5.model("Event", eventSchema);

// server/models/Application.ts
import mongoose6, { Schema as Schema5 } from "mongoose";
var statusHistorySchema = new Schema5(
  {
    status: {
      type: String,
      enum: ["Reviewing", "Shortlisted", "Accepted", "Rejected"],
      required: true
    },
    at: { type: Date, required: true, default: Date.now }
  },
  { _id: false }
);
var applicationSchema = new Schema5(
  {
    event: {
      type: Schema5.Types.ObjectId,
      ref: "Event",
      required: true,
      index: true
    },
    volunteer: {
      type: Schema5.Types.ObjectId,
      ref: "User",
      required: true,
      index: true
    },
    message: { type: String, default: "", trim: true, maxlength: 1500 },
    status: {
      type: String,
      enum: ["Reviewing", "Shortlisted", "Accepted", "Rejected"],
      default: "Reviewing",
      index: true
    },
    statusHistory: { type: [statusHistorySchema], default: [] },
    notes: { type: String, default: "", trim: true, maxlength: 2e3 }
  },
  {
    timestamps: true
  }
);
applicationSchema.pre("save", function() {
  if (this.isNew) {
    const lastEntry = this.statusHistory[this.statusHistory.length - 1];
    if (!lastEntry || lastEntry.status !== this.status) {
      this.statusHistory.push({ status: this.status, at: /* @__PURE__ */ new Date() });
    }
  } else if (this.isModified("status")) {
    this.statusHistory.push({ status: this.status, at: /* @__PURE__ */ new Date() });
  }
});
applicationSchema.index({ event: 1, volunteer: 1 }, { unique: true });
var Application = mongoose6.models.Application || mongoose6.model("Application", applicationSchema);

// server/models/Notification.ts
import mongoose7, { Schema as Schema6 } from "mongoose";
var notificationSchema = new Schema6(
  {
    user: {
      type: Schema6.Types.ObjectId,
      ref: "User",
      required: true,
      index: true
    },
    type: { type: String, required: true, trim: true, maxlength: 60 },
    text: { type: String, required: true, trim: true, maxlength: 500 },
    read: { type: Boolean, default: false, index: true },
    link: { type: String, default: "", trim: true, maxlength: 300 }
  },
  {
    timestamps: true
  }
);
notificationSchema.index({ user: 1, read: 1, createdAt: -1 });
var Notification = mongoose7.models.Notification || mongoose7.model("Notification", notificationSchema);

// server/models/SavedEvent.ts
import mongoose8, { Schema as Schema7 } from "mongoose";
var savedEventSchema = new Schema7(
  {
    user: {
      type: Schema7.Types.ObjectId,
      ref: "User",
      required: true,
      index: true
    },
    event: {
      type: Schema7.Types.ObjectId,
      ref: "Event",
      required: true,
      index: true
    }
  },
  {
    timestamps: true
  }
);
savedEventSchema.index({ user: 1, event: 1 }, { unique: true });
var SavedEvent = mongoose8.models.SavedEvent || mongoose8.model("SavedEvent", savedEventSchema);

// server/models/Message.ts
import mongoose9, { Schema as Schema8 } from "mongoose";
var messageSchema = new Schema8(
  {
    application: {
      type: Schema8.Types.ObjectId,
      ref: "Application",
      required: true,
      index: true
    },
    from: {
      type: Schema8.Types.ObjectId,
      ref: "User",
      required: true
    },
    to: {
      type: Schema8.Types.ObjectId,
      ref: "User",
      required: true,
      index: true
    },
    text: { type: String, required: true, trim: true, maxlength: 2e3 }
  },
  {
    timestamps: true
  }
);
messageSchema.index({ application: 1, createdAt: 1 });
var Message = mongoose9.models.Message || mongoose9.model("Message", messageSchema);

// server/seed.ts
var BCRYPT_ROUNDS = 12;
var SEED_PASSWORD = process.env.SEED_DEMO_PASSWORD?.trim() || "VolunteerHub2026!";
var VOLUNTEER_EMAIL = "priya@volunteerhub.example";
var COORDINATOR_EMAIL = "arjun@volunteerhub.example";
var SECOND_COORDINATOR_EMAIL = "meera@volunteerhub.example";
function daysFromNow(days) {
  const d = /* @__PURE__ */ new Date();
  d.setHours(0, 0, 0, 0);
  d.setDate(d.getDate() + days);
  return d;
}
function nextSaturdayOffset() {
  const day = (/* @__PURE__ */ new Date()).getDay();
  return day === 6 ? 7 : (6 - day + 7) % 7 || 7;
}
async function seedDatabase() {
  let cachedHash = null;
  const getPasswordHash = async () => {
    if (!cachedHash) {
      cachedHash = await bcrypt.hash(SEED_PASSWORD, BCRYPT_ROUNDS);
    }
    return cachedHash;
  };
  const upsertDemoUser = async (email, name, role) => {
    const existing = await User.findOne({ email });
    if (existing) {
      return existing;
    }
    const created = await User.findOneAndUpdate(
      { email },
      {
        $setOnInsert: {
          name,
          email,
          passwordHash: await getPasswordHash(),
          role
        }
      },
      { upsert: true, new: true, setDefaultsOnInsert: true }
    );
    if (!created) {
      throw new Error(`Failed to upsert seeded user for ${email}.`);
    }
    return created;
  };
  const volunteer = await upsertDemoUser(VOLUNTEER_EMAIL, "Priya Nair", "volunteer");
  await VolunteerProfile.findOneAndUpdate(
    { user: volunteer._id },
    {
      $setOnInsert: {
        user: volunteer._id,
        bio: "Weekend community volunteer passionate about coastal clean-ups, youth mentoring, and neighbourhood food drives. St. John's First Aid certified and experienced leading 10-person volunteer pods.",
        city: "Mumbai, Maharashtra",
        phone: "+91 98200 11223",
        avatar: "",
        skills: ["First aid", "Crowd management", "Photography", "Teaching", "Translation"],
        interests: ["Environment", "Education", "Health", "Community"],
        availability: ["Weekends", "Early mornings"],
        experience: [
          {
            role: "Shoreline Pod Lead",
            organisation: "Green Earth Foundation",
            year: "2025 \u2013 Present",
            description: "Coordinated 10-person clean-up pods across Versova and Dadar beaches, managing safety briefings and waste sorting logs."
          },
          {
            role: "Weekend STEM Mentor",
            organisation: "Teach For India",
            year: "2024 \u2013 2025",
            description: "Taught foundational coding and science workshops for 25 middle-school students in Bandra East."
          }
        ]
      }
    },
    { upsert: true, new: true }
  );
  const coordinator = await upsertDemoUser(COORDINATOR_EMAIL, "Arjun Mehta", "coordinator");
  await Organisation.findOneAndUpdate(
    { user: coordinator._id },
    {
      $setOnInsert: {
        user: coordinator._id,
        name: "Bengaluru Runners & Civic Crew",
        description: "We organise high-energy community drives, marathons, STEM fairs, and health camps across Indian cities.",
        website: "https://volunteerhub.example/civic-crew",
        logo: ""
      }
    },
    { upsert: true, new: true }
  );
  const secondCoordinator = await upsertDemoUser(
    SECOND_COORDINATOR_EMAIL,
    "Meera Iyer",
    "coordinator"
  );
  await Organisation.findOneAndUpdate(
    { user: secondCoordinator._id },
    {
      $setOnInsert: {
        user: secondCoordinator._id,
        name: "Green Earth Collective",
        description: "Grassroots environmental restoration, animal welfare, disaster preparedness, and urban arts collective operating nationwide.",
        website: "https://volunteerhub.example/green-earth",
        logo: ""
      }
    },
    { upsert: true, new: true }
  );
  const sat = nextSaturdayOffset();
  const sampleEvents = [
    {
      coordinator: secondCoordinator._id,
      slug: "versova-beach-cleanup",
      title: "Versova Beach Clean-Up",
      description: "Join our flagship coastal restoration morning to clear single-use plastics and marine debris along Versova shoreline. Gloves, reusable sacks, and safety vests are provided at check-in.",
      category: "Environment",
      coverImage: "/assets/events/beach-cleanup.jpg",
      date: daysFromNow(sat),
      startTime: "06:30 AM",
      endTime: "10:30 AM",
      location: "Versova Beach, Mumbai",
      volunteersNeeded: 35,
      roles: ["Collection Pod Lead", "Waste Sorter", "Safety Marshal", "Photographer"],
      skills: ["Crowd management", "Photography", "Event setup"],
      requirements: "Bring a reusable water bottle, hat, and closed shoes suitable for wet sand.",
      responsibilities: [
        "Collect and segregate plastics, glass, and fishing gear across assigned beach zones",
        "Log total waste weights per category with zone coordinators",
        "Capture impact photos and assist first-time volunteers during safety briefing"
      ],
      schedule: [
        { time: "06:30 AM", activity: "Volunteer check-in and gear distribution" },
        { time: "07:00 AM", activity: "Safety huddle and coastal sweep" },
        { time: "09:30 AM", activity: "Waste weigh-in, sorting tally, and refreshments" }
      ],
      deadline: daysFromNow(Math.max(1, sat - 1)),
      status: "published"
    },
    {
      coordinator: coordinator._id,
      slug: "city-marathon-2026",
      title: "City Marathon 2026",
      description: "Help over 5,000 runners cross the finish line safely. We need energetic volunteers across hydration zones, route marshaling, medical support desks, and finisher medal distribution.",
      category: "Sports",
      coverImage: "/assets/events/marathon.jpg",
      date: daysFromNow(sat + 1),
      startTime: "05:30 AM",
      endTime: "11:00 AM",
      location: "Cubbon Park, Bengaluru",
      volunteersNeeded: 45,
      roles: ["Hydration Crew", "Route Marshal", "First Aid Desk", "Registration"],
      skills: ["First aid", "Crowd management", "Event setup"],
      requirements: "Comfortable standing outdoors for 4\u20135 hours. Closed sports shoes mandatory.",
      responsibilities: [
        "Hand out water and electrolyte cups quickly along assigned hydration stations",
        "Guide runners and keep road crossings safe and clear",
        "Alert on-site medical leads immediately if any runner needs assistance"
      ],
      schedule: [
        { time: "05:30 AM", activity: "Volunteer check-in and route briefing" },
        { time: "06:15 AM", activity: "Hydration station setup and barricading" },
        { time: "07:00 AM", activity: "Race flag-off and active shift support" },
        { time: "10:30 AM", activity: "Debrief, e-certificates, and breakfast" }
      ],
      deadline: daysFromNow(Math.max(1, sat)),
      status: "published"
    },
    {
      coordinator: coordinator._id,
      slug: "rural-stem-fair",
      title: "Rural Innovation & STEM Fair",
      description: "Mentor enthusiastic middle-school students presenting solar models, water-filter prototypes, and community art projects at our annual regional innovation fair.",
      category: "Education",
      coverImage: "/assets/events/stem-fair.jpg",
      date: daysFromNow(10),
      startTime: "09:00 AM",
      endTime: "03:00 PM",
      location: "Balgandharva Community Ground, Pune",
      volunteersNeeded: 25,
      roles: ["Student Mentor", "Translation Guide", "Booth Coordinator", "Tech Support"],
      skills: ["Teaching", "Translation", "Tech support", "Event setup"],
      requirements: "Fluency in English plus Hindi or Marathi is strongly helpful for guiding families.",
      responsibilities: [
        "Welcome visitors and translate project explanations between students and judges",
        "Troubleshoot laptop, projector, and simple circuit demos at student stalls",
        "Help distribute participation certificates and collect parent feedback"
      ],
      schedule: [
        { time: "09:00 AM", activity: "Volunteer huddle and stall assignments" },
        { time: "10:00 AM", activity: "Fair opens to schools, families, and judges" },
        { time: "01:00 PM", activity: "Lunch break and rotating booth coverage" },
        { time: "02:15 PM", activity: "Awards ceremony and group photograph" }
      ],
      deadline: daysFromNow(8),
      status: "published"
    },
    {
      coordinator: coordinator._id,
      slug: "chennai-food-bank",
      title: "Chennai Food Bank Packing Drive",
      description: "Pack nutritious weekly grain, lentil, and fresh produce kits distributed to 400+ families across South Chennai neighbourhoods.",
      category: "Community",
      coverImage: "/assets/events/food-bank.jpg",
      date: daysFromNow(13),
      startTime: "07:00 AM",
      endTime: "11:30 AM",
      location: "Gate B Warehouse, Adyar, Chennai",
      volunteersNeeded: 24,
      roles: ["Packing Line", "Kitchen Prep", "Dispatch Driver", "Inventory Lead"],
      skills: ["Cooking", "Driving", "Event setup"],
      requirements: "Wear comfortable cotton clothing suitable for warehouse packing. Hairnets provided.",
      responsibilities: [
        "Weigh, inspect, and seal dry ration and produce boxes accurately",
        "Prepare hot morning porridge trays for distribution staff",
        "Assist licensed drivers with loading labelled crates into dispatch vans"
      ],
      schedule: [
        { time: "07:00 AM", activity: "Hygiene briefing and station pairing" },
        { time: "07:30 AM", activity: "Assembly line packing and quality checks" },
        { time: "10:45 AM", activity: "Dispatch loading and warehouse clean-down" }
      ],
      deadline: daysFromNow(11),
      status: "published"
    },
    {
      coordinator: secondCoordinator._id,
      slug: "health-camp-delhi",
      title: "Neighbourhood Blood & Health Camp",
      description: "Support local doctors and nurses during a free community health screening covering blood pressure, diabetes checks, vision tests, and voluntary blood donation.",
      category: "Health",
      coverImage: "/assets/events/health-camp-delhi.jpg",
      date: daysFromNow(16),
      startTime: "08:00 AM",
      endTime: "02:00 PM",
      location: "Lajpat Nagar Civic Hall, New Delhi",
      volunteersNeeded: 28,
      roles: ["Triage Assistant", "Donor Hospitality", "Patient Translator", "Counselling Support"],
      skills: ["First aid", "Translation", "Counselling", "Crowd management"],
      requirements: "Calm, empathetic demeanor required. Basic first aid familiarity is preferred.",
      responsibilities: [
        "Guide residents smoothly from registration to screening booths",
        "Translate doctor guidance into Hindi or Punjabi for senior citizens",
        "Offer post-donation snacks, water, and reassurance in the recovery zone"
      ],
      schedule: [
        { time: "08:00 AM", activity: "Booth setup and clinical briefing" },
        { time: "09:00 AM", activity: "Community screening and blood donation drive" },
        { time: "01:30 PM", activity: "Supply count and closing debrief" }
      ],
      deadline: daysFromNow(14),
      status: "published"
    },
    {
      coordinator: secondCoordinator._id,
      slug: "stray-adoption-jaipur",
      title: "Stray Vaccination & Adoption Sunday",
      description: "Partner with city veterinarians to vaccinate street dogs, help families meet rescued puppies, and document animal profiles for adoption outreach.",
      category: "Animals",
      coverImage: "/assets/events/stray-adoption-jaipur.jpg",
      date: daysFromNow(19),
      startTime: "07:30 AM",
      endTime: "12:30 PM",
      location: "Central Park North Lawn, Jaipur",
      volunteersNeeded: 20,
      roles: ["Animal Handler", "Adoption Photographer", "Social Media Storyteller", "First Aid"],
      skills: ["Photography", "Social media", "First aid", "Driving"],
      requirements: "Comfort around calm dogs and cats is required. Full-sleeve shirts recommended.",
      responsibilities: [
        "Keep dogs calm and hydrated while awaiting veterinary check-ups",
        "Take bright portrait photos and short reels for adoption listings",
        "Help transport rescued animals safely to and from shelter kennels"
      ],
      schedule: [
        { time: "07:30 AM", activity: "Kennel arrival and vet safety walkthrough" },
        { time: "08:30 AM", activity: "Vaccination checks and adoption meet-and-greet" },
        { time: "12:00 PM", activity: "Record logging and shelter return" }
      ],
      deadline: daysFromNow(17),
      status: "published"
    },
    {
      coordinator: secondCoordinator._id,
      slug: "hebbal-tree-plantation",
      title: "Hebbal Lake Tree Plantation Morning",
      description: "Restore native canopy along the lake walking trail by planting 180 indigenous saplings. Spades, cocopeat, and compost bags are ready at the north gate.",
      category: "Environment",
      coverImage: "/assets/events/hebbal-tree-plantation.jpg",
      date: daysFromNow(23),
      startTime: "06:45 AM",
      endTime: "10:30 AM",
      location: "Hebbal Lake North Trail, Bengaluru",
      volunteersNeeded: 40,
      roles: ["Planting Crew", "Watering Team", "Check-in Host", "Documentation"],
      skills: ["Event setup", "Photography", "Social media"],
      requirements: "Wear closed shoes, sun protection, and clothes you do not mind getting dusty.",
      responsibilities: [
        "Dig and prepare pits along marked ecological spacing lines",
        "Plant, mulch, and deeply water each native sapling",
        "Tag trees and publish morning progress updates for community sponsors"
      ],
      schedule: [
        { time: "06:45 AM", activity: "Tool pickup and planting demonstration" },
        { time: "07:15 AM", activity: "Sapling plantation and mulching" },
        { time: "09:45 AM", activity: "Sapling count, breakfast, and sign-off" }
      ],
      deadline: daysFromNow(20),
      status: "published"
    },
    {
      coordinator: secondCoordinator._id,
      slug: "flood-readiness-kochi",
      title: "Monsoon Flood Readiness Workshop",
      description: "Build practical emergency response kits and lead neighbourhood preparedness drills covering safe evacuation, basic triage, and radio coordination.",
      category: "Disaster relief",
      coverImage: "/assets/events/flood-readiness-kochi.jpg",
      date: daysFromNow(27),
      startTime: "09:30 AM",
      endTime: "04:00 PM",
      location: "Ernakulam Town Hall, Kochi",
      volunteersNeeded: 30,
      roles: ["Kit Assembly Lead", "First Aid Trainer", "Logistics Driver", "Translator"],
      skills: ["First aid", "Driving", "Crowd management", "Translation"],
      requirements: "Ability to lift 8\u201310 kg supply cartons. First aid certification is a bonus.",
      responsibilities: [
        "Pack waterproof emergency kits with torches, water filters, and medicines",
        "Assist trainers during live mock evacuation and CPR demonstrations",
        "Coordinate Malayalam-to-English signage and route maps for ward leaders"
      ],
      schedule: [
        { time: "09:30 AM", activity: "Disaster risk orientation and team roles" },
        { time: "11:00 AM", activity: "Emergency kit assembly line" },
        { time: "01:30 PM", activity: "Mock triage and evacuation drill" },
        { time: "03:30 PM", activity: "Ward dispatch checklist and wrap-up" }
      ],
      deadline: daysFromNow(24),
      status: "published"
    },
    {
      coordinator: secondCoordinator._id,
      slug: "heritage-mural-kolkata",
      title: "Heritage Wall Mural Festival",
      description: "Collaborate with local illustrators and neighbourhood youth to paint vibrant civic murals celebrating regional crafts, rivers, and folk stories.",
      category: "Arts",
      coverImage: "/assets/events/heritage-mural-kolkata.jpg",
      date: daysFromNow(31),
      startTime: "08:00 AM",
      endTime: "02:00 PM",
      location: "Kumartuli Cultural Lane, Kolkata",
      volunteersNeeded: 22,
      roles: ["Wall Prep Crew", "Painting Guide", "Event Photographer", "Social Media"],
      skills: ["Event setup", "Photography", "Social media", "Teaching"],
      requirements: "No prior painting experience needed. Brushes, aprons, and water-based paints provided.",
      responsibilities: [
        "Prime wall sections and chalk grid outlines alongside lead artists",
        "Guide children and first-time participants through safe paint mixing",
        "Document time-lapse stories and artist interviews for exhibition boards"
      ],
      schedule: [
        { time: "08:00 AM", activity: "Drop-cloth setup and primer coating" },
        { time: "09:30 AM", activity: "Community mural painting blocks" },
        { time: "01:30 PM", activity: "Artist walk-through and cleanup" }
      ],
      deadline: daysFromNow(28),
      status: "published"
    },
    {
      coordinator: secondCoordinator._id,
      slug: "senior-digital-literacy",
      title: "Digital Literacy Bootcamp for Seniors",
      description: "Spend a rewarding afternoon teaching older adults how to use UPI safely, spot phishing scams, book medical appointments, and video call family.",
      category: "Education",
      coverImage: "/assets/events/senior-digital-literacy.jpg",
      date: daysFromNow(35),
      startTime: "02:00 PM",
      endTime: "05:30 PM",
      location: "Banjara Hills Library, Hyderabad",
      volunteersNeeded: 18,
      roles: ["1-on-1 Tech Buddy", "Workshop Facilitator", "Local Language Guide"],
      skills: ["Teaching", "Tech support", "Translation", "Counselling"],
      requirements: "Patience and comfort explaining smartphone settings step by step.",
      responsibilities: [
        "Pair with 2\u20133 seniors to practice essential apps on their own phones",
        "Help enable two-factor authentication and privacy locks",
        "Share printed Telugu/Hindi/English quick-reference cards"
      ],
      schedule: [
        { time: "02:00 PM", activity: "Welcome tea and participant pairing" },
        { time: "02:30 PM", activity: "Hands-on smartphone safety stations" },
        { time: "04:45 PM", activity: "Open Q&A and feedback cards" }
      ],
      deadline: daysFromNow(32),
      status: "published"
    },
    {
      coordinator: secondCoordinator._id,
      slug: "wellness-circle-mumbai",
      title: "Community Mental Wellness Circle",
      description: "Facilitate warm peer-support check-ins, mindfulness art tables, and resource booths connecting college students and working adults with free helplines.",
      category: "Health",
      coverImage: "/assets/events/wellness-circle-mumbai.jpg",
      date: daysFromNow(39),
      startTime: "10:00 AM",
      endTime: "01:30 PM",
      location: "Carter Road Amphitheatre, Mumbai",
      volunteersNeeded: 16,
      roles: ["Peer Listener", "Resource Desk Host", "Setup Crew", "Media Lead"],
      skills: ["Counselling", "Event setup", "Social media", "Translation"],
      requirements: "Must complete a 20-minute orientation call with our licensed psychologist lead.",
      responsibilities: [
        "Welcome guests warmly and share verified helpline resource booklets",
        "Co-facilitate small group gratitude journaling and breathing circles",
        "Maintain a calm, respectful, and strictly confidential environment"
      ],
      schedule: [
        { time: "10:00 AM", activity: "Circle setup and volunteer grounding huddle" },
        { time: "10:30 AM", activity: "Guided breathwork and peer listening tables" },
        { time: "01:00 PM", activity: "Closing reflections and debrief" }
      ],
      deadline: daysFromNow(36),
      status: "published"
    },
    {
      coordinator: secondCoordinator._id,
      slug: "youth-football-cup",
      title: "Youth Street Football Cup",
      description: "Organise a joyful one-day 5-a-side community football tournament for under-16 neighbourhood teams across East Ahmedabad.",
      category: "Sports",
      coverImage: "/assets/events/youth-football-cup.jpg",
      date: daysFromNow(44),
      startTime: "07:00 AM",
      endTime: "02:00 PM",
      location: "Sabarmati Riverfront Turf, Ahmedabad",
      volunteersNeeded: 26,
      roles: ["Scorekeeper", "Sideline First Aid", "Crowd Marshal", "Photographer"],
      skills: ["Crowd management", "First aid", "Event setup", "Photography"],
      requirements: "High energy, sports-friendly attitude, and ability to work in sunny outdoor shifts.",
      responsibilities: [
        "Check team rosters, manage match timers, and track group-stage scores",
        "Keep sidelines safe and hydrated for players and cheering parents",
        "Provide instant ice-pack/first-aid support for minor scrapes"
      ],
      schedule: [
        { time: "07:00 AM", activity: "Goalpost checks and team registration" },
        { time: "08:00 AM", activity: "Group stage fixtures" },
        { time: "12:30 PM", activity: "Semi-finals, final match, and trophy ceremony" }
      ],
      deadline: daysFromNow(41),
      status: "published"
    },
    {
      coordinator: secondCoordinator._id,
      slug: "wildlife-shelter-pune",
      title: "Urban Bird & Wildlife Shelter Maintenance",
      description: "Help repair enclosures, prepare fresh fruit and seed trays, and catalogue recovering birds and injured squirrels with certified wildlife rehabilitators.",
      category: "Animals",
      coverImage: "/assets/events/wildlife-shelter-pune.jpg",
      date: daysFromNow(49),
      startTime: "07:00 AM",
      endTime: "11:30 AM",
      location: "Katraj Rescue Centre, Pune",
      volunteersNeeded: 15,
      roles: ["Feed Prep Crew", "Enclosure Helper", "Record Logger", "Driver"],
      skills: ["Cooking", "Event setup", "Driving", "Tech support"],
      requirements: "Quiet voices inside rehab wards. Closed rubber-sole shoes required.",
      responsibilities: [
        "Chop fresh produce and prepare species-specific feeding bowls",
        "Clean, scrub, and restock outdoor aviary perches safely",
        "Digitise patient intake sheets into the centre tracking tablet"
      ],
      schedule: [
        { time: "07:00 AM", activity: "Sanitation check and keeper briefing" },
        { time: "07:45 AM", activity: "Feed prep and enclosure upkeep" },
        { time: "10:45 AM", activity: "Intake record updates and Q&A" }
      ],
      deadline: daysFromNow(46),
      status: "published"
    },
    {
      coordinator: secondCoordinator._id,
      slug: "night-shelter-kitchen",
      title: "Winter Night Shelter Meal Kitchen",
      description: "Cook and serve warm dal, rice, and seasonal vegetable meals to 250+ unhoused residents and night-shift workers near the central transit hub.",
      category: "Community",
      coverImage: "/assets/events/night-shelter-kitchen.jpg",
      date: daysFromNow(55),
      startTime: "04:30 PM",
      endTime: "08:30 PM",
      location: "Sealdah Community Kitchen, Kolkata",
      volunteersNeeded: 22,
      roles: ["Line Cook Assistant", "Meal Distributor", "Supply Driver", "Warmth Coordinator"],
      skills: ["Cooking", "Driving", "Crowd management", "Counselling"],
      requirements: "Wear closed shoes and bring a light scarf or apron. Gloves and masks provided.",
      responsibilities: [
        "Assist head cooks with vegetable chopping, tempering, and portion packing",
        "Serve hot meals with dignity and manage orderly queues at the shelter gate",
        "Check in with regulars needing blankets or referral cards to clinics"
      ],
      schedule: [
        { time: "04:30 PM", activity: "Kitchen prep and safety briefing" },
        { time: "06:00 PM", activity: "Meal packing and shelter distribution" },
        { time: "08:00 PM", activity: "Clean-up and inventory tally for next week" }
      ],
      deadline: daysFromNow(52),
      status: "published"
    }
  ];
  const eventIdBySlug = /* @__PURE__ */ new Map();
  let eventsCreated = 0;
  let eventsUpdated = 0;
  for (const eventData of sampleEvents) {
    const existing = await Event.findOne({
      $or: [{ slug: eventData.slug }, { title: eventData.title }]
    }).select("_id");
    if (existing) {
      await Event.updateOne({ _id: existing._id }, { $set: eventData });
      eventIdBySlug.set(eventData.slug, existing._id);
      eventsUpdated++;
    } else {
      const upserted = await Event.findOneAndUpdate(
        { slug: eventData.slug },
        { $set: eventData },
        { upsert: true, new: true, setDefaultsOnInsert: true }
      );
      if (upserted) {
        eventIdBySlug.set(eventData.slug, upserted._id);
      }
      eventsCreated++;
    }
  }
  const extraVolunteers = [
    {
      email: "rohan@volunteerhub.example",
      name: "Rohan Kulkarni",
      bio: "Logistics planner and weekend runner who has managed water stations at three city 10Ks.",
      city: "Bengaluru, Karnataka",
      phone: "+91 98450 22334",
      skills: ["Crowd management", "Event setup", "Driving"],
      interests: ["Sports", "Community"],
      availability: ["Weekends", "Early mornings"],
      experience: [
        {
          role: "Route Marshal",
          organisation: "Bengaluru 10K Trust",
          year: "2025",
          description: "Directed 1,200+ runners safely through MG Road junction shifts."
        }
      ]
    },
    {
      email: "sana@volunteerhub.example",
      name: "Sana Merchant",
      bio: "Documentary photographer and first-aid responder supporting civic festivals and marathons.",
      city: "Bengaluru, Karnataka",
      phone: "+91 98860 33445",
      skills: ["Photography", "First aid", "Social media"],
      interests: ["Sports", "Arts", "Health"],
      availability: ["Weekends"],
      experience: [
        {
          role: "Event Photographer",
          organisation: "RunForCause India",
          year: "2025",
          description: "Captured finisher galleries and hydration crew stories."
        },
        {
          role: "First Aid Buddy",
          organisation: "Red Cross Youth",
          year: "2024",
          description: "Provided sideline hydration and ice-pack response."
        }
      ]
    },
    {
      email: "ananya@volunteerhub.example",
      name: "Ananya Deshmukh",
      bio: "High-school science teacher passionate about rural STEM mentorship and bilingual translation.",
      city: "Pune, Maharashtra",
      phone: "+91 98230 44556",
      skills: ["Teaching", "Translation", "Tech support"],
      interests: ["Education", "Community"],
      availability: ["Weekends", "Afternoons"],
      experience: [
        {
          role: "Science Fair Judge",
          organisation: "Pune STEM Circle",
          year: "2025",
          description: "Mentored 18 student teams building solar and water models."
        }
      ]
    },
    {
      email: "vikram@volunteerhub.example",
      name: "Vikram Thapar",
      bio: "Supply-chain engineer volunteering on community kitchens, food packing drives, and setup crews.",
      city: "Chennai, Tamil Nadu",
      phone: "+91 98400 55667",
      skills: ["Event setup", "Driving", "Cooking"],
      interests: ["Community", "Disaster relief"],
      availability: ["Weekends", "Mornings"],
      experience: [
        {
          role: "Packing Line Coordinator",
          organisation: "Adyar Grain Bank",
          year: "2025",
          description: "Led morning packing shifts preparing 350 weekly family kits."
        }
      ]
    },
    {
      email: "neha@volunteerhub.example",
      name: "Neha Joshi",
      bio: "Software engineer who loves helping students debug hardware demos and guiding visitors.",
      city: "Pune, Maharashtra",
      phone: "+91 98220 66778",
      skills: ["Tech support", "Event setup", "Photography"],
      interests: ["Education", "Environment"],
      availability: ["Weekends"],
      experience: []
    },
    {
      email: "kabir@volunteerhub.example",
      name: "Kabir Patel",
      bio: "Culinary volunteer and licensed van driver dedicated to neighbourhood food security.",
      city: "Chennai, Tamil Nadu",
      phone: "+91 98410 77889",
      skills: ["Cooking", "Driving", "Crowd management"],
      interests: ["Community", "Health"],
      availability: ["Weekends", "Early mornings"],
      experience: [
        {
          role: "Dispatch Volunteer",
          organisation: "Feed South Chennai",
          year: "2024",
          description: "Delivered ration crates to 6 community shelters every Sunday."
        }
      ]
    },
    {
      email: "divya@volunteerhub.example",
      name: "Divya Krishnan",
      bio: "Communications graduate experienced in event hospitality, counselling, and volunteer check-in.",
      city: "Bengaluru, Karnataka",
      phone: "+91 99000 88990",
      skills: ["Counselling", "Social media", "Translation"],
      interests: ["Health", "Education", "Community"],
      availability: ["Weekends"],
      experience: [
        {
          role: "Volunteer Desk Host",
          organisation: "Civic Health Collective",
          year: "2025",
          description: "Welcomed 80+ volunteers and coordinated shift check-in."
        }
      ]
    }
  ];
  const volunteerIdByEmail = /* @__PURE__ */ new Map();
  volunteerIdByEmail.set(VOLUNTEER_EMAIL, volunteer._id);
  for (const vol of extraVolunteers) {
    const userDoc = await upsertDemoUser(vol.email, vol.name, "volunteer");
    volunteerIdByEmail.set(vol.email, userDoc._id);
    await VolunteerProfile.findOneAndUpdate(
      { user: userDoc._id },
      {
        $setOnInsert: {
          user: userDoc._id,
          bio: vol.bio,
          city: vol.city,
          phone: vol.phone,
          avatar: "",
          skills: vol.skills,
          interests: vol.interests,
          availability: vol.availability,
          experience: vol.experience
        }
      },
      { upsert: true, new: true }
    );
  }
  const sampleApplications = [
    {
      eventSlug: "city-marathon-2026",
      volunteerEmail: VOLUNTEER_EMAIL,
      status: "Accepted",
      message: "Certified first-aider with 3 years of crowd management experience \u2014 happy to lead the 10 km medical desk!",
      notes: "Strong match. Assigned to Zone B First Aid Desk.",
      daysAgo: 12
    },
    {
      eventSlug: "city-marathon-2026",
      volunteerEmail: "rohan@volunteerhub.example",
      status: "Shortlisted",
      message: "Have marshaled three Bengaluru 10Ks and can arrive early for route barricading.",
      notes: "Good route marshal candidate; confirm shift start time.",
      daysAgo: 9
    },
    {
      eventSlug: "city-marathon-2026",
      volunteerEmail: "sana@volunteerhub.example",
      status: "Reviewing",
      message: "Would love to cover first-aid support and photograph volunteer teams along the route.",
      notes: "",
      daysAgo: 3
    },
    {
      eventSlug: "city-marathon-2026",
      volunteerEmail: "divya@volunteerhub.example",
      status: "Rejected",
      message: "Available after 9 AM to help with social media updates.",
      notes: "Unable to cover the 5:30 AM briefing shift.",
      daysAgo: 18
    },
    {
      eventSlug: "rural-stem-fair",
      volunteerEmail: "ananya@volunteerhub.example",
      status: "Accepted",
      message: "I teach middle-school physics and speak English, Hindi, and Marathi fluently.",
      notes: "Confirmed as Student Mentor & Translation Guide lead.",
      daysAgo: 14
    },
    {
      eventSlug: "rural-stem-fair",
      volunteerEmail: "neha@volunteerhub.example",
      status: "Reviewing",
      message: "Excited to troubleshoot solar and circuit demos at student stalls.",
      notes: "",
      daysAgo: 1
    },
    {
      eventSlug: "chennai-food-bank",
      volunteerEmail: "vikram@volunteerhub.example",
      status: "Shortlisted",
      message: "Experienced running morning ration packing lines in Adyar.",
      notes: "Reliable inventory helper; shortlist for Packing Line.",
      daysAgo: 6
    },
    {
      eventSlug: "chennai-food-bank",
      volunteerEmail: "kabir@volunteerhub.example",
      status: "Reviewing",
      message: "I have a valid commercial licence and can help with Sunday van dispatches.",
      notes: "",
      daysAgo: 2
    }
  ];
  let applicationsCreated = 0;
  let applicationsExisting = 0;
  for (const appData of sampleApplications) {
    const eventId = eventIdBySlug.get(appData.eventSlug);
    const volunteerId = volunteerIdByEmail.get(appData.volunteerEmail);
    if (!eventId || !volunteerId) continue;
    const existingApp = await Application.findOne({
      event: eventId,
      volunteer: volunteerId
    }).select("_id");
    if (existingApp) {
      applicationsExisting++;
      continue;
    }
    const appliedAt = new Date(Date.now() - appData.daysAgo * 24 * 60 * 60 * 1e3);
    const statusHistory = [
      { status: "Reviewing", at: appliedAt }
    ];
    if (appData.status !== "Reviewing") {
      const changedAt = new Date(appliedAt.getTime() + 12 * 60 * 60 * 1e3);
      statusHistory.push({ status: appData.status, at: changedAt });
    }
    await Application.collection.insertOne({
      event: eventId,
      volunteer: volunteerId,
      message: appData.message,
      status: appData.status,
      statusHistory,
      notes: appData.notes,
      createdAt: appliedAt,
      updatedAt: statusHistory[statusHistory.length - 1].at
    });
    applicationsCreated++;
  }
  console.log(
    `[VolunteerHub] seeded: ${eventsUpdated} events updated, ${eventsCreated} created, ${applicationsCreated} applications created (${applicationsExisting} already existed)`
  );
  return {
    eventsCreated,
    eventsUpdated,
    totalEvents: sampleEvents.length,
    applicationsCreated,
    applicationsExisting
  };
}
var currentFile = fileURLToPath(import.meta.url);
var entryFile = process.argv[1] ? path.resolve(process.argv[1]) : "";
var isDirectExecution = Boolean(entryFile) && path.resolve(currentFile) === entryFile && /^seed\.(ts|js|mjs|cjs)$/.test(path.basename(entryFile));
if (isDirectExecution) {
  (async () => {
    if (!env.MONGODB_URI) {
      console.error(
        "[Seed] MONGODB_URI is not set. Add it to your environment before running the seed script."
      );
      process.exit(1);
    }
    const connected = await connectDB();
    if (!connected) {
      console.error("[Seed] Could not connect to MongoDB.");
      process.exit(1);
    }
    await seedDatabase();
    await mongoose10.disconnect();
  })().catch((err) => {
    console.error("[Seed] Failed:", err instanceof Error ? err.message : err);
    process.exit(1);
  });
}

// server/routes/health.ts
import { Router } from "express";
var router = Router();
router.get("/", (_req, res) => {
  const connected = isDatabaseConnected();
  res.status(200).json({
    status: connected ? "ok" : "degraded",
    database: getDatabaseState(),
    timestamp: (/* @__PURE__ */ new Date()).toISOString()
  });
});
var health_default = router;

// server/routes/auth.ts
import { Router as Router2 } from "express";
import bcrypt2 from "bcryptjs";
import jwt2 from "jsonwebtoken";

// server/middleware/auth.ts
import jwt from "jsonwebtoken";
async function requireAuth(req, res, next) {
  try {
    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith("Bearer ")) {
      res.status(401).json({ message: "Authentication required." });
      return;
    }
    const token = authHeader.slice(7).trim();
    if (!token) {
      res.status(401).json({ message: "Authentication token is missing." });
      return;
    }
    const decoded = jwt.verify(token, getJwtSecret(), {
      algorithms: ["HS256"]
    });
    if (!decoded?.sub || typeof decoded.sub !== "string") {
      res.status(401).json({ message: "Invalid authentication token." });
      return;
    }
    if (!isDatabaseConnected()) {
      res.status(503).json({ message: "Database is not connected." });
      return;
    }
    const user = await User.findById(decoded.sub).select("name email role createdAt updatedAt");
    if (!user) {
      res.status(401).json({ message: "Account not found or no longer active." });
      return;
    }
    req.user = {
      id: user._id.toString(),
      name: user.name,
      email: user.email,
      role: user.role,
      createdAt: user.createdAt,
      updatedAt: user.updatedAt
    };
    next();
  } catch (err) {
    if (err instanceof jwt.TokenExpiredError) {
      res.status(401).json({ message: "Session expired. Please log in again." });
      return;
    }
    if (err instanceof jwt.JsonWebTokenError) {
      res.status(401).json({ message: "Invalid authentication token." });
      return;
    }
    next(err);
  }
}
function requireRole(...allowedRoles) {
  return (req, res, next) => {
    if (!req.user) {
      res.status(401).json({ message: "Authentication required." });
      return;
    }
    if (!allowedRoles.includes(req.user.role)) {
      res.status(403).json({ message: "You do not have permission to access this resource." });
      return;
    }
    next();
  };
}

// server/middleware/rateLimit.ts
import rateLimit from "express-rate-limit";
var authRateLimiter = rateLimit({
  windowMs: 15 * 60 * 1e3,
  max: 30,
  standardHeaders: true,
  legacyHeaders: false,
  message: { message: "Too many authentication attempts. Please try again in a few minutes." }
});

// server/validators/auth.ts
import { z } from "zod";
var registerSchema = z.object({
  name: z.string({ message: "Name is required." }).trim().min(2, "Name must be at least 2 characters.").max(100, "Name cannot exceed 100 characters."),
  email: z.string({ message: "Email is required." }).trim().toLowerCase().email("Please enter a valid email address.").max(160, "Email cannot exceed 160 characters."),
  password: z.string({ message: "Password is required." }).min(8, "Password must be at least 8 characters.").max(128, "Password cannot exceed 128 characters."),
  role: z.enum(["volunteer", "coordinator"], {
    message: "Please choose either volunteer or coordinator."
  }),
  organisationName: z.string().trim().max(140, "Organisation name cannot exceed 140 characters.").optional()
});
var loginSchema = z.object({
  email: z.string({ message: "Email is required." }).trim().toLowerCase().email("Please enter a valid email address.").max(160, "Email cannot exceed 160 characters."),
  password: z.string({ message: "Password is required." }).min(1, "Password is required.").max(128, "Password cannot exceed 128 characters.")
});
var updateMeSchema = z.object({
  name: z.string().trim().min(2, "Name must be at least 2 characters.").max(100, "Name cannot exceed 100 characters.").optional(),
  organisationName: z.string().trim().max(140, "Organisation name cannot exceed 140 characters.").optional()
}).strict();

// server/routes/auth.ts
var router2 = Router2();
var BCRYPT_ROUNDS2 = 12;
function signToken(userId, role) {
  return jwt2.sign({ sub: userId, role }, getJwtSecret(), {
    algorithm: "HS256",
    expiresIn: env.JWT_EXPIRES_IN
  });
}
function formatSafeUser(user) {
  return {
    id: user._id.toString(),
    name: user.name,
    email: user.email,
    role: user.role,
    createdAt: user.createdAt,
    updatedAt: user.updatedAt
  };
}
router2.post(
  "/register",
  authRateLimiter,
  async (req, res, next) => {
    try {
      if (!isDatabaseConnected()) {
        res.status(503).json({
          message: "Database is not connected yet. Please configure MONGODB_URI and try again."
        });
        return;
      }
      const data = registerSchema.parse(req.body);
      const existing = await User.findOne({ email: data.email }).select("_id");
      if (existing) {
        res.status(409).json({ message: "An account with this email already exists." });
        return;
      }
      const passwordHash = await bcrypt2.hash(data.password, BCRYPT_ROUNDS2);
      const user = await User.create({
        name: data.name,
        email: data.email,
        passwordHash,
        role: data.role
      });
      let organisationName;
      if (data.role === "volunteer") {
        await VolunteerProfile.create({ user: user._id });
      } else {
        organisationName = data.organisationName || `${data.name}'s Organisation`;
        await Organisation.create({
          user: user._id,
          name: organisationName
        });
      }
      const token = signToken(user._id.toString(), user.role);
      res.status(201).json({
        token,
        user: {
          ...formatSafeUser(user),
          ...organisationName ? { organisationName } : {}
        }
      });
    } catch (err) {
      next(err);
    }
  }
);
router2.post(
  "/login",
  authRateLimiter,
  async (req, res, next) => {
    try {
      if (!isDatabaseConnected()) {
        res.status(503).json({
          message: "Database is not connected yet. Please configure MONGODB_URI and try again."
        });
        return;
      }
      const data = loginSchema.parse(req.body);
      const user = await User.findOne({ email: data.email }).select("+passwordHash");
      if (!user) {
        res.status(401).json({ message: "Invalid email or password." });
        return;
      }
      const isMatch = await bcrypt2.compare(data.password, user.passwordHash);
      if (!isMatch) {
        res.status(401).json({ message: "Invalid email or password." });
        return;
      }
      let organisationName;
      let avatar;
      if (user.role === "coordinator") {
        const org = await Organisation.findOne({ user: user._id }).select("name");
        organisationName = org?.name;
      } else {
        const profile = await VolunteerProfile.findOne({ user: user._id }).select("avatar").lean();
        if (profile?.avatar) avatar = profile.avatar;
      }
      const token = signToken(user._id.toString(), user.role);
      res.status(200).json({
        token,
        user: {
          ...formatSafeUser(user),
          ...organisationName ? { organisationName } : {},
          ...avatar ? { avatar } : {}
        }
      });
    } catch (err) {
      next(err);
    }
  }
);
router2.get(
  "/me",
  requireAuth,
  async (req, res, next) => {
    try {
      const currentUser = req.user;
      let organisationName;
      let avatar;
      if (currentUser.role === "coordinator") {
        const org = await Organisation.findOne({ user: currentUser.id }).select("name");
        organisationName = org?.name;
      } else {
        const profile = await VolunteerProfile.findOne({ user: currentUser.id }).select("avatar").lean();
        if (profile?.avatar) avatar = profile.avatar;
      }
      res.status(200).json({
        user: {
          ...currentUser,
          ...organisationName ? { organisationName } : {},
          ...avatar ? { avatar } : {}
        }
      });
    } catch (err) {
      next(err);
    }
  }
);
router2.patch(
  "/me",
  requireAuth,
  async (req, res, next) => {
    try {
      const currentUser = req.user;
      const data = updateMeSchema.parse(req.body);
      const updates = {};
      if (typeof data.name === "string") {
        updates.name = data.name;
      }
      let updatedUser = await User.findByIdAndUpdate(
        currentUser.id,
        { $set: updates },
        { new: true, runValidators: true }
      ).select("name email role createdAt updatedAt");
      if (!updatedUser) {
        res.status(404).json({ message: "Account not found." });
        return;
      }
      let organisationName;
      if (currentUser.role === "coordinator") {
        if (typeof data.organisationName === "string" && data.organisationName.length > 0) {
          const org = await Organisation.findOneAndUpdate(
            { user: currentUser.id },
            { $set: { name: data.organisationName } },
            { new: true, upsert: true, runValidators: true }
          ).select("name");
          organisationName = org?.name;
        } else {
          const org = await Organisation.findOne({ user: currentUser.id }).select("name");
          organisationName = org?.name;
        }
      }
      res.status(200).json({
        user: {
          ...formatSafeUser(updatedUser),
          ...organisationName ? { organisationName } : {}
        }
      });
    } catch (err) {
      next(err);
    }
  }
);
var auth_default = router2;

// server/routes/meta.ts
import { Router as Router3 } from "express";

// server/constants/metaOptions.ts
var SKILL_OPTIONS = [
  "First aid",
  "Photography",
  "Teaching",
  "Crowd management",
  "Cooking",
  "Driving",
  "Social media",
  "Translation",
  "Tech support",
  "Event setup",
  "Counselling"
];
var INTEREST_OPTIONS = [
  "Environment",
  "Education",
  "Health",
  "Animals",
  "Arts",
  "Sports",
  "Community",
  "Disaster relief"
];
var AVAILABILITY_OPTIONS = [
  "Weekends",
  "Weekdays",
  "Early mornings",
  "Afternoons",
  "Evenings",
  "Full day shifts"
];

// server/routes/meta.ts
var router3 = Router3();
router3.get("/options", (_req, res) => {
  res.status(200).json({
    skills: [...SKILL_OPTIONS],
    interests: [...INTEREST_OPTIONS],
    availability: [...AVAILABILITY_OPTIONS]
  });
});
var meta_default = router3;

// server/routes/profile.ts
import { Router as Router4 } from "express";

// server/validators/profile.ts
import { z as z2 } from "zod";
var MAX_AVATAR_BYTES = 200 * 1024;
var AVATAR_DATA_URL_REGEX = /^data:image\/(jpeg|png|webp);base64,([A-Za-z0-9+/]+={0,2})$/;
function isValidAvatarDataUrl(value) {
  if (value === "") return { ok: true };
  const match = value.match(AVATAR_DATA_URL_REGEX);
  if (!match) {
    return {
      ok: false,
      message: "Avatar must be a JPEG, PNG, or WebP base64 image."
    };
  }
  const base64Payload = match[2];
  const decodedBytes = Buffer.from(base64Payload, "base64").byteLength;
  if (decodedBytes > MAX_AVATAR_BYTES || value.length > 28e4) {
    return {
      ok: false,
      message: "Avatar image must be 200 KB or smaller."
    };
  }
  return { ok: true };
}
function dedupe(items) {
  return Array.from(new Set(items));
}
var experienceItemSchema = z2.object({
  organisation: z2.string().trim().min(1, "Organisation name is required for each experience entry.").max(120, "Organisation name must be 120 characters or fewer."),
  role: z2.string().trim().min(1, "Role is required for each experience entry.").max(100, "Role must be 100 characters or fewer."),
  year: z2.string().trim().min(1, "Year or period is required for each experience entry.").max(60, "Year or period must be 60 characters or fewer."),
  description: z2.string().trim().max(500, "Experience description must be 500 characters or fewer.").optional().default("")
});
var updateProfileSchema = z2.object({
  name: z2.string().trim().min(2, "Full name must be at least 2 characters.").max(100, "Full name must be 100 characters or fewer.").optional(),
  bio: z2.string().trim().max(1e3, "Bio must be 1000 characters or fewer.").optional(),
  city: z2.string().trim().max(80, "City must be 80 characters or fewer.").optional(),
  phone: z2.string().trim().max(30, "Phone number must be 30 characters or fewer.").refine(
    (val) => val === "" || /^[0-9+\-()\s]{6,30}$/.test(val),
    "Please enter a valid phone number."
  ).optional(),
  avatar: z2.string().trim().superRefine((val, ctx) => {
    const check = isValidAvatarDataUrl(val);
    if (!check.ok) {
      ctx.addIssue({
        code: z2.ZodIssueCode.custom,
        message: check.message || "Invalid avatar image."
      });
    }
  }).optional(),
  skills: z2.array(z2.enum(SKILL_OPTIONS)).max(SKILL_OPTIONS.length).transform(dedupe).optional(),
  interests: z2.array(z2.enum(INTEREST_OPTIONS)).max(INTEREST_OPTIONS.length).transform(dedupe).optional(),
  availability: z2.array(z2.enum(AVAILABILITY_OPTIONS)).max(AVAILABILITY_OPTIONS.length).transform(dedupe).optional(),
  experience: z2.array(experienceItemSchema).max(20, "You can add up to 20 experience entries.").optional()
}).strict();

// server/routes/profile.ts
var router4 = Router4();
router4.use(requireAuth, requireRole("volunteer"));
function normalizeAvailability(value) {
  if (Array.isArray(value)) {
    return value.filter((item) => typeof item === "string" && item.trim().length > 0);
  }
  if (typeof value === "string" && value.trim().length > 0) {
    return value.split(/[·,]/).map((item) => item.trim()).filter(Boolean);
  }
  return [];
}
function normalizeExperience(value) {
  if (!Array.isArray(value)) return [];
  return value.map((raw) => {
    const item = raw ?? {};
    return {
      organisation: String(item.organisation ?? "").trim(),
      role: String(item.role ?? "").trim(),
      year: String(item.year ?? item.period ?? "").trim(),
      description: String(item.description ?? "").trim()
    };
  }).filter((item) => item.organisation || item.role);
}
function computeProfileCompleteness(profile, userName) {
  let score = 0;
  if (userName.trim().length >= 2) score += 10;
  if (profile.avatar.trim().length > 0) score += 10;
  if (profile.city.trim().length > 0) score += 10;
  if (profile.phone.trim().length > 0) score += 10;
  if (profile.bio.trim().length > 0) score += 15;
  if (profile.skills.length > 0) score += 20;
  if (profile.interests.length > 0) score += 10;
  if (profile.availability.length > 0) score += 5;
  if (profile.experience.length > 0) score += 10;
  return Math.min(100, score);
}
function formatProfileResponse(profileDoc, user) {
  const skills = Array.isArray(profileDoc.skills) ? profileDoc.skills : [];
  const interests = Array.isArray(profileDoc.interests) ? profileDoc.interests : [];
  const availability = normalizeAvailability(profileDoc.availability);
  const experience = normalizeExperience(profileDoc.experience);
  const normalized = {
    bio: profileDoc.bio ?? "",
    city: profileDoc.city ?? "",
    phone: profileDoc.phone ?? "",
    avatar: profileDoc.avatar ?? "",
    skills,
    interests,
    availability,
    experience
  };
  const profileCompleteness = computeProfileCompleteness(normalized, user.name);
  return {
    id: profileDoc._id.toString(),
    user: profileDoc.user.toString(),
    name: user.name,
    email: user.email,
    ...normalized,
    profileCompleteness,
    isComplete: skills.length > 0,
    createdAt: profileDoc.createdAt,
    updatedAt: profileDoc.updatedAt
  };
}
router4.get(
  "/me",
  async (req, res, next) => {
    try {
      if (!isDatabaseConnected()) {
        res.status(503).json({ message: "Database is not connected." });
        return;
      }
      const currentUser = req.user;
      const profile = await VolunteerProfile.findOneAndUpdate(
        { user: currentUser.id },
        { $setOnInsert: { user: currentUser.id } },
        { new: true, upsert: true, setDefaultsOnInsert: true }
      ).lean();
      res.status(200).json({
        profile: formatProfileResponse(profile, {
          name: currentUser.name,
          email: currentUser.email
        })
      });
    } catch (err) {
      next(err);
    }
  }
);
router4.put(
  "/me",
  async (req, res, next) => {
    try {
      if (!isDatabaseConnected()) {
        res.status(503).json({ message: "Database is not connected." });
        return;
      }
      const currentUser = req.user;
      const data = updateProfileSchema.parse(req.body);
      let resolvedName = currentUser.name;
      if (typeof data.name === "string") {
        const updatedUser = await User.findByIdAndUpdate(
          currentUser.id,
          { $set: { name: data.name } },
          { new: true, runValidators: true }
        ).select("name email");
        if (updatedUser) {
          resolvedName = updatedUser.name;
        }
      }
      const profileUpdates = {};
      if (data.bio !== void 0) profileUpdates.bio = data.bio;
      if (data.city !== void 0) profileUpdates.city = data.city;
      if (data.phone !== void 0) profileUpdates.phone = data.phone;
      if (data.avatar !== void 0) profileUpdates.avatar = data.avatar;
      if (data.skills !== void 0) profileUpdates.skills = data.skills;
      if (data.interests !== void 0) profileUpdates.interests = data.interests;
      if (data.availability !== void 0) profileUpdates.availability = data.availability;
      if (data.experience !== void 0) {
        profileUpdates.experience = data.experience.map((item) => ({
          organisation: item.organisation,
          role: item.role,
          year: item.year,
          description: item.description ?? ""
        }));
      }
      const updatedProfile = await VolunteerProfile.findOneAndUpdate(
        { user: currentUser.id },
        {
          $set: profileUpdates,
          $setOnInsert: { user: currentUser.id }
        },
        { new: true, upsert: true, runValidators: true, setDefaultsOnInsert: true }
      ).lean();
      res.status(200).json({
        profile: formatProfileResponse(updatedProfile, {
          name: resolvedName,
          email: currentUser.email
        })
      });
    } catch (err) {
      next(err);
    }
  }
);
router4.get(
  "/me/stats",
  async (req, res, next) => {
    try {
      if (!isDatabaseConnected()) {
        res.status(503).json({ message: "Database is not connected." });
        return;
      }
      const userId = req.user.id;
      const [applications, accepted] = await Promise.all([
        Application.countDocuments({ volunteer: userId }),
        Application.countDocuments({ volunteer: userId, status: "Accepted" })
      ]);
      res.status(200).json({
        applications,
        accepted,
        hours: 0
      });
    } catch (err) {
      next(err);
    }
  }
);
var profile_default = router4;

// server/routes/events.ts
import { Router as Router5 } from "express";
import mongoose14 from "mongoose";

// server/validators/events.ts
import mongoose11 from "mongoose";
import { z as z3 } from "zod";
var DATE_ONLY_REGEX = /^\d{4}-\d{2}-\d{2}$/;
function parseDateBound(raw, endOfDay) {
  const trimmed = raw.trim();
  if (!trimmed) return null;
  let parsed;
  if (DATE_ONLY_REGEX.test(trimmed)) {
    const [yearStr, monthStr, dayStr] = trimmed.split("-");
    const year = Number(yearStr);
    const month = Number(monthStr);
    const day = Number(dayStr);
    parsed = new Date(Date.UTC(year, month - 1, day));
    if (Number.isNaN(parsed.getTime()) || parsed.getUTCFullYear() !== year || parsed.getUTCMonth() !== month - 1 || parsed.getUTCDate() !== day) {
      return null;
    }
  } else {
    parsed = new Date(trimmed);
    if (Number.isNaN(parsed.getTime())) {
      return null;
    }
  }
  if (endOfDay) {
    parsed.setUTCHours(23, 59, 59, 999);
  } else {
    parsed.setUTCHours(0, 0, 0, 0);
  }
  return parsed;
}
function toCalendarDayKey(date) {
  return date.getUTCFullYear() * 1e4 + (date.getUTCMonth() + 1) * 100 + date.getUTCDate();
}
var eventIdParamSchema = z3.object({
  id: z3.string().trim().refine((val) => mongoose11.Types.ObjectId.isValid(val), "Invalid event ID.")
});
var listEventsQuerySchema = z3.object({
  q: z3.string().trim().max(120, "Search query must be 120 characters or fewer.").optional(),
  category: z3.string().trim().max(60, "Category must be 60 characters or fewer.").optional(),
  skills: z3.string().trim().max(500, "Skills filter is too long.").optional(),
  location: z3.string().trim().max(100, "Location must be 100 characters or fewer.").optional(),
  dateFrom: z3.string().trim().optional(),
  dateTo: z3.string().trim().optional(),
  sort: z3.enum(["date", "newest", "spots"]).optional().default("date"),
  page: z3.coerce.number().int("Page must be a whole number.").min(1, "Page must be at least 1.").max(1e3, "Page is out of range.").optional().default(1),
  limit: z3.coerce.number().int("Limit must be a whole number.").min(1, "Limit must be at least 1.").max(50, "Limit cannot exceed 50.").optional().default(12)
}).superRefine((data, ctx) => {
  let fromDate = null;
  let toDate = null;
  if (data.dateFrom) {
    fromDate = parseDateBound(data.dateFrom, false);
    if (!fromDate) {
      ctx.addIssue({
        code: z3.ZodIssueCode.custom,
        path: ["dateFrom"],
        message: "dateFrom must be a valid ISO date (e.g. 2026-12-30)."
      });
    }
  }
  if (data.dateTo) {
    toDate = parseDateBound(data.dateTo, true);
    if (!toDate) {
      ctx.addIssue({
        code: z3.ZodIssueCode.custom,
        path: ["dateTo"],
        message: "dateTo must be a valid ISO date (e.g. 2027-01-31)."
      });
    }
  }
  if (fromDate && toDate && toCalendarDayKey(toDate) < toCalendarDayKey(fromDate)) {
    ctx.addIssue({
      code: z3.ZodIssueCode.custom,
      path: ["dateTo"],
      message: "dateTo must be on or after dateFrom."
    });
  }
}).transform((data) => {
  const parsedSkills = data.skills ? Array.from(
    new Set(
      data.skills.split(",").map((s) => s.trim()).filter(Boolean).slice(0, 20)
    )
  ) : [];
  return {
    q: data.q || void 0,
    category: data.category || void 0,
    skills: parsedSkills,
    location: data.location || void 0,
    dateFrom: data.dateFrom ? parseDateBound(data.dateFrom, false) ?? void 0 : void 0,
    dateTo: data.dateTo ? parseDateBound(data.dateTo, true) ?? void 0 : void 0,
    sort: data.sort,
    page: data.page,
    limit: data.limit
  };
});
var recommendedQuerySchema = z3.object({
  limit: z3.coerce.number().int("Limit must be a whole number.").min(1, "Limit must be at least 1.").max(50, "Limit cannot exceed 50.").optional().default(12)
});
var savedQuerySchema = z3.object({
  page: z3.coerce.number().int("Page must be a whole number.").min(1, "Page must be at least 1.").max(1e3, "Page is out of range.").optional().default(1),
  limit: z3.coerce.number().int("Limit must be a whole number.").min(1, "Limit must be at least 1.").max(50, "Limit cannot exceed 50.").optional().default(20)
});

// server/validators/applications.ts
import mongoose12 from "mongoose";
import { z as z4 } from "zod";
var APPLICATION_STATUSES = ["Reviewing", "Shortlisted", "Accepted", "Rejected"];
var applyToEventBodySchema = z4.object({
  message: z4.string().trim().max(500, "Application message must be 500 characters or fewer.").optional().default("")
});
var applicationIdParamSchema = z4.object({
  id: z4.string().trim().refine((val) => mongoose12.Types.ObjectId.isValid(val), "Invalid application ID.")
});
var myApplicationsQuerySchema = z4.object({
  status: z4.preprocess(
    (val) => typeof val === "string" && val.trim() === "" ? void 0 : val,
    z4.enum(APPLICATION_STATUSES, {
      message: "Status must be Reviewing, Shortlisted, Accepted, or Rejected."
    }).optional()
  )
});

// server/utils/eventHelpers.ts
import fs from "fs";
import path2 from "path";
import { fileURLToPath as fileURLToPath2 } from "url";
import mongoose13 from "mongoose";
var __filename = fileURLToPath2(import.meta.url);
var __dirname = path2.dirname(__filename);
var PUBLIC_DIR = path2.resolve(__dirname, "..", "..", "public");
var CATEGORY_GRADIENTS = {
  environment: "linear-gradient(135deg, #064E3B 0%, #0D9488 55%, #38BDF8 100%)",
  education: "linear-gradient(135deg, #0B1D4D 0%, #1D4ED8 55%, #60A5FA 100%)",
  health: "linear-gradient(135deg, #1E3A8A 0%, #0284C7 55%, #4ADE80 100%)",
  animals: "linear-gradient(135deg, #0F172A 0%, #047857 55%, #34D399 100%)",
  sports: "linear-gradient(135deg, #07122E 0%, #1D4ED8 50%, #38BDF8 100%)",
  community: "linear-gradient(135deg, #1E1B4B 0%, #4338CA 55%, #38BDF8 100%)",
  "disaster relief": "linear-gradient(135deg, #0B1D4D 0%, #B91C1C 55%, #F97316 100%)",
  arts: "linear-gradient(135deg, #312E81 0%, #7C3AED 55%, #EC4899 100%)"
};
var DEFAULT_FALLBACK_GRADIENT = "linear-gradient(135deg, #0B1D4D 0%, #1D4ED8 55%, #38BDF8 100%)";
function escapeRegex(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}
function startOfToday() {
  const now = /* @__PURE__ */ new Date();
  now.setHours(0, 0, 0, 0);
  return now;
}
function getCategoryFallbackGradient(category) {
  return CATEGORY_GRADIENTS[category.trim().toLowerCase()] || DEFAULT_FALLBACK_GRADIENT;
}
function checkLocalCoverExists(coverImage) {
  const trimmed = coverImage.trim();
  if (!trimmed) {
    return false;
  }
  if (trimmed.startsWith("data:image/") || /^https?:\/\//i.test(trimmed)) {
    return true;
  }
  if (!trimmed.startsWith("/assets/")) {
    return false;
  }
  const relative = trimmed.replace(/^\/+/, "");
  const resolved = path2.resolve(PUBLIC_DIR, relative);
  if (!resolved.startsWith(PUBLIC_DIR + path2.sep)) {
    return false;
  }
  try {
    return fs.existsSync(resolved) && fs.statSync(resolved).isFile();
  } catch {
    return false;
  }
}
function normalizeEventRoleDetails(event) {
  if (Array.isArray(event.roleDetails) && event.roleDetails.length > 0) {
    return event.roleDetails.map((r) => ({
      name: r.name,
      count: typeof r.count === "number" && r.count >= 1 ? r.count : 1,
      responsibilities: r.responsibilities ?? ""
    }));
  }
  if (Array.isArray(event.roles) && event.roles.length > 0) {
    return event.roles.map((name) => ({
      name,
      count: 1,
      responsibilities: ""
    }));
  }
  return [];
}
function computeSkillMatch(eventSkills, volunteerSkills) {
  const volunteerSet = new Set(volunteerSkills.map((s) => s.trim().toLowerCase()).filter(Boolean));
  const required = eventSkills.map((s) => s.trim()).filter(Boolean);
  const matchedSkills = required.filter((skill) => volunteerSet.has(skill.toLowerCase()));
  const matched = matchedSkills.length;
  const total = required.length;
  const label = `matches ${matched} of ${total} required skills`;
  return {
    matchedSkills,
    matched,
    total,
    label
  };
}
function computeRecommendationScore(event, volunteerSkills, volunteerInterests) {
  const skillMatch = computeSkillMatch(event.skills ?? [], volunteerSkills);
  const interestSet = new Set(
    volunteerInterests.map((item) => item.trim().toLowerCase()).filter(Boolean)
  );
  const interestMatched = interestSet.has(event.category.trim().toLowerCase());
  const skillScore = skillMatch.total > 0 ? skillMatch.matched / skillMatch.total * 70 : volunteerSkills.length > 0 ? 35 : 0;
  const interestScore = interestMatched ? 30 : 0;
  const matchPercent = Math.round(Math.min(100, Math.max(0, skillScore + interestScore)));
  return {
    matchPercent,
    matchedSkills: skillMatch.matchedSkills,
    skillMatch,
    interestMatched
  };
}
async function getAcceptedCountsByEventIds(eventIds) {
  const map = /* @__PURE__ */ new Map();
  if (eventIds.length === 0) return map;
  const counts = await Application.aggregate([
    {
      $match: {
        event: { $in: eventIds },
        status: "Accepted"
      }
    },
    {
      $group: {
        _id: "$event",
        count: { $sum: 1 }
      }
    }
  ]);
  for (const row of counts) {
    map.set(row._id.toString(), row.count);
  }
  return map;
}
async function getSavedEventIdSet(userId, eventIds) {
  const set = /* @__PURE__ */ new Set();
  if (eventIds.length === 0 || !mongoose13.Types.ObjectId.isValid(userId)) {
    return set;
  }
  const savedDocs = await SavedEvent.find({
    user: new mongoose13.Types.ObjectId(userId),
    event: { $in: eventIds }
  }).select("event").lean();
  for (const doc of savedDocs) {
    set.add(doc.event.toString());
  }
  return set;
}
async function getVolunteerApplicationStatusMap(userId, userRole, eventIds) {
  const map = /* @__PURE__ */ new Map();
  if (userRole !== "volunteer" || eventIds.length === 0 || !mongoose13.Types.ObjectId.isValid(userId)) {
    return map;
  }
  const apps = await Application.find({
    volunteer: new mongoose13.Types.ObjectId(userId),
    event: { $in: eventIds }
  }).select("event status").lean();
  for (const app of apps) {
    map.set(app.event.toString(), app.status);
  }
  return map;
}
async function getOrganisersByCoordinatorIds(coordinatorIds) {
  const map = /* @__PURE__ */ new Map();
  if (coordinatorIds.length === 0) return map;
  const uniqueMap = /* @__PURE__ */ new Map();
  for (const id of coordinatorIds) {
    uniqueMap.set(id.toString(), id);
  }
  const uniqueIds = Array.from(uniqueMap.values());
  const [orgs, users] = await Promise.all([
    Organisation.find({ user: { $in: uniqueIds } }).lean(),
    User.find({ _id: { $in: uniqueIds } }).select("name").lean()
  ]);
  const userNameMap = /* @__PURE__ */ new Map();
  for (const u of users) {
    userNameMap.set(u._id.toString(), u.name);
  }
  const orgMap = /* @__PURE__ */ new Map();
  for (const org of orgs) {
    orgMap.set(org.user.toString(), org);
  }
  for (const id of uniqueIds) {
    const key = id.toString();
    const org = orgMap.get(key);
    const fallbackName = userNameMap.get(key) || "VolunteerHub Organiser";
    map.set(key, {
      id: key,
      name: org?.name?.trim() || fallbackName,
      description: org?.description ?? "",
      website: org?.website ?? "",
      logo: org?.logo ?? ""
    });
  }
  return map;
}
function formatEventSummary(event, context) {
  const coverImage = event.coverImage ?? "";
  const coverImageExists = checkLocalCoverExists(coverImage);
  const spotsLeft = Math.max(0, event.volunteersNeeded - context.acceptedCount);
  const applicationStatus = context.applicationStatus ?? null;
  const organiser = context.organiser ?? {
    id: event.coordinator.toString(),
    name: "VolunteerHub Organiser",
    description: "",
    website: "",
    logo: ""
  };
  return {
    id: event._id.toString(),
    title: event.title,
    description: event.description,
    category: event.category,
    coverImage,
    coverFallbackGradient: getCategoryFallbackGradient(event.category),
    coverImageExists,
    date: event.date,
    startTime: event.startTime,
    endTime: event.endTime,
    location: event.location,
    volunteersNeeded: event.volunteersNeeded,
    acceptedCount: context.acceptedCount,
    spotsLeft,
    roles: event.roles ?? [],
    skills: event.skills ?? [],
    deadline: event.deadline ?? null,
    status: event.status,
    organiserName: organiser.name,
    organiser,
    isSaved: context.isSaved,
    hasApplied: Boolean(applicationStatus),
    applicationStatus,
    createdAt: event.createdAt,
    updatedAt: event.updatedAt
  };
}

// server/routes/events.ts
var router5 = Router5();
router5.use(requireAuth);
router5.get(
  "/",
  async (req, res, next) => {
    try {
      if (!isDatabaseConnected()) {
        res.status(503).json({ message: "Database is not connected." });
        return;
      }
      const query = listEventsQuerySchema.parse(req.query);
      const userId = req.user.id;
      const filter = { status: "published" };
      if (query.category) {
        filter.category = new RegExp(`^${escapeRegex(query.category)}$`, "i");
      }
      if (query.location) {
        filter.location = new RegExp(escapeRegex(query.location), "i");
      }
      if (query.skills.length > 0) {
        filter.skills = {
          $in: query.skills.map((skill) => new RegExp(`^${escapeRegex(skill)}$`, "i"))
        };
      }
      if (query.dateFrom || query.dateTo) {
        const dateFilter = {};
        if (query.dateFrom) dateFilter.$gte = query.dateFrom;
        if (query.dateTo) dateFilter.$lte = query.dateTo;
        filter.date = dateFilter;
      }
      if (query.q) {
        const qRegex = new RegExp(escapeRegex(query.q), "i");
        const matchingOrgs = await Organisation.find({ name: qRegex }).select("user").lean();
        const orgCoordinatorIds = matchingOrgs.map((org) => org.user);
        const orConditions = [
          { title: qRegex },
          { location: qRegex }
        ];
        if (orgCoordinatorIds.length > 0) {
          orConditions.push({ coordinator: { $in: orgCoordinatorIds } });
        }
        filter.$or = orConditions;
      }
      const skip = (query.page - 1) * query.limit;
      let rawEvents = [];
      let total = 0;
      if (query.sort === "spots") {
        const [facetResult] = await Event.aggregate([
          { $match: filter },
          {
            $lookup: {
              from: "applications",
              let: { eventId: "$_id" },
              pipeline: [
                {
                  $match: {
                    $expr: {
                      $and: [
                        { $eq: ["$event", "$$eventId"] },
                        { $eq: ["$status", "Accepted"] }
                      ]
                    }
                  }
                },
                { $count: "count" }
              ],
              as: "acceptedAgg"
            }
          },
          {
            $addFields: {
              acceptedCount: {
                $ifNull: [{ $arrayElemAt: ["$acceptedAgg.count", 0] }, 0]
              }
            }
          },
          {
            $addFields: {
              spotsLeft: {
                $max: [0, { $subtract: ["$volunteersNeeded", "$acceptedCount"] }]
              }
            }
          },
          { $sort: { spotsLeft: -1, date: 1, _id: 1 } },
          {
            $facet: {
              items: [{ $skip: skip }, { $limit: query.limit }, { $project: { acceptedAgg: 0 } }],
              meta: [{ $count: "total" }]
            }
          }
        ]);
        rawEvents = facetResult?.items ?? [];
        total = facetResult?.meta?.[0]?.total ?? 0;
      } else {
        const sortSpec = query.sort === "newest" ? { createdAt: -1, date: 1 } : { date: 1, createdAt: -1 };
        const [found, count] = await Promise.all([
          Event.find(filter).sort(sortSpec).skip(skip).limit(query.limit).lean(),
          Event.countDocuments(filter)
        ]);
        rawEvents = found;
        total = count;
      }
      const eventIds = rawEvents.map((ev) => ev._id);
      const coordinatorIds = rawEvents.map((ev) => ev.coordinator);
      const [acceptedMap, savedSet, organiserMap, appStatusMap] = await Promise.all([
        getAcceptedCountsByEventIds(eventIds),
        getSavedEventIdSet(userId, eventIds),
        getOrganisersByCoordinatorIds(coordinatorIds),
        getVolunteerApplicationStatusMap(userId, req.user.role, eventIds)
      ]);
      const items = rawEvents.map(
        (ev) => formatEventSummary(ev, {
          organiser: organiserMap.get(ev.coordinator.toString()),
          acceptedCount: acceptedMap.get(ev._id.toString()) ?? 0,
          isSaved: savedSet.has(ev._id.toString()),
          applicationStatus: appStatusMap.get(ev._id.toString()) ?? null
        })
      );
      res.setHeader("Cache-Control", "no-store");
      res.status(200).json({
        items,
        total,
        page: query.page
      });
    } catch (err) {
      next(err);
    }
  }
);
router5.get(
  "/recommended",
  requireRole("volunteer"),
  async (req, res, next) => {
    try {
      if (!isDatabaseConnected()) {
        res.status(503).json({ message: "Database is not connected." });
        return;
      }
      const { limit } = recommendedQuerySchema.parse(req.query);
      const userId = req.user.id;
      const [profile, upcomingEvents] = await Promise.all([
        VolunteerProfile.findOne({ user: userId }).select("skills interests").lean(),
        Event.find({
          status: "published",
          date: { $gte: startOfToday() }
        }).sort({ date: 1 }).lean()
      ]);
      const volunteerSkills = profile?.skills ?? [];
      const volunteerInterests = profile?.interests ?? [];
      const rawEvents = upcomingEvents;
      const eventIds = rawEvents.map((ev) => ev._id);
      const coordinatorIds = rawEvents.map((ev) => ev.coordinator);
      const [acceptedMap, savedSet, organiserMap, appStatusMap] = await Promise.all([
        getAcceptedCountsByEventIds(eventIds),
        getSavedEventIdSet(userId, eventIds),
        getOrganisersByCoordinatorIds(coordinatorIds),
        getVolunteerApplicationStatusMap(userId, req.user.role, eventIds)
      ]);
      const scored = rawEvents.map((ev) => {
        const acceptedCount = acceptedMap.get(ev._id.toString()) ?? 0;
        const summary = formatEventSummary(ev, {
          organiser: organiserMap.get(ev.coordinator.toString()),
          acceptedCount,
          isSaved: savedSet.has(ev._id.toString()),
          applicationStatus: appStatusMap.get(ev._id.toString()) ?? null
        });
        const score = computeRecommendationScore(ev, volunteerSkills, volunteerInterests);
        return {
          ...summary,
          matchPercent: score.matchPercent,
          matchedSkills: score.matchedSkills,
          skillMatch: {
            matched: score.skillMatch.matched,
            total: score.skillMatch.total,
            label: score.skillMatch.label
          },
          interestMatched: score.interestMatched
        };
      }).sort((a, b) => {
        if (b.matchPercent !== a.matchPercent) return b.matchPercent - a.matchPercent;
        const aOpen = a.spotsLeft > 0 ? 1 : 0;
        const bOpen = b.spotsLeft > 0 ? 1 : 0;
        if (bOpen !== aOpen) return bOpen - aOpen;
        return new Date(a.date).getTime() - new Date(b.date).getTime();
      });
      const items = scored.slice(0, limit);
      res.setHeader("Cache-Control", "no-store");
      res.status(200).json({
        items,
        total: scored.length
      });
    } catch (err) {
      next(err);
    }
  }
);
router5.get(
  "/:id/similar",
  async (req, res, next) => {
    try {
      if (!isDatabaseConnected()) {
        res.status(503).json({ message: "Database is not connected." });
        return;
      }
      const { id } = eventIdParamSchema.parse(req.params);
      const userId = req.user.id;
      const currentEvent = await Event.findOne({ _id: id, status: "published" }).lean();
      if (!currentEvent) {
        res.status(404).json({ message: "Event not found." });
        return;
      }
      const orConditions = [
        { category: new RegExp(`^${escapeRegex(currentEvent.category)}$`, "i") }
      ];
      if (currentEvent.skills && currentEvent.skills.length > 0) {
        orConditions.push({
          skills: {
            $in: currentEvent.skills.map((skill) => new RegExp(`^${escapeRegex(skill)}$`, "i"))
          }
        });
      }
      const candidates = await Event.find({
        _id: { $ne: currentEvent._id },
        status: "published",
        $or: orConditions
      }).sort({ date: 1 }).limit(30).lean();
      const currentSkillsLower = new Set(
        (currentEvent.skills ?? []).map((s) => s.trim().toLowerCase())
      );
      const currentCategoryLower = currentEvent.category.trim().toLowerCase();
      const ranked = candidates.map((ev) => {
        const sameCategory = ev.category.trim().toLowerCase() === currentCategoryLower;
        const sharedSkills = (ev.skills ?? []).filter(
          (s) => currentSkillsLower.has(s.trim().toLowerCase())
        );
        const relevanceScore = (sameCategory ? 3 : 0) + sharedSkills.length;
        return { ev, sharedSkills, relevanceScore };
      }).sort((a, b) => {
        if (b.relevanceScore !== a.relevanceScore) return b.relevanceScore - a.relevanceScore;
        return new Date(a.ev.date).getTime() - new Date(b.ev.date).getTime();
      }).slice(0, 6);
      const eventIds = ranked.map((entry) => entry.ev._id);
      const coordinatorIds = ranked.map((entry) => entry.ev.coordinator);
      const [acceptedMap, savedSet, organiserMap, appStatusMap] = await Promise.all([
        getAcceptedCountsByEventIds(eventIds),
        getSavedEventIdSet(userId, eventIds),
        getOrganisersByCoordinatorIds(coordinatorIds),
        getVolunteerApplicationStatusMap(userId, req.user.role, eventIds)
      ]);
      const items = ranked.map(({ ev, sharedSkills }) => ({
        ...formatEventSummary(ev, {
          organiser: organiserMap.get(ev.coordinator.toString()),
          acceptedCount: acceptedMap.get(ev._id.toString()) ?? 0,
          isSaved: savedSet.has(ev._id.toString()),
          applicationStatus: appStatusMap.get(ev._id.toString()) ?? null
        }),
        sharedSkills
      }));
      res.setHeader("Cache-Control", "no-store");
      res.status(200).json({ items });
    } catch (err) {
      next(err);
    }
  }
);
router5.get(
  "/:id",
  async (req, res, next) => {
    try {
      if (!isDatabaseConnected()) {
        res.status(503).json({ message: "Database is not connected." });
        return;
      }
      const { id } = eventIdParamSchema.parse(req.params);
      const currentUser = req.user;
      const eventDoc = await Event.findById(id).lean();
      if (!eventDoc) {
        res.status(404).json({ message: "Event not found." });
        return;
      }
      if (eventDoc.status !== "published" && eventDoc.coordinator.toString() !== currentUser.id) {
        res.status(404).json({ message: "Event not found." });
        return;
      }
      const eventObjectId = eventDoc._id;
      const [
        acceptedMap,
        savedSet,
        organiserMap,
        acceptedApps,
        volunteerProfile,
        volunteerApplication
      ] = await Promise.all([
        getAcceptedCountsByEventIds([eventObjectId]),
        getSavedEventIdSet(currentUser.id, [eventObjectId]),
        getOrganisersByCoordinatorIds([eventDoc.coordinator]),
        Application.find({ event: eventObjectId, status: "Accepted" }).sort({ updatedAt: -1 }).limit(8).select("volunteer").lean(),
        currentUser.role === "volunteer" ? VolunteerProfile.findOne({ user: currentUser.id }).select("skills interests").lean() : Promise.resolve(null),
        currentUser.role === "volunteer" ? Application.findOne({
          event: eventObjectId,
          volunteer: new mongoose14.Types.ObjectId(currentUser.id)
        }).select("_id status").lean() : Promise.resolve(null)
      ]);
      const acceptedUserIds = acceptedApps.map((app) => app.volunteer);
      let joinedVolunteers = [];
      if (acceptedUserIds.length > 0) {
        const [users, profiles] = await Promise.all([
          User.find({ _id: { $in: acceptedUserIds } }).select("name").lean(),
          VolunteerProfile.find({ user: { $in: acceptedUserIds } }).select("user avatar").lean()
        ]);
        const userMap = /* @__PURE__ */ new Map();
        for (const u of users) userMap.set(u._id.toString(), u.name);
        const avatarMap = /* @__PURE__ */ new Map();
        for (const p of profiles) avatarMap.set(p.user.toString(), p.avatar ?? "");
        joinedVolunteers = acceptedUserIds.map((uid) => {
          const key = uid.toString();
          const name = userMap.get(key);
          if (!name) return null;
          return {
            id: key,
            name,
            avatar: avatarMap.get(key) ?? ""
          };
        }).filter((entry) => entry !== null);
      }
      const acceptedCount = acceptedMap.get(eventDoc._id.toString()) ?? 0;
      const summary = formatEventSummary(eventDoc, {
        organiser: organiserMap.get(eventDoc.coordinator.toString()),
        acceptedCount,
        isSaved: savedSet.has(eventDoc._id.toString())
      });
      const skillMatch = computeSkillMatch(
        eventDoc.skills ?? [],
        volunteerProfile?.skills ?? []
      );
      const recommendation = currentUser.role === "volunteer" ? computeRecommendationScore(
        eventDoc,
        volunteerProfile?.skills ?? [],
        volunteerProfile?.interests ?? []
      ) : null;
      res.setHeader("Cache-Control", "no-store");
      res.status(200).json({
        event: {
          ...summary,
          requirements: eventDoc.requirements ?? "",
          responsibilities: eventDoc.responsibilities ?? [],
          schedule: eventDoc.schedule ?? [],
          matchedSkills: skillMatch.matchedSkills,
          matchPercent: recommendation?.matchPercent ?? null,
          skillMatch: {
            matched: skillMatch.matched,
            total: skillMatch.total,
            label: skillMatch.label
          },
          joinedCount: acceptedCount,
          joinedVolunteers,
          hasApplied: Boolean(volunteerApplication),
          applicationStatus: volunteerApplication?.status ?? null,
          applicationId: volunteerApplication?._id?.toString() ?? null
        }
      });
    } catch (err) {
      next(err);
    }
  }
);
router5.post(
  "/:id/save",
  async (req, res, next) => {
    try {
      if (!isDatabaseConnected()) {
        res.status(503).json({ message: "Database is not connected." });
        return;
      }
      const { id } = eventIdParamSchema.parse(req.params);
      const userId = req.user.id;
      const exists = await Event.findOne({ _id: id, status: "published" }).select("_id").lean();
      if (!exists) {
        res.status(404).json({ message: "Event not found." });
        return;
      }
      await SavedEvent.findOneAndUpdate(
        {
          user: new mongoose14.Types.ObjectId(userId),
          event: new mongoose14.Types.ObjectId(id)
        },
        {
          $setOnInsert: {
            user: new mongoose14.Types.ObjectId(userId),
            event: new mongoose14.Types.ObjectId(id)
          }
        },
        { upsert: true, new: true }
      );
      res.status(200).json({
        saved: true,
        eventId: id,
        message: "Event saved."
      });
    } catch (err) {
      next(err);
    }
  }
);
router5.delete(
  "/:id/save",
  async (req, res, next) => {
    try {
      if (!isDatabaseConnected()) {
        res.status(503).json({ message: "Database is not connected." });
        return;
      }
      const { id } = eventIdParamSchema.parse(req.params);
      const userId = req.user.id;
      await SavedEvent.deleteOne({
        user: new mongoose14.Types.ObjectId(userId),
        event: new mongoose14.Types.ObjectId(id)
      });
      res.status(200).json({
        saved: false,
        eventId: id,
        message: "Event removed from saved."
      });
    } catch (err) {
      next(err);
    }
  }
);
router5.post(
  "/:id/apply",
  requireRole("volunteer"),
  async (req, res, next) => {
    try {
      if (!isDatabaseConnected()) {
        res.status(503).json({ message: "Database is not connected." });
        return;
      }
      const { id } = eventIdParamSchema.parse(req.params);
      const { message } = applyToEventBodySchema.parse(req.body ?? {});
      const volunteerObjectId = new mongoose14.Types.ObjectId(req.user.id);
      const eventDoc = await Event.findById(id).select("title status deadline volunteersNeeded coordinator").lean();
      if (!eventDoc || eventDoc.status !== "published") {
        res.status(404).json({ message: "Published event not found." });
        return;
      }
      if (eventDoc.deadline) {
        const deadlineEnd = new Date(eventDoc.deadline);
        deadlineEnd.setUTCHours(23, 59, 59, 999);
        if (Date.now() > deadlineEnd.getTime()) {
          res.status(400).json({ message: "The application deadline for this event has passed." });
          return;
        }
      }
      const profile = await VolunteerProfile.findOne({ user: volunteerObjectId }).select("skills").lean();
      if (!profile || !Array.isArray(profile.skills) || profile.skills.length === 0) {
        res.status(400).json({ message: "Complete your profile first" });
        return;
      }
      const [existingApp, acceptedCount, volunteerUser] = await Promise.all([
        Application.findOne({
          event: eventDoc._id,
          volunteer: volunteerObjectId
        }).select("_id").lean(),
        Application.countDocuments({
          event: eventDoc._id,
          status: "Accepted"
        }),
        User.findById(volunteerObjectId).select("name").lean()
      ]);
      if (existingApp) {
        res.status(409).json({ message: "You have already applied to this event." });
        return;
      }
      if (acceptedCount >= eventDoc.volunteersNeeded) {
        res.status(400).json({ message: "This event has no spots left." });
        return;
      }
      const application = new Application({
        event: eventDoc._id,
        volunteer: volunteerObjectId,
        message,
        status: "Reviewing"
      });
      try {
        await application.save();
      } catch (saveErr) {
        const maybeDuplicate = saveErr;
        if (maybeDuplicate && maybeDuplicate.code === 11e3) {
          res.status(409).json({ message: "You have already applied to this event." });
          return;
        }
        throw saveErr;
      }
      const volunteerName = volunteerUser?.name?.trim() || "A volunteer";
      try {
        await Notification.create({
          user: eventDoc.coordinator,
          type: "application_received",
          text: `${volunteerName} applied to ${eventDoc.title}`,
          read: false,
          link: `/dashboard/events/${eventDoc._id.toString()}`
        });
      } catch (notifErr) {
        console.error(
          "[VolunteerHub] Failed to create coordinator notification:",
          notifErr instanceof Error ? notifErr.message : notifErr
        );
      }
      res.status(201).json({
        application: {
          id: application._id.toString(),
          event: application.event.toString(),
          volunteer: application.volunteer.toString(),
          message: application.message,
          status: application.status,
          statusHistory: application.statusHistory,
          createdAt: application.createdAt,
          updatedAt: application.updatedAt
        },
        message: "Application submitted."
      });
    } catch (err) {
      next(err);
    }
  }
);
var events_default = router5;

// server/routes/saved.ts
import { Router as Router6 } from "express";
import mongoose15 from "mongoose";
var router6 = Router6();
router6.use(requireAuth);
router6.get(
  "/",
  async (req, res, next) => {
    try {
      if (!isDatabaseConnected()) {
        res.status(503).json({ message: "Database is not connected." });
        return;
      }
      const { page, limit } = savedQuerySchema.parse(req.query);
      const userObjectId = new mongoose15.Types.ObjectId(req.user.id);
      const savedDocs = await SavedEvent.find({ user: userObjectId }).sort({ createdAt: -1 }).select("event createdAt").lean();
      if (savedDocs.length === 0) {
        res.status(200).json({ items: [], total: 0, page });
        return;
      }
      const savedAtMap = /* @__PURE__ */ new Map();
      const savedOrderIds = savedDocs.map((doc) => {
        const key = doc.event.toString();
        savedAtMap.set(key, doc.createdAt);
        return doc.event;
      });
      const publishedEvents = await Event.find({
        _id: { $in: savedOrderIds },
        status: "published"
      }).lean();
      const eventMap = /* @__PURE__ */ new Map();
      for (const ev of publishedEvents) {
        eventMap.set(ev._id.toString(), ev);
      }
      const orderedEvents = savedOrderIds.map((id) => eventMap.get(id.toString())).filter((ev) => Boolean(ev));
      const total = orderedEvents.length;
      const skip = (page - 1) * limit;
      const pageEvents = orderedEvents.slice(skip, skip + limit);
      const pageEventIds = pageEvents.map((ev) => ev._id);
      const coordinatorIds = pageEvents.map((ev) => ev.coordinator);
      const [acceptedMap, organiserMap, appStatusMap] = await Promise.all([
        getAcceptedCountsByEventIds(pageEventIds),
        getOrganisersByCoordinatorIds(coordinatorIds),
        getVolunteerApplicationStatusMap(req.user.id, req.user.role, pageEventIds)
      ]);
      const items = pageEvents.map((ev) => ({
        ...formatEventSummary(ev, {
          organiser: organiserMap.get(ev.coordinator.toString()),
          acceptedCount: acceptedMap.get(ev._id.toString()) ?? 0,
          isSaved: true,
          applicationStatus: appStatusMap.get(ev._id.toString()) ?? null
        }),
        savedAt: savedAtMap.get(ev._id.toString()) ?? null
      }));
      res.setHeader("Cache-Control", "no-store");
      res.status(200).json({
        items,
        total,
        page
      });
    } catch (err) {
      next(err);
    }
  }
);
var saved_default = router6;

// server/routes/applications.ts
import { Router as Router7 } from "express";
import mongoose16 from "mongoose";
var router7 = Router7();
router7.use(requireAuth, requireRole("volunteer"));
var WITHDRAWABLE_STATUSES = ["Reviewing", "Shortlisted"];
router7.get(
  "/mine",
  async (req, res, next) => {
    try {
      if (!isDatabaseConnected()) {
        res.status(503).json({ message: "Database is not connected." });
        return;
      }
      const query = myApplicationsQuerySchema.parse(req.query);
      const volunteerObjectId = new mongoose16.Types.ObjectId(req.user.id);
      const countRows = await Application.aggregate([
        { $match: { volunteer: volunteerObjectId } },
        { $group: { _id: "$status", count: { $sum: 1 } } }
      ]);
      const counts = {
        all: 0,
        Reviewing: 0,
        Shortlisted: 0,
        Accepted: 0,
        Rejected: 0
      };
      for (const row of countRows) {
        if (row._id in counts) {
          counts[row._id] = row.count;
          counts.all += row.count;
        }
      }
      const filter = { volunteer: volunteerObjectId };
      if (query.status) {
        filter.status = query.status;
      }
      const applications = await Application.find(filter).sort({ createdAt: -1 }).lean();
      const appIds = applications.map((app) => app._id);
      const eventIds = Array.from(
        new Map(applications.map((app) => [app.event.toString(), app.event])).values()
      );
      const [events, latestMessageRows] = await Promise.all([
        eventIds.length > 0 ? Event.find({ _id: { $in: eventIds } }).select("title date startTime endTime location coverImage category coordinator").lean() : Promise.resolve([]),
        appIds.length > 0 ? Message.aggregate([
          {
            $match: {
              application: { $in: appIds },
              to: volunteerObjectId,
              from: { $ne: volunteerObjectId }
            }
          },
          { $sort: { createdAt: -1 } },
          {
            $group: {
              _id: "$application",
              messageId: { $first: "$_id" },
              text: { $first: "$text" },
              from: { $first: "$from" },
              createdAt: { $first: "$createdAt" }
            }
          }
        ]) : Promise.resolve([])
      ]);
      const coordinatorIds = events.map((ev) => ev.coordinator);
      const organiserMap = await getOrganisersByCoordinatorIds(coordinatorIds);
      const eventMap = /* @__PURE__ */ new Map();
      for (const ev of events) {
        eventMap.set(ev._id.toString(), ev);
      }
      const messageMap = /* @__PURE__ */ new Map();
      for (const row of latestMessageRows) {
        messageMap.set(row._id.toString(), row);
      }
      const items = applications.map((app) => {
        const appId = app._id.toString();
        const ev = eventMap.get(app.event.toString());
        const organiser = ev ? organiserMap.get(ev.coordinator.toString()) ?? {
          id: ev.coordinator.toString(),
          name: "VolunteerHub Organiser",
          description: "",
          website: "",
          logo: ""
        } : null;
        const coverImage = ev?.coverImage ?? "";
        const latestMsg = messageMap.get(appId);
        const statusHistory = app.statusHistory && app.statusHistory.length > 0 ? app.statusHistory : [{ status: app.status, at: app.createdAt }];
        return {
          id: appId,
          status: app.status,
          message: app.message ?? "",
          statusHistory,
          createdAt: app.createdAt,
          updatedAt: app.updatedAt,
          latestCoordinatorMessage: latestMsg ? {
            id: latestMsg.messageId.toString(),
            text: latestMsg.text,
            from: latestMsg.from.toString(),
            createdAt: latestMsg.createdAt
          } : null,
          event: ev ? {
            id: ev._id.toString(),
            title: ev.title,
            date: ev.date,
            startTime: ev.startTime,
            endTime: ev.endTime,
            location: ev.location,
            coverImage,
            coverFallbackGradient: getCategoryFallbackGradient(ev.category),
            coverImageExists: checkLocalCoverExists(coverImage),
            category: ev.category,
            organiserName: organiser?.name ?? "VolunteerHub Organiser",
            organiser
          } : null
        };
      });
      res.status(200).json({ items, counts });
    } catch (err) {
      next(err);
    }
  }
);
router7.delete(
  "/:id",
  async (req, res, next) => {
    try {
      if (!isDatabaseConnected()) {
        res.status(503).json({ message: "Database is not connected." });
        return;
      }
      const { id } = applicationIdParamSchema.parse(req.params);
      const volunteerObjectId = new mongoose16.Types.ObjectId(req.user.id);
      const appObjectId = new mongoose16.Types.ObjectId(id);
      const deleted = await Application.findOneAndDelete({
        _id: appObjectId,
        volunteer: volunteerObjectId,
        status: { $in: WITHDRAWABLE_STATUSES }
      }).lean();
      if (!deleted) {
        const ownApplication = await Application.findOne({
          _id: appObjectId,
          volunteer: volunteerObjectId
        }).select("status").lean();
        if (!ownApplication) {
          res.status(404).json({ message: "Application not found." });
          return;
        }
        res.status(400).json({
          message: `Cannot withdraw an application with status ${ownApplication.status}. Only Reviewing or Shortlisted applications can be withdrawn.`
        });
        return;
      }
      await Message.deleteMany({ application: deleted._id });
      res.status(200).json({
        withdrawn: true,
        applicationId: id,
        message: "Application withdrawn."
      });
    } catch (err) {
      next(err);
    }
  }
);
var applications_default = router7;

// server/routes/coordinator.ts
import { Router as Router8 } from "express";
import mongoose18 from "mongoose";

// server/validators/coordinator.ts
import mongoose17 from "mongoose";
import { z as z5 } from "zod";
var EVENT_STATUSES = ["draft", "published", "closed"];
var CREATE_EVENT_STATUSES = ["draft", "published"];
var APPLICATION_STATUSES2 = ["Reviewing", "Shortlisted", "Accepted", "Rejected"];
var APPLICANT_SORTS = ["match", "newest", "oldest", "name", "status"];
var COVER_IMAGE_MAX_BYTES = 300 * 1024;
var ORG_LOGO_MAX_BYTES = 200 * 1024;
var RASTER_DATA_URL_REGEX = /^data:image\/(png|jpe?g|webp|gif);base64,[A-Za-z0-9+/]+={0,2}$/;
function isSafeHttpUrl(value) {
  try {
    const parsed = new URL(value);
    return parsed.protocol === "http:" || parsed.protocol === "https:";
  } catch {
    return false;
  }
}
function isSafeLocalAssetPath(value) {
  return value.startsWith("/assets/") && !value.includes("..") && !value.includes("\\");
}
function buildImageFieldSchema(maxBytes, allowLocalAsset, label) {
  const maxKb = Math.round(maxBytes / 1024);
  return z5.string().trim().optional().default("").superRefine((val, ctx) => {
    if (!val) return;
    if (val.startsWith("data:")) {
      if (!RASTER_DATA_URL_REGEX.test(val)) {
        ctx.addIssue({
          code: z5.ZodIssueCode.custom,
          message: `${label} must be a PNG, JPEG, WebP, or GIF image data URL.`
        });
        return;
      }
      if (Buffer.byteLength(val, "utf8") > maxBytes) {
        ctx.addIssue({
          code: z5.ZodIssueCode.custom,
          message: `${label} data URL must be under ${maxKb} KB.`
        });
      }
      return;
    }
    if (allowLocalAsset && isSafeLocalAssetPath(val)) {
      if (val.length > 500) {
        ctx.addIssue({
          code: z5.ZodIssueCode.custom,
          message: `${label} path is too long.`
        });
      }
      return;
    }
    if (isSafeHttpUrl(val)) {
      if (val.length > 500) {
        ctx.addIssue({
          code: z5.ZodIssueCode.custom,
          message: `${label} URL is too long.`
        });
      }
      return;
    }
    ctx.addIssue({
      code: z5.ZodIssueCode.custom,
      message: allowLocalAsset ? `${label} must be a valid /assets/ path, http(s) URL, or image data URL under ${maxKb} KB.` : `${label} must be a valid http(s) URL or image data URL under ${maxKb} KB.`
    });
  });
}
var optionalDateSchema = z5.preprocess(
  (val) => {
    if (val === void 0 || val === null || val === "") return void 0;
    return val;
  },
  z5.union([z5.string().trim(), z5.date()]).transform((val, ctx) => {
    const parsed = val instanceof Date ? val : new Date(val);
    if (Number.isNaN(parsed.getTime())) {
      ctx.addIssue({
        code: z5.ZodIssueCode.custom,
        message: "Please provide a valid date."
      });
      return z5.NEVER;
    }
    return parsed;
  }).optional()
);
var requiredDateSchema = z5.union([z5.string().trim().min(1, "Event date is required."), z5.date()]).transform((val, ctx) => {
  const parsed = val instanceof Date ? val : new Date(val);
  if (Number.isNaN(parsed.getTime())) {
    ctx.addIssue({
      code: z5.ZodIssueCode.custom,
      message: "Please provide a valid event date."
    });
    return z5.NEVER;
  }
  return parsed;
});
var eventRoleInputSchema = z5.object({
  name: z5.string().trim().min(1, "Role name is required.").max(100),
  count: z5.coerce.number().int().min(1, "Role count must be at least 1.").max(5e3).default(1),
  responsibilities: z5.string().trim().max(600).optional().default("")
});
var scheduleItemInputSchema = z5.object({
  time: z5.string().trim().min(1, "Schedule time is required.").max(40),
  activity: z5.string().trim().min(1, "Schedule activity is required.").max(200)
});
var objectIdParamSchema = z5.object({
  id: z5.string().trim().refine((val) => mongoose17.Types.ObjectId.isValid(val), "Invalid identifier.")
});
var eventBaseFieldsSchema = z5.object({
  title: z5.string().trim().min(2, "Event title must be at least 2 characters.").max(160, "Event title must be 160 characters or fewer."),
  category: z5.string().trim().min(2, "Category is required.").max(60, "Category must be 60 characters or fewer."),
  description: z5.string().trim().min(10, "Description must be at least 10 characters.").max(4e3, "Description must be 4000 characters or fewer."),
  coverImage: buildImageFieldSchema(COVER_IMAGE_MAX_BYTES, true, "Cover image"),
  date: requiredDateSchema,
  startTime: z5.string().trim().min(1, "Start time is required.").max(20),
  endTime: z5.string().trim().min(1, "End time is required.").max(20),
  location: z5.string().trim().max(200).optional().default(""),
  isOnline: z5.boolean().optional().default(false),
  onlineLink: z5.string().trim().max(500).optional().default("").refine((val) => !val || isSafeHttpUrl(val), "Online link must be a valid http(s) URL."),
  volunteersNeeded: z5.coerce.number().int("Volunteers needed must be a whole number.").min(1, "At least 1 volunteer is required.").max(5e3, "Volunteers needed cannot exceed 5000."),
  roles: z5.array(eventRoleInputSchema).max(30).optional().default([]),
  skills: z5.array(z5.string().trim().min(1).max(60)).max(30).optional().default([]),
  requirements: z5.string().trim().max(1500).optional().default(""),
  responsibilities: z5.array(z5.string().trim().min(1).max(300)).max(40).optional().default([]),
  schedule: z5.array(scheduleItemInputSchema).max(40).optional().default([]),
  deadline: optionalDateSchema,
  perks: z5.string().trim().max(1e3).optional().default(""),
  whatToBring: z5.string().trim().max(1e3).optional().default(""),
  applicantQuestion: z5.string().trim().max(500).optional().default("")
});
function refineEventLocation(schema) {
  return schema.superRefine((data, ctx) => {
    const ev = data;
    if (ev.isOnline) {
      if (!ev.onlineLink) {
        ctx.addIssue({
          code: z5.ZodIssueCode.custom,
          path: ["onlineLink"],
          message: "An online link is required for online events."
        });
      }
    } else if (!ev.location) {
      ctx.addIssue({
        code: z5.ZodIssueCode.custom,
        path: ["location"],
        message: "Location is required for in-person events."
      });
    }
  });
}
var createCoordinatorEventSchema = refineEventLocation(
  eventBaseFieldsSchema.extend({
    status: z5.enum(CREATE_EVENT_STATUSES, {
      message: "Status on create must be draft or published."
    }).optional().default("draft")
  })
);
var updateCoordinatorEventSchema = refineEventLocation(
  eventBaseFieldsSchema.extend({
    status: z5.enum(EVENT_STATUSES, {
      message: "Status must be draft, published, or closed."
    }).optional()
  })
);
var updateEventStatusSchema = z5.object({
  status: z5.enum(EVENT_STATUSES, {
    message: "Status must be draft, published, or closed."
  })
});
var coordinatorEventsQuerySchema = z5.object({
  status: z5.preprocess(
    (val) => typeof val === "string" && val.trim() === "" ? void 0 : val,
    z5.enum(EVENT_STATUSES, {
      message: "Status must be draft, published, or closed."
    }).optional()
  ),
  q: z5.string().trim().max(120).optional().default("")
});
var eventApplicantsQuerySchema = z5.object({
  status: z5.preprocess(
    (val) => typeof val === "string" && val.trim() === "" ? void 0 : val,
    z5.enum(APPLICATION_STATUSES2, {
      message: "Status must be Reviewing, Shortlisted, Accepted, or Rejected."
    }).optional()
  ),
  q: z5.string().trim().max(120).optional().default(""),
  sort: z5.preprocess(
    (val) => typeof val === "string" && val.trim() === "" ? void 0 : val,
    z5.enum(APPLICANT_SORTS).optional().default("match")
  )
});
var updateApplicationStatusSchema = z5.object({
  status: z5.enum(APPLICATION_STATUSES2, {
    message: "Status must be Reviewing, Shortlisted, Accepted, or Rejected."
  }),
  message: z5.string().trim().max(1e3, "Message must be 1000 characters or fewer.").optional().default("")
});
var updateApplicationNotesSchema = z5.object({
  notes: z5.string().trim().max(2e3, "Notes must be 2000 characters or fewer.")
});
var bulkUpdateApplicationStatusSchema = z5.object({
  ids: z5.array(
    z5.string().trim().refine((val) => mongoose17.Types.ObjectId.isValid(val), "Invalid application ID.")
  ).min(1, "Provide at least one application ID.").max(100, "Cannot update more than 100 applications at once.").transform((arr) => Array.from(new Set(arr))),
  status: z5.enum(APPLICATION_STATUSES2, {
    message: "Status must be Reviewing, Shortlisted, Accepted, or Rejected."
  })
});
var updateOrganisationSchema = z5.object({
  name: z5.string().trim().min(2, "Organisation name must be at least 2 characters.").max(140, "Organisation name must be 140 characters or fewer."),
  description: z5.string().trim().max(1500, "Description must be 1500 characters or fewer.").optional().default(""),
  website: z5.string().trim().max(300, "Website URL must be 300 characters or fewer.").optional().default("").refine((val) => !val || isSafeHttpUrl(val), "Website must be a valid http(s) URL."),
  logo: buildImageFieldSchema(ORG_LOGO_MAX_BYTES, false, "Organisation logo")
});

// server/routes/coordinator.ts
var router8 = Router8();
router8.use(requireAuth, requireRole("coordinator"));
var STATUS_SORT_RANK = {
  Reviewing: 0,
  Shortlisted: 1,
  Accepted: 2,
  Rejected: 3
};
function emptyEventAppCounts() {
  return {
    applicantCount: 0,
    acceptedCount: 0,
    reviewingCount: 0,
    shortlistedCount: 0,
    rejectedCount: 0
  };
}
async function getApplicationCountsByEventIds(eventIds) {
  const map = /* @__PURE__ */ new Map();
  if (eventIds.length === 0) return map;
  const rows = await Application.aggregate([
    { $match: { event: { $in: eventIds } } },
    {
      $group: {
        _id: { event: "$event", status: "$status" },
        count: { $sum: 1 }
      }
    }
  ]);
  for (const row of rows) {
    const eventKey = row._id.event.toString();
    const bucket = map.get(eventKey) ?? emptyEventAppCounts();
    bucket.applicantCount += row.count;
    if (row._id.status === "Accepted") bucket.acceptedCount += row.count;
    else if (row._id.status === "Reviewing") bucket.reviewingCount += row.count;
    else if (row._id.status === "Shortlisted") bucket.shortlistedCount += row.count;
    else if (row._id.status === "Rejected") bucket.rejectedCount += row.count;
    map.set(eventKey, bucket);
  }
  return map;
}
function formatCoordinatorEvent(event, counts = emptyEventAppCounts()) {
  const coverImage = event.coverImage ?? "";
  const spotsLeft = Math.max(0, event.volunteersNeeded - counts.acceptedCount);
  const roleDetails = normalizeEventRoleDetails({
    roles: event.roles,
    roleDetails: event.roleDetails
  });
  return {
    id: event._id.toString(),
    coordinator: event.coordinator.toString(),
    title: event.title,
    category: event.category,
    description: event.description,
    coverImage,
    coverFallbackGradient: getCategoryFallbackGradient(event.category),
    coverImageExists: checkLocalCoverExists(coverImage),
    date: event.date,
    startTime: event.startTime,
    endTime: event.endTime,
    location: event.location,
    isOnline: Boolean(event.isOnline),
    onlineLink: event.onlineLink ?? "",
    volunteersNeeded: event.volunteersNeeded,
    roles: roleDetails,
    skills: event.skills ?? [],
    requirements: event.requirements ?? "",
    responsibilities: event.responsibilities ?? [],
    schedule: event.schedule ?? [],
    deadline: event.deadline ?? null,
    perks: event.perks ?? "",
    whatToBring: event.whatToBring ?? "",
    applicantQuestion: event.applicantQuestion ?? "",
    status: event.status,
    applicantCount: counts.applicantCount,
    acceptedCount: counts.acceptedCount,
    reviewingCount: counts.reviewingCount,
    shortlistedCount: counts.shortlistedCount,
    rejectedCount: counts.rejectedCount,
    spotsLeft,
    filledPercent: event.volunteersNeeded > 0 ? Math.min(100, Math.round(counts.acceptedCount / event.volunteersNeeded * 100)) : 0,
    createdAt: event.createdAt,
    updatedAt: event.updatedAt
  };
}
function buildStatusNotificationText(eventTitle, status, message) {
  const base = `Your application for ${eventTitle} was ${status}`;
  const trimmed = message?.trim();
  const combined = trimmed ? `${base}: ${trimmed}` : base;
  return combined.length > 500 ? `${combined.slice(0, 497)}...` : combined;
}
function toUtcDayKey(date) {
  const year = date.getUTCFullYear();
  const month = String(date.getUTCMonth() + 1).padStart(2, "0");
  const day = String(date.getUTCDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}
async function assertOwnedEvent(eventId, coordinatorId) {
  const event = await Event.findById(eventId);
  if (!event) {
    return { status: 404, message: "Event not found." };
  }
  if (event.coordinator.toString() !== coordinatorId) {
    return { status: 403, message: "You do not have permission to access this event." };
  }
  return { event };
}
router8.get(
  "/dashboard",
  async (req, res, next) => {
    try {
      if (!isDatabaseConnected()) {
        res.status(503).json({ message: "Database is not connected." });
        return;
      }
      const coordinatorObjectId = new mongoose18.Types.ObjectId(req.user.id);
      const myEvents = await Event.find({ coordinator: coordinatorObjectId }).sort({ date: 1 }).lean();
      const eventIds = myEvents.map((ev) => ev._id);
      const today = startOfToday();
      const thirtyDaysStart = new Date(Date.UTC(
        (/* @__PURE__ */ new Date()).getUTCFullYear(),
        (/* @__PURE__ */ new Date()).getUTCMonth(),
        (/* @__PURE__ */ new Date()).getUTCDate() - 29,
        0,
        0,
        0,
        0
      ));
      const [countsMap, dailyRows] = await Promise.all([
        getApplicationCountsByEventIds(eventIds),
        eventIds.length > 0 ? Application.aggregate([
          {
            $match: {
              event: { $in: eventIds },
              createdAt: { $gte: thirtyDaysStart }
            }
          },
          {
            $group: {
              _id: {
                $dateToString: { format: "%Y-%m-%d", date: "$createdAt", timezone: "UTC" }
              },
              count: { $sum: 1 }
            }
          }
        ]) : Promise.resolve([])
      ]);
      const dailyMap = /* @__PURE__ */ new Map();
      for (const row of dailyRows) {
        dailyMap.set(row._id, row.count);
      }
      const applicationsPerDay = [];
      for (let i = 0; i < 30; i++) {
        const d = new Date(thirtyDaysStart);
        d.setUTCDate(thirtyDaysStart.getUTCDate() + i);
        const key = toUtcDayKey(d);
        applicationsPerDay.push({ date: key, count: dailyMap.get(key) ?? 0 });
      }
      const countsByStatus = {
        all: 0,
        Reviewing: 0,
        Shortlisted: 0,
        Accepted: 0,
        Rejected: 0
      };
      let activeEvents = 0;
      const needsAttention = [];
      const upcomingEvents = [];
      for (const ev of myEvents) {
        const evCounts = countsMap.get(ev._id.toString()) ?? emptyEventAppCounts();
        countsByStatus.all += evCounts.applicantCount;
        countsByStatus.Reviewing += evCounts.reviewingCount;
        countsByStatus.Shortlisted += evCounts.shortlistedCount;
        countsByStatus.Accepted += evCounts.acceptedCount;
        countsByStatus.Rejected += evCounts.rejectedCount;
        if (ev.status === "published") {
          activeEvents++;
        }
        const formatted = formatCoordinatorEvent(ev, evCounts);
        if (evCounts.reviewingCount > 0) {
          needsAttention.push(formatted);
        }
        if (new Date(ev.date).getTime() >= today.getTime()) {
          upcomingEvents.push(formatted);
        }
      }
      needsAttention.sort((a, b) => {
        if (b.reviewingCount !== a.reviewingCount) return b.reviewingCount - a.reviewingCount;
        return new Date(a.date).getTime() - new Date(b.date).getTime();
      });
      res.setHeader("Cache-Control", "no-store");
      res.status(200).json({
        stats: {
          activeEvents,
          totalApplicants: countsByStatus.all,
          awaitingReview: countsByStatus.Reviewing,
          volunteersConfirmed: countsByStatus.Accepted
        },
        applicationsPerDay,
        countsByStatus,
        needsAttention,
        upcomingEvents
      });
    } catch (err) {
      next(err);
    }
  }
);
router8.get(
  "/events",
  async (req, res, next) => {
    try {
      if (!isDatabaseConnected()) {
        res.status(503).json({ message: "Database is not connected." });
        return;
      }
      const query = coordinatorEventsQuerySchema.parse(req.query);
      const filter = {
        coordinator: new mongoose18.Types.ObjectId(req.user.id)
      };
      if (query.status) {
        filter.status = query.status;
      }
      if (query.q) {
        const qRegex = new RegExp(escapeRegex(query.q), "i");
        filter.$or = [{ title: qRegex }, { location: qRegex }, { category: qRegex }];
      }
      const rawEvents = await Event.find(filter).sort({ date: 1, createdAt: -1 }).lean();
      const countsMap = await getApplicationCountsByEventIds(rawEvents.map((ev) => ev._id));
      const items = rawEvents.map(
        (ev) => formatCoordinatorEvent(ev, countsMap.get(ev._id.toString()))
      );
      res.setHeader("Cache-Control", "no-store");
      res.status(200).json({ items, total: items.length });
    } catch (err) {
      next(err);
    }
  }
);
router8.post(
  "/events",
  async (req, res, next) => {
    try {
      if (!isDatabaseConnected()) {
        res.status(503).json({ message: "Database is not connected." });
        return;
      }
      const parsed = createCoordinatorEventSchema.parse(req.body ?? {});
      const roleDetails = parsed.roles.map((r) => ({
        name: r.name,
        count: r.count,
        responsibilities: r.responsibilities
      }));
      const event = await Event.create({
        coordinator: new mongoose18.Types.ObjectId(req.user.id),
        title: parsed.title,
        category: parsed.category,
        description: parsed.description,
        coverImage: parsed.coverImage,
        date: parsed.date,
        startTime: parsed.startTime,
        endTime: parsed.endTime,
        location: parsed.location || (parsed.isOnline ? "Online" : ""),
        isOnline: parsed.isOnline,
        onlineLink: parsed.isOnline ? parsed.onlineLink : "",
        volunteersNeeded: parsed.volunteersNeeded,
        roles: roleDetails.map((r) => r.name),
        roleDetails,
        skills: parsed.skills,
        requirements: parsed.requirements,
        responsibilities: parsed.responsibilities,
        schedule: parsed.schedule,
        deadline: parsed.deadline,
        perks: parsed.perks,
        whatToBring: parsed.whatToBring,
        applicantQuestion: parsed.applicantQuestion,
        status: parsed.status
      });
      res.status(201).json({
        event: formatCoordinatorEvent(event),
        message: "Event created."
      });
    } catch (err) {
      next(err);
    }
  }
);
router8.put(
  "/events/:id",
  async (req, res, next) => {
    try {
      if (!isDatabaseConnected()) {
        res.status(503).json({ message: "Database is not connected." });
        return;
      }
      const { id } = objectIdParamSchema.parse(req.params);
      const parsed = updateCoordinatorEventSchema.parse(req.body ?? {});
      const owned = await assertOwnedEvent(id, req.user.id);
      if (!owned.event) {
        res.status(owned.status).json({ message: owned.message });
        return;
      }
      const event = owned.event;
      const roleDetails = parsed.roles.map((r) => ({
        name: r.name,
        count: r.count,
        responsibilities: r.responsibilities
      }));
      event.title = parsed.title;
      event.category = parsed.category;
      event.description = parsed.description;
      event.coverImage = parsed.coverImage;
      event.date = parsed.date;
      event.startTime = parsed.startTime;
      event.endTime = parsed.endTime;
      event.location = parsed.location || (parsed.isOnline ? "Online" : "");
      event.isOnline = parsed.isOnline;
      event.onlineLink = parsed.isOnline ? parsed.onlineLink : "";
      event.volunteersNeeded = parsed.volunteersNeeded;
      event.roles = roleDetails.map((r) => r.name);
      event.roleDetails = roleDetails;
      event.skills = parsed.skills;
      event.requirements = parsed.requirements;
      event.responsibilities = parsed.responsibilities;
      event.schedule = parsed.schedule;
      event.deadline = parsed.deadline;
      event.perks = parsed.perks;
      event.whatToBring = parsed.whatToBring;
      event.applicantQuestion = parsed.applicantQuestion;
      if (parsed.status) {
        event.status = parsed.status;
      }
      await event.save();
      const countsMap = await getApplicationCountsByEventIds([event._id]);
      res.status(200).json({
        event: formatCoordinatorEvent(event, countsMap.get(event._id.toString())),
        message: "Event updated."
      });
    } catch (err) {
      next(err);
    }
  }
);
router8.patch(
  "/events/:id/status",
  async (req, res, next) => {
    try {
      if (!isDatabaseConnected()) {
        res.status(503).json({ message: "Database is not connected." });
        return;
      }
      const { id } = objectIdParamSchema.parse(req.params);
      const { status } = updateEventStatusSchema.parse(req.body ?? {});
      const owned = await assertOwnedEvent(id, req.user.id);
      if (!owned.event) {
        res.status(owned.status).json({ message: owned.message });
        return;
      }
      owned.event.status = status;
      await owned.event.save();
      const countsMap = await getApplicationCountsByEventIds([owned.event._id]);
      res.status(200).json({
        event: formatCoordinatorEvent(owned.event, countsMap.get(owned.event._id.toString())),
        message: `Event status updated to ${status}.`
      });
    } catch (err) {
      next(err);
    }
  }
);
router8.post(
  "/events/:id/duplicate",
  async (req, res, next) => {
    try {
      if (!isDatabaseConnected()) {
        res.status(503).json({ message: "Database is not connected." });
        return;
      }
      const { id } = objectIdParamSchema.parse(req.params);
      const owned = await assertOwnedEvent(id, req.user.id);
      if (!owned.event) {
        res.status(owned.status).json({ message: owned.message });
        return;
      }
      const source = owned.event;
      const roleDetails = normalizeEventRoleDetails({
        roles: source.roles,
        roleDetails: source.roleDetails
      });
      const copyTitle = `${source.title} (Copy)`.slice(0, 160);
      const duplicate = await Event.create({
        coordinator: source.coordinator,
        title: copyTitle,
        category: source.category,
        description: source.description,
        coverImage: source.coverImage,
        date: source.date,
        startTime: source.startTime,
        endTime: source.endTime,
        location: source.location,
        isOnline: source.isOnline,
        onlineLink: source.onlineLink,
        volunteersNeeded: source.volunteersNeeded,
        roles: roleDetails.map((r) => r.name),
        roleDetails,
        skills: [...source.skills ?? []],
        requirements: source.requirements,
        responsibilities: [...source.responsibilities ?? []],
        schedule: (source.schedule ?? []).map((s) => ({ time: s.time, activity: s.activity })),
        deadline: source.deadline,
        perks: source.perks,
        whatToBring: source.whatToBring,
        applicantQuestion: source.applicantQuestion,
        status: "draft"
      });
      res.status(201).json({
        event: formatCoordinatorEvent(duplicate),
        message: "Event duplicated as draft."
      });
    } catch (err) {
      next(err);
    }
  }
);
router8.delete(
  "/events/:id",
  async (req, res, next) => {
    try {
      if (!isDatabaseConnected()) {
        res.status(503).json({ message: "Database is not connected." });
        return;
      }
      const { id } = objectIdParamSchema.parse(req.params);
      const owned = await assertOwnedEvent(id, req.user.id);
      if (!owned.event) {
        res.status(owned.status).json({ message: owned.message });
        return;
      }
      const applicationCount = await Application.countDocuments({ event: owned.event._id });
      if (applicationCount > 0) {
        res.status(409).json({
          message: `Cannot delete this event because it has ${applicationCount} application${applicationCount === 1 ? "" : "s"}. Close the event instead.`
        });
        return;
      }
      await Event.deleteOne({ _id: owned.event._id, coordinator: owned.event.coordinator });
      res.status(200).json({
        deleted: true,
        eventId: id,
        message: "Event deleted."
      });
    } catch (err) {
      next(err);
    }
  }
);
router8.get(
  "/events/:id/applicants",
  async (req, res, next) => {
    try {
      if (!isDatabaseConnected()) {
        res.status(503).json({ message: "Database is not connected." });
        return;
      }
      const { id } = objectIdParamSchema.parse(req.params);
      const query = eventApplicantsQuerySchema.parse(req.query);
      const owned = await assertOwnedEvent(id, req.user.id);
      if (!owned.event) {
        res.status(owned.status).json({ message: owned.message });
        return;
      }
      const event = owned.event;
      const allApps = await Application.find({ event: event._id }).lean();
      const counts = {
        all: 0,
        Reviewing: 0,
        Shortlisted: 0,
        Accepted: 0,
        Rejected: 0
      };
      for (const app of allApps) {
        counts.all++;
        if (app.status in counts) counts[app.status]++;
      }
      const volunteerIds = allApps.map((app) => app.volunteer);
      const [users, profiles] = await Promise.all([
        volunteerIds.length > 0 ? User.find({ _id: { $in: volunteerIds } }).select("name email").lean() : Promise.resolve([]),
        volunteerIds.length > 0 ? VolunteerProfile.find({ user: { $in: volunteerIds } }).select("user avatar city skills experience").lean() : Promise.resolve([])
      ]);
      const userMap = /* @__PURE__ */ new Map();
      for (const u of users) {
        userMap.set(u._id.toString(), { name: u.name, email: u.email });
      }
      const profileMap = /* @__PURE__ */ new Map();
      for (const p of profiles) {
        profileMap.set(p.user.toString(), p);
      }
      const requiredSkills = event.skills ?? [];
      const qLower = query.q.toLowerCase();
      let items = allApps.map((app) => {
        const volKey = app.volunteer.toString();
        const u = userMap.get(volKey);
        const p = profileMap.get(volKey);
        const skills = p?.skills ?? [];
        const match = computeSkillMatch(requiredSkills, skills);
        const matchPercent = match.total > 0 ? Math.round(match.matched / match.total * 100) : 100;
        return {
          id: app._id.toString(),
          eventId: event._id.toString(),
          volunteerId: volKey,
          name: u?.name ?? "Volunteer",
          email: u?.email ?? "",
          avatar: p?.avatar ?? "",
          city: p?.city ?? "",
          skills,
          matchPercent,
          matchedSkills: match.matchedSkills,
          experienceCount: p?.experience?.length ?? 0,
          appliedAt: app.createdAt,
          createdAt: app.createdAt,
          status: app.status,
          notes: app.notes ?? "",
          message: app.message ?? ""
        };
      }).filter((item) => {
        if (query.status && item.status !== query.status) return false;
        if (!qLower) return true;
        const haystack = [item.name, item.email, item.city, ...item.skills].join(" ").toLowerCase();
        return haystack.includes(qLower);
      });
      switch (query.sort) {
        case "newest":
          items = items.sort(
            (a, b) => new Date(b.appliedAt).getTime() - new Date(a.appliedAt).getTime()
          );
          break;
        case "oldest":
          items = items.sort(
            (a, b) => new Date(a.appliedAt).getTime() - new Date(b.appliedAt).getTime()
          );
          break;
        case "name":
          items = items.sort((a, b) => a.name.localeCompare(b.name));
          break;
        case "status":
          items = items.sort((a, b) => STATUS_SORT_RANK[a.status] - STATUS_SORT_RANK[b.status]);
          break;
        case "match":
        default:
          items = items.sort((a, b) => {
            if (b.matchPercent !== a.matchPercent) return b.matchPercent - a.matchPercent;
            return new Date(b.appliedAt).getTime() - new Date(a.appliedAt).getTime();
          });
          break;
      }
      res.setHeader("Cache-Control", "no-store");
      res.status(200).json({
        event: {
          id: event._id.toString(),
          title: event.title,
          date: event.date,
          location: event.location,
          status: event.status,
          volunteersNeeded: event.volunteersNeeded,
          acceptedCount: counts.Accepted,
          spotsLeft: Math.max(0, event.volunteersNeeded - counts.Accepted),
          skills: requiredSkills
        },
        counts,
        items
      });
    } catch (err) {
      next(err);
    }
  }
);
router8.post(
  "/applications/bulk-status",
  async (req, res, next) => {
    try {
      if (!isDatabaseConnected()) {
        res.status(503).json({ message: "Database is not connected." });
        return;
      }
      const { ids, status } = bulkUpdateApplicationStatusSchema.parse(req.body ?? {});
      const objectIds = ids.map((id) => new mongoose18.Types.ObjectId(id));
      const applications = await Application.find({ _id: { $in: objectIds } });
      if (applications.length !== ids.length) {
        res.status(404).json({ message: "One or more applications were not found." });
        return;
      }
      const eventIds = Array.from(
        new Map(applications.map((app) => [app.event.toString(), app.event])).values()
      );
      const events = await Event.find({ _id: { $in: eventIds } });
      const eventMap = /* @__PURE__ */ new Map();
      for (const ev of events) {
        if (ev.coordinator.toString() !== req.user.id) {
          res.status(403).json({
            message: "You do not have permission to update one or more selected applications."
          });
          return;
        }
        eventMap.set(ev._id.toString(), ev);
      }
      if (applications.length !== ids.length || eventMap.size !== eventIds.length) {
        res.status(404).json({ message: "Related event could not be found." });
        return;
      }
      if (status === "Accepted") {
        const acceptedMap = await getAcceptedCountsByEventIds(eventIds);
        const additionsByEvent = /* @__PURE__ */ new Map();
        for (const app of applications) {
          if (app.status !== "Accepted") {
            const key = app.event.toString();
            additionsByEvent.set(key, (additionsByEvent.get(key) ?? 0) + 1);
          }
        }
        for (const [eventKey, additionalCount] of additionsByEvent.entries()) {
          const ev = eventMap.get(eventKey);
          if (!ev) continue;
          const currentAccepted = acceptedMap.get(eventKey) ?? 0;
          if (currentAccepted + additionalCount > ev.volunteersNeeded) {
            const remaining = Math.max(0, ev.volunteersNeeded - currentAccepted);
            res.status(400).json({
              message: `"${ev.title}" only has ${remaining} spot${remaining === 1 ? "" : "s"} left.`
            });
            return;
          }
        }
      }
      const notificationsToInsert = [];
      const updated = [];
      for (const app of applications) {
        const changed = app.status !== status;
        if (changed) {
          app.status = status;
          await app.save();
          const ev = eventMap.get(app.event.toString());
          if (ev) {
            notificationsToInsert.push({
              user: app.volunteer,
              type: "application_status",
              text: buildStatusNotificationText(ev.title, status),
              read: false,
              link: "/my-applications"
            });
          }
        }
        updated.push({ id: app._id.toString(), status: app.status, changed });
      }
      if (notificationsToInsert.length > 0) {
        try {
          await Notification.insertMany(notificationsToInsert);
        } catch (notifErr) {
          console.error(
            "[VolunteerHub] Bulk notification error:",
            notifErr instanceof Error ? notifErr.message : notifErr
          );
        }
      }
      res.status(200).json({
        updatedCount: updated.filter((u) => u.changed).length,
        status,
        items: updated,
        message: `Updated ${updated.filter((u) => u.changed).length} application(s) to ${status}.`
      });
    } catch (err) {
      next(err);
    }
  }
);
router8.get(
  "/applications/:id",
  async (req, res, next) => {
    try {
      if (!isDatabaseConnected()) {
        res.status(503).json({ message: "Database is not connected." });
        return;
      }
      const { id } = objectIdParamSchema.parse(req.params);
      const application = await Application.findById(id).lean();
      if (!application) {
        res.status(404).json({ message: "Application not found." });
        return;
      }
      const owned = await assertOwnedEvent(application.event.toString(), req.user.id);
      if (!owned.event) {
        res.status(owned.status).json({ message: owned.message });
        return;
      }
      const event = owned.event;
      const [volunteerUser, volunteerProfile] = await Promise.all([
        User.findById(application.volunteer).select("name email createdAt").lean(),
        VolunteerProfile.findOne({ user: application.volunteer }).lean()
      ]);
      const skills = volunteerProfile?.skills ?? [];
      const match = computeSkillMatch(event.skills ?? [], skills);
      const matchPercent = match.total > 0 ? Math.round(match.matched / match.total * 100) : 100;
      res.setHeader("Cache-Control", "no-store");
      res.status(200).json({
        application: {
          id: application._id.toString(),
          status: application.status,
          message: application.message ?? "",
          notes: application.notes ?? "",
          statusHistory: application.statusHistory && application.statusHistory.length > 0 ? application.statusHistory : [{ status: application.status, at: application.createdAt }],
          createdAt: application.createdAt,
          updatedAt: application.updatedAt,
          matchPercent,
          matchedSkills: match.matchedSkills,
          event: {
            id: event._id.toString(),
            title: event.title,
            category: event.category,
            date: event.date,
            startTime: event.startTime,
            endTime: event.endTime,
            location: event.location,
            skills: event.skills ?? [],
            volunteersNeeded: event.volunteersNeeded,
            status: event.status
          },
          volunteer: {
            id: application.volunteer.toString(),
            name: volunteerUser?.name ?? "Volunteer",
            email: volunteerUser?.email ?? "",
            avatar: volunteerProfile?.avatar ?? "",
            city: volunteerProfile?.city ?? "",
            phone: volunteerProfile?.phone ?? "",
            bio: volunteerProfile?.bio ?? "",
            skills,
            interests: volunteerProfile?.interests ?? [],
            availability: volunteerProfile?.availability ?? [],
            experience: volunteerProfile?.experience ?? [],
            experienceCount: volunteerProfile?.experience?.length ?? 0
          }
        }
      });
    } catch (err) {
      next(err);
    }
  }
);
router8.patch(
  "/applications/:id/status",
  async (req, res, next) => {
    try {
      if (!isDatabaseConnected()) {
        res.status(503).json({ message: "Database is not connected." });
        return;
      }
      const { id } = objectIdParamSchema.parse(req.params);
      const { status, message } = updateApplicationStatusSchema.parse(req.body ?? {});
      const application = await Application.findById(id);
      if (!application) {
        res.status(404).json({ message: "Application not found." });
        return;
      }
      const owned = await assertOwnedEvent(application.event.toString(), req.user.id);
      if (!owned.event) {
        res.status(owned.status).json({ message: owned.message });
        return;
      }
      const event = owned.event;
      const statusChanged = application.status !== status;
      if (status === "Accepted" && statusChanged) {
        const acceptedCount = await Application.countDocuments({
          event: event._id,
          status: "Accepted",
          _id: { $ne: application._id }
        });
        if (acceptedCount >= event.volunteersNeeded) {
          res.status(400).json({ message: "This event has no spots left." });
          return;
        }
      }
      if (statusChanged) {
        application.status = status;
        await application.save();
      }
      const trimmedMessage = message.trim();
      if (trimmedMessage) {
        await Message.create({
          application: application._id,
          from: new mongoose18.Types.ObjectId(req.user.id),
          to: application.volunteer,
          text: trimmedMessage
        });
      }
      if (statusChanged || trimmedMessage) {
        try {
          await Notification.create({
            user: application.volunteer,
            type: "application_status",
            text: buildStatusNotificationText(event.title, status, trimmedMessage),
            read: false,
            link: "/my-applications"
          });
        } catch (notifErr) {
          console.error(
            "[VolunteerHub] Failed to create volunteer notification:",
            notifErr instanceof Error ? notifErr.message : notifErr
          );
        }
      }
      res.status(200).json({
        application: {
          id: application._id.toString(),
          event: application.event.toString(),
          volunteer: application.volunteer.toString(),
          status: application.status,
          statusHistory: application.statusHistory,
          notes: application.notes,
          updatedAt: application.updatedAt
        },
        message: `Application updated to ${status}.`
      });
    } catch (err) {
      next(err);
    }
  }
);
router8.patch(
  "/applications/:id/notes",
  async (req, res, next) => {
    try {
      if (!isDatabaseConnected()) {
        res.status(503).json({ message: "Database is not connected." });
        return;
      }
      const { id } = objectIdParamSchema.parse(req.params);
      const { notes } = updateApplicationNotesSchema.parse(req.body ?? {});
      const application = await Application.findById(id);
      if (!application) {
        res.status(404).json({ message: "Application not found." });
        return;
      }
      const owned = await assertOwnedEvent(application.event.toString(), req.user.id);
      if (!owned.event) {
        res.status(owned.status).json({ message: owned.message });
        return;
      }
      application.notes = notes;
      await application.save();
      res.status(200).json({
        application: {
          id: application._id.toString(),
          notes: application.notes,
          updatedAt: application.updatedAt
        },
        message: "Notes saved."
      });
    } catch (err) {
      next(err);
    }
  }
);
router8.get(
  "/organisation",
  async (req, res, next) => {
    try {
      if (!isDatabaseConnected()) {
        res.status(503).json({ message: "Database is not connected." });
        return;
      }
      const userObjectId = new mongoose18.Types.ObjectId(req.user.id);
      let org = await Organisation.findOne({ user: userObjectId }).lean();
      if (!org) {
        const userDoc = await User.findById(userObjectId).select("name").lean();
        const created = await Organisation.create({
          user: userObjectId,
          name: userDoc?.name || "VolunteerHub Organiser",
          description: "",
          website: "",
          logo: ""
        });
        org = created.toObject();
      }
      res.setHeader("Cache-Control", "no-store");
      res.status(200).json({
        organisation: {
          id: org._id.toString(),
          user: org.user.toString(),
          name: org.name ?? "",
          description: org.description ?? "",
          website: org.website ?? "",
          logo: org.logo ?? "",
          createdAt: org.createdAt,
          updatedAt: org.updatedAt
        }
      });
    } catch (err) {
      next(err);
    }
  }
);
router8.put(
  "/organisation",
  async (req, res, next) => {
    try {
      if (!isDatabaseConnected()) {
        res.status(503).json({ message: "Database is not connected." });
        return;
      }
      const parsed = updateOrganisationSchema.parse(req.body ?? {});
      const userObjectId = new mongoose18.Types.ObjectId(req.user.id);
      const org = await Organisation.findOneAndUpdate(
        { user: userObjectId },
        {
          $set: {
            name: parsed.name,
            description: parsed.description,
            website: parsed.website,
            logo: parsed.logo
          },
          $setOnInsert: { user: userObjectId }
        },
        { upsert: true, new: true, runValidators: true }
      ).lean();
      if (!org) {
        res.status(500).json({ message: "Could not save organisation profile." });
        return;
      }
      res.status(200).json({
        organisation: {
          id: org._id.toString(),
          user: org.user.toString(),
          name: org.name ?? "",
          description: org.description ?? "",
          website: org.website ?? "",
          logo: org.logo ?? "",
          createdAt: org.createdAt,
          updatedAt: org.updatedAt
        },
        message: "Organisation updated."
      });
    } catch (err) {
      next(err);
    }
  }
);
var coordinator_default = router8;

// server/middleware/errorHandler.ts
import { ZodError } from "zod";
import mongoose19 from "mongoose";
function errorHandler(err, _req, res, _next) {
  if (err instanceof ZodError) {
    const firstIssue = err.issues[0];
    const message = firstIssue?.message || "Invalid request data.";
    res.status(400).json({ message });
    return;
  }
  if (err instanceof mongoose19.Error.ValidationError) {
    const firstErr = Object.values(err.errors)[0];
    res.status(400).json({ message: firstErr?.message || "Validation failed." });
    return;
  }
  if (err instanceof mongoose19.Error.CastError) {
    res.status(400).json({ message: "Invalid identifier format." });
    return;
  }
  const maybeDuplicate = err;
  if (maybeDuplicate && maybeDuplicate.code === 11e3) {
    const field = maybeDuplicate.keyPattern ? Object.keys(maybeDuplicate.keyPattern)[0] : void 0;
    const message = field === "email" ? "An account with this email already exists." : "This record already exists.";
    res.status(409).json({ message });
    return;
  }
  if (err instanceof SyntaxError && "body" in err) {
    res.status(400).json({ message: "Malformed JSON request body." });
    return;
  }
  const statusCode = err && typeof err === "object" && "statusCode" in err && typeof err.statusCode === "number" ? err.statusCode : 500;
  if (statusCode >= 500) {
    console.error("[VolunteerHub] Unhandled server error:", err instanceof Error ? err.message : err);
  }
  res.status(statusCode).json({
    message: statusCode >= 500 ? "Internal server error." : "Request could not be completed."
  });
}

// server/index.ts
var __filename2 = fileURLToPath3(import.meta.url);
var __dirname2 = path3.dirname(__filename2);
var ROOT_DIR = path3.resolve(__dirname2, "..");
function buildAllowedOrigins() {
  const origins = /* @__PURE__ */ new Set([
    `http://localhost:${env.PORT}`,
    `http://127.0.0.1:${env.PORT}`
  ]);
  if (env.APP_URL) {
    origins.add(env.APP_URL.replace(/\/$/, ""));
  }
  return origins;
}
async function startServer() {
  const app = express();
  app.set("trust proxy", 1);
  app.use(
    helmet({
      contentSecurityPolicy: false,
      crossOriginResourcePolicy: false,
      frameguard: false
    })
  );
  const allowedOrigins = buildAllowedOrigins();
  app.use(
    cors({
      origin(origin, callback) {
        if (!origin) {
          callback(null, true);
          return;
        }
        if (allowedOrigins.has(origin.replace(/\/$/, ""))) {
          callback(null, true);
          return;
        }
        callback(null, false);
      },
      credentials: false,
      methods: ["GET", "POST", "PATCH", "PUT", "DELETE", "OPTIONS"],
      allowedHeaders: ["Content-Type", "Authorization"]
    })
  );
  app.use(express.json({ limit: "1mb" }));
  app.use(express.urlencoded({ extended: false, limit: "1mb" }));
  app.use("/api/health", health_default);
  app.use("/api/auth", auth_default);
  app.use("/api/meta", meta_default);
  app.use("/api/profile", profile_default);
  app.use("/api/events", events_default);
  app.use("/api/saved", saved_default);
  app.use("/api/applications", applications_default);
  app.use("/api/coordinator", coordinator_default);
  app.use("/api", (_req, res) => {
    res.status(404).json({ message: "API endpoint not found." });
  });
  if (!env.IS_PROD) {
    const { createServer: createViteServer } = await import("vite");
    const vite = await createViteServer({
      configFile: path3.resolve(ROOT_DIR, "vite.config.ts"),
      server: { middlewareMode: true },
      appType: "spa"
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path3.resolve(ROOT_DIR, "dist");
    const indexPath = path3.resolve(distDir, "index.html");
    app.use(express.static(distDir));
    app.get("*", (_req, res) => {
      if (fs2.existsSync(indexPath)) {
        res.sendFile(indexPath);
      } else {
        res.status(404).json({ message: "Client build not found." });
      }
    });
  }
  app.use(errorHandler);
  app.listen(env.PORT, env.HOST, () => {
    console.log(`[VolunteerHub] Server running on http://${env.HOST}:${env.PORT} (${env.NODE_ENV})`);
  });
  void (async () => {
    const connected = await connectDB();
    if (connected && env.SEED_ON_START) {
      try {
        await seedDatabase();
      } catch (err) {
        const msg = err instanceof Error ? err.message : "Unknown seed error";
        console.error(`[VolunteerHub] Seed on start failed: ${msg}`);
      }
    }
  })();
}
startServer().catch((err) => {
  console.error("[VolunteerHub] Failed to start server:", err instanceof Error ? err.message : err);
  process.exit(1);
});
