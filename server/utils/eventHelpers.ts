import fs from 'fs';
import path from 'path';
import {fileURLToPath} from 'url';
import mongoose, {type Types} from 'mongoose';
import {
  Application,
  Organisation,
  SavedEvent,
  User,
  type ApplicationStatus,
  type EventStatus,
  type IEventRole,
  type IScheduleItem,
} from '../models/index.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const PUBLIC_DIR = path.resolve(__dirname, '..', '..', 'public');

const CATEGORY_GRADIENTS: Record<string, string> = {
  environment: 'linear-gradient(135deg, #064E3B 0%, #0D9488 55%, #38BDF8 100%)',
  education: 'linear-gradient(135deg, #0B1D4D 0%, #1D4ED8 55%, #60A5FA 100%)',
  health: 'linear-gradient(135deg, #1E3A8A 0%, #0284C7 55%, #4ADE80 100%)',
  animals: 'linear-gradient(135deg, #0F172A 0%, #047857 55%, #34D399 100%)',
  sports: 'linear-gradient(135deg, #07122E 0%, #1D4ED8 50%, #38BDF8 100%)',
  community: 'linear-gradient(135deg, #1E1B4B 0%, #4338CA 55%, #38BDF8 100%)',
  'disaster relief': 'linear-gradient(135deg, #0B1D4D 0%, #B91C1C 55%, #F97316 100%)',
  arts: 'linear-gradient(135deg, #312E81 0%, #7C3AED 55%, #EC4899 100%)',
};

const DEFAULT_FALLBACK_GRADIENT =
  'linear-gradient(135deg, #0B1D4D 0%, #1D4ED8 55%, #38BDF8 100%)';

export interface OrganiserSummary {
  id: string;
  name: string;
  description: string;
  website: string;
  logo: string;
}

export interface RawEventDoc {
  _id: Types.ObjectId;
  coordinator: Types.ObjectId;
  title: string;
  description: string;
  category: string;
  coverImage?: string;
  date: Date;
  startTime: string;
  endTime: string;
  location: string;
  latitude?: number;
  longitude?: number;
  isOnline?: boolean;
  onlineLink?: string;
  volunteersNeeded: number;
  roles?: string[];
  roleDetails?: IEventRole[];
  skills?: string[];
  requirements?: string;
  responsibilities?: string[];
  schedule?: IScheduleItem[];
  deadline?: Date;
  perks?: string;
  whatToBring?: string;
  applicantQuestion?: string;
  status: EventStatus;
  createdAt?: Date;
  updatedAt?: Date;
}

export interface SkillMatchSummary {
  matchedSkills: string[];
  matched: number;
  total: number;
  label: string;
}

/**
 * Escapes special RegExp characters to keep MongoDB regex queries safe from injection/ReDoS.
 */
export function escapeRegex(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

export function startOfToday(): Date {
  const now = new Date();
  now.setHours(0, 0, 0, 0);
  return now;
}

export function getCategoryFallbackGradient(category: string): string {
  return CATEGORY_GRADIENTS[category.trim().toLowerCase()] || DEFAULT_FALLBACK_GRADIENT;
}

/**
 * Safely checks whether a local /assets/... cover image exists inside /public
 * without allowing path traversal outside the public directory.
 */
export function checkLocalCoverExists(coverImage: string): boolean {
  const trimmed = coverImage.trim();
  if (!trimmed) {
    return false;
  }
  if (trimmed.startsWith('data:image/') || /^https?:\/\//i.test(trimmed)) {
    return true;
  }
  if (!trimmed.startsWith('/assets/')) {
    return false;
  }
  const relative = trimmed.replace(/^\/+/, '');
  const resolved = path.resolve(PUBLIC_DIR, relative);
  if (!resolved.startsWith(PUBLIC_DIR + path.sep)) {
    return false;
  }
  try {
    return fs.existsSync(resolved) && fs.statSync(resolved).isFile();
  } catch {
    return false;
  }
}

export function normalizeEventRoleDetails(event: {
  roles?: string[];
  roleDetails?: IEventRole[];
}): IEventRole[] {
  if (Array.isArray(event.roleDetails) && event.roleDetails.length > 0) {
    return event.roleDetails.map((r) => ({
      name: r.name,
      count: typeof r.count === 'number' && r.count >= 1 ? r.count : 1,
      responsibilities: r.responsibilities ?? '',
    }));
  }
  if (Array.isArray(event.roles) && event.roles.length > 0) {
    return event.roles.map((name) => ({
      name,
      count: 1,
      responsibilities: '',
    }));
  }
  return [];
}

export function computeSkillMatch(
  eventSkills: string[],
  volunteerSkills: string[],
): SkillMatchSummary {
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
    label,
  };
}

/**
 * Scores an event (0-100) for a volunteer using skill overlap (up to 70 pts)
 * and category-to-interest match (up to 30 pts).
 */
export function computeRecommendationScore(
  event: {category: string; skills?: string[]},
  volunteerSkills: string[],
  volunteerInterests: string[],
): {
  matchPercent: number;
  matchedSkills: string[];
  skillMatch: SkillMatchSummary;
  interestMatched: boolean;
} {
  const skillMatch = computeSkillMatch(event.skills ?? [], volunteerSkills);
  const interestSet = new Set(
    volunteerInterests.map((item) => item.trim().toLowerCase()).filter(Boolean),
  );
  const interestMatched = interestSet.has(event.category.trim().toLowerCase());

  const skillScore =
    skillMatch.total > 0 ? (skillMatch.matched / skillMatch.total) * 70 : volunteerSkills.length > 0 ? 35 : 0;
  const interestScore = interestMatched ? 30 : 0;
  const matchPercent = Math.round(Math.min(100, Math.max(0, skillScore + interestScore)));

  return {
    matchPercent,
    matchedSkills: skillMatch.matchedSkills,
    skillMatch,
    interestMatched,
  };
}

export async function getAcceptedCountsByEventIds(
  eventIds: Types.ObjectId[],
): Promise<Map<string, number>> {
  const map = new Map<string, number>();
  if (eventIds.length === 0) return map;

  const counts = await Application.aggregate<{_id: Types.ObjectId; count: number}>([
    {
      $match: {
        event: {$in: eventIds},
        status: 'Accepted',
      },
    },
    {
      $group: {
        _id: '$event',
        count: {$sum: 1},
      },
    },
  ]);

  for (const row of counts) {
    map.set(row._id.toString(), row.count);
  }
  return map;
}

export async function getSavedEventIdSet(
  userId: string,
  eventIds: Types.ObjectId[],
): Promise<Set<string>> {
  const set = new Set<string>();
  if (eventIds.length === 0 || !mongoose.Types.ObjectId.isValid(userId)) {
    return set;
  }

  const savedDocs = await SavedEvent.find({
    user: new mongoose.Types.ObjectId(userId),
    event: {$in: eventIds},
  })
    .select('event')
    .lean();

  for (const doc of savedDocs) {
    set.add(doc.event.toString());
  }
  return set;
}

/**
 * Fetches the current volunteer's application status for an entire page of events
 * in a single MongoDB query keyed by event ID string.
 */
export async function getVolunteerApplicationStatusMap(
  userId: string,
  userRole: string | undefined,
  eventIds: Types.ObjectId[],
): Promise<Map<string, ApplicationStatus>> {
  const map = new Map<string, ApplicationStatus>();
  if (
    userRole !== 'volunteer' ||
    eventIds.length === 0 ||
    !mongoose.Types.ObjectId.isValid(userId)
  ) {
    return map;
  }

  const apps = await Application.find({
    volunteer: new mongoose.Types.ObjectId(userId),
    event: {$in: eventIds},
  })
    .select('event status')
    .lean();

  for (const app of apps) {
    map.set(app.event.toString(), app.status);
  }
  return map;
}

export async function getOrganisersByCoordinatorIds(
  coordinatorIds: Types.ObjectId[],
): Promise<Map<string, OrganiserSummary>> {
  const map = new Map<string, OrganiserSummary>();
  if (coordinatorIds.length === 0) return map;

  const uniqueMap = new Map<string, Types.ObjectId>();
  for (const id of coordinatorIds) {
    uniqueMap.set(id.toString(), id);
  }
  const uniqueIds = Array.from(uniqueMap.values());

  const [orgs, users] = await Promise.all([
    Organisation.find({user: {$in: uniqueIds}}).lean(),
    User.find({_id: {$in: uniqueIds}}).select('name').lean(),
  ]);

  const userNameMap = new Map<string, string>();
  for (const u of users) {
    userNameMap.set(u._id.toString(), u.name);
  }

  const orgMap = new Map<string, (typeof orgs)[number]>();
  for (const org of orgs) {
    orgMap.set(org.user.toString(), org);
  }

  for (const id of uniqueIds) {
    const key = id.toString();
    const org = orgMap.get(key);
    const fallbackName = userNameMap.get(key) || 'VolunteerHub Organiser';
    map.set(key, {
      id: key,
      name: org?.name?.trim() || fallbackName,
      description: org?.description ?? '',
      website: org?.website ?? '',
      logo: org?.logo ?? '',
    });
  }

  return map;
}

export function formatEventSummary(
  event: RawEventDoc,
  context: {
    organiser?: OrganiserSummary;
    acceptedCount: number;
    isSaved: boolean;
    applicationStatus?: ApplicationStatus | null;
  },
) {
  const coverImage = event.coverImage ?? '';
  const coverImageExists = checkLocalCoverExists(coverImage);
  const spotsLeft = Math.max(0, event.volunteersNeeded - context.acceptedCount);
  const applicationStatus = context.applicationStatus ?? null;
  const organiser: OrganiserSummary = context.organiser ?? {
    id: event.coordinator.toString(),
    name: 'VolunteerHub Organiser',
    description: '',
    website: '',
    logo: '',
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
    updatedAt: event.updatedAt,
  };
}
