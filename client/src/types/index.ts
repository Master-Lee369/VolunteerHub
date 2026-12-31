export type UserRole = 'volunteer' | 'coordinator';

export type ApplicationStatus = 'Reviewing' | 'Shortlisted' | 'Accepted' | 'Rejected';

export interface User {
  id: string;
  name: string;
  email: string;
  role: UserRole;
  avatar?: string;
  organisationName?: string;
  createdAt?: string;
  updatedAt?: string;
}

export interface ExperienceItem {
  organisation: string;
  role: string;
  year: string;
  description?: string;
}

export interface VolunteerProfile {
  id: string;
  user: string;
  name: string;
  email: string;
  bio: string;
  city: string;
  phone: string;
  avatar: string;
  skills: string[];
  interests: string[];
  availability: string[];
  experience: ExperienceItem[];
  profileCompleteness: number;
  isComplete: boolean;
  createdAt?: string;
  updatedAt?: string;
}

export interface ProfileStats {
  applications: number;
  accepted: number;
  hours: number;
}

export interface MetaOptions {
  skills: string[];
  interests: string[];
  availability: string[];
}

export interface AuthResponse {
  token: string;
  user: User;
}

export interface HealthResponse {
  status: 'ok' | 'degraded';
  database: 'connected' | 'connecting' | 'disconnecting' | 'disconnected';
  timestamp: string;
}

export interface EventOrganiser {
  id: string;
  name: string;
  description: string;
  website: string;
  logo: string;
}

export interface SkillMatchInfo {
  matched: number;
  total: number;
  label: string;
}

export interface EventItem {
  id: string;
  title: string;
  description: string;
  category: string;
  coverImage: string;
  coverFallbackGradient?: string;
  coverImageExists?: boolean;
  date: string;
  startTime: string;
  endTime: string;
  location: string;
  volunteersNeeded: number;
  acceptedCount: number;
  spotsLeft: number;
  roles: string[];
  skills: string[];
  deadline?: string | null;
  status: 'draft' | 'published' | 'closed';
  organiserName: string;
  organiser: EventOrganiser;
  isSaved: boolean;
  hasApplied?: boolean;
  applicationStatus?: ApplicationStatus | null;
  matchPercent?: number;
  matchedSkills?: string[];
  skillMatch?: SkillMatchInfo;
  interestMatched?: boolean;
  savedAt?: string | null;
  createdAt?: string;
  updatedAt?: string;
}

export interface EventScheduleItem {
  time: string;
  activity: string;
}

export interface JoinedVolunteer {
  id: string;
  name: string;
  avatar: string;
}

export interface EventDetailItem extends Omit<EventItem, 'matchPercent'> {
  requirements: string;
  responsibilities: string[];
  schedule: EventScheduleItem[];
  matchedSkills: string[];
  matchPercent: number | null;
  skillMatch: SkillMatchInfo;
  joinedCount: number;
  joinedVolunteers: JoinedVolunteer[];
  hasApplied?: boolean;
  applicationStatus?: ApplicationStatus | null;
  applicationId?: string | null;
}

export interface EventDetailResponse {
  event: EventDetailItem;
}

export interface SimilarEventsResponse {
  items: EventItem[];
}

export interface EventsListResponse {
  items: EventItem[];
  total: number;
  page: number;
}

export interface RecommendedEventsResponse {
  items: EventItem[];
  total: number;
}

export interface SavedEventsResponse {
  items: EventItem[];
  total: number;
  page: number;
}

export interface ApplicationStatusHistoryEntry {
  status: ApplicationStatus;
  at: string;
}

export interface ApplicationCoordinatorMessage {
  id: string;
  text: string;
  from: string;
  createdAt: string;
}

export interface ApplicationEventSummary {
  id: string;
  title: string;
  date: string;
  startTime: string;
  endTime: string;
  location: string;
  coverImage: string;
  coverFallbackGradient?: string;
  coverImageExists?: boolean;
  category: string;
  organiserName: string;
  organiser: EventOrganiser | null;
}

export interface ApplicationCounts {
  all: number;
  Reviewing: number;
  Shortlisted: number;
  Accepted: number;
  Rejected: number;
}

export interface MyApplicationItem {
  id: string;
  status: ApplicationStatus;
  message: string;
  statusHistory: ApplicationStatusHistoryEntry[];
  createdAt: string;
  updatedAt: string;
  latestCoordinatorMessage: ApplicationCoordinatorMessage | null;
  event: ApplicationEventSummary | null;
}

export interface MyApplicationsResponse {
  items: MyApplicationItem[];
  counts: ApplicationCounts;
}

export interface ApplyToEventResponse {
  application: {
    id: string;
    event: string;
    volunteer: string;
    message: string;
    status: ApplicationStatus;
    statusHistory: ApplicationStatusHistoryEntry[];
    createdAt: string;
    updatedAt: string;
  };
  message: string;
}

export interface EventCardData {
  id: string;
  title: string;
  organisation: string;
  dateLabel: string;
  location: string;
  subtitle?: string;
  category?: string;
  matchPercent?: number;
  spotsLeft?: number;
  coverImage?: string;
  coverFallbackGradient?: string;
  coverImageExists?: boolean;
  skills?: string[];
  deadline?: string | null;
  isSaved?: boolean;
  hasApplied?: boolean;
  applicationStatus?: ApplicationStatus | null;
}
