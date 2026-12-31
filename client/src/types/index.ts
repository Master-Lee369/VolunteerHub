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

export interface MapEventItem {
  _id: string;
  title: string;
  category: string;
  date: string;
  location: string;
  latitude: number;
  longitude: number;
  coverImage: string;
  spotsLeft: number;
  applicationStatus: ApplicationStatus | null;
}

export interface EventsMapResponse {
  items: MapEventItem[];
  total: number;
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

export type EventStatus = 'draft' | 'published' | 'closed';

export interface CoordinatorEventRole {
  name: string;
  count: number;
  responsibilities: string;
}

export interface CoordinatorEvent {
  id: string;
  coordinator: string;
  title: string;
  category: string;
  description: string;
  coverImage: string;
  coverFallbackGradient?: string;
  coverImageExists?: boolean;
  date: string;
  startTime: string;
  endTime: string;
  location: string;
  latitude?: number | null;
  longitude?: number | null;
  isOnline: boolean;
  onlineLink: string;
  volunteersNeeded: number;
  roles: CoordinatorEventRole[];
  skills: string[];
  requirements: string;
  responsibilities: string[];
  schedule: EventScheduleItem[];
  deadline: string | null;
  perks: string;
  whatToBring: string;
  applicantQuestion: string;
  status: EventStatus;
  applicantCount: number;
  acceptedCount: number;
  reviewingCount: number;
  shortlistedCount: number;
  rejectedCount: number;
  spotsLeft: number;
  filledPercent: number;
  createdAt: string;
  updatedAt: string;
}

export interface CoordinatorDashboardStats {
  activeEvents: number;
  totalApplicants: number;
  awaitingReview: number;
  volunteersConfirmed: number;
}

export interface CoordinatorDailyApplicationPoint {
  date: string;
  count: number;
}

export interface CoordinatorDashboardResponse {
  stats: CoordinatorDashboardStats;
  applicationsPerDay: CoordinatorDailyApplicationPoint[];
  countsByStatus: ApplicationCounts;
  needsAttention: CoordinatorEvent[];
  upcomingEvents: CoordinatorEvent[];
}

export interface CoordinatorEventsResponse {
  items: CoordinatorEvent[];
  total: number;
}

export interface CoordinatorEventMutationResponse {
  event: CoordinatorEvent;
  message: string;
}

export interface CoordinatorOrganisation {
  id: string;
  user: string;
  name: string;
  description: string;
  website: string;
  logo: string;
  createdAt?: string;
  updatedAt?: string;
}

export interface CoordinatorOrganisationResponse {
  organisation: CoordinatorOrganisation;
  message?: string;
}

export interface CoordinatorApplicantEventSummary {
  id: string;
  title: string;
  date: string;
  location: string;
  status: EventStatus;
  volunteersNeeded: number;
  acceptedCount: number;
  spotsLeft: number;
  skills: string[];
}

export interface CoordinatorApplicantItem {
  id: string;
  eventId: string;
  volunteerId: string;
  name: string;
  email: string;
  avatar: string;
  city: string;
  skills: string[];
  matchPercent: number;
  matchedSkills: string[];
  experienceCount: number;
  appliedAt: string;
  createdAt: string;
  status: ApplicationStatus;
  notes: string;
  message: string;
}

export interface CoordinatorApplicantsResponse {
  event: CoordinatorApplicantEventSummary;
  counts: ApplicationCounts;
  items: CoordinatorApplicantItem[];
}

export interface CoordinatorApplicantDetail {
  id: string;
  status: ApplicationStatus;
  message: string;
  notes: string;
  statusHistory: ApplicationStatusHistoryEntry[];
  createdAt: string;
  updatedAt: string;
  matchPercent: number;
  matchedSkills: string[];
  event: {
    id: string;
    title: string;
    category: string;
    date: string;
    startTime: string;
    endTime: string;
    location: string;
    skills: string[];
    volunteersNeeded: number;
    status: EventStatus;
  };
  volunteer: {
    id: string;
    name: string;
    email: string;
    avatar: string;
    city: string;
    phone: string;
    bio: string;
    skills: string[];
    interests: string[];
    availability: string[];
    experience: ExperienceItem[];
    experienceCount: number;
  };
}

export interface CoordinatorApplicantDetailResponse {
  application: CoordinatorApplicantDetail;
}

export interface CoordinatorApplicationStatusUpdateResponse {
  application: {
    id: string;
    event: string;
    volunteer: string;
    status: ApplicationStatus;
    statusHistory: ApplicationStatusHistoryEntry[];
    notes: string;
    updatedAt: string;
  };
  message: string;
}

export interface CoordinatorApplicationNotesUpdateResponse {
  application: {
    id: string;
    notes: string;
    updatedAt: string;
  };
  message: string;
}

export interface CoordinatorBulkStatusResponse {
  updatedCount: number;
  status: ApplicationStatus;
  items: Array<{
    id: string;
    status: ApplicationStatus;
    changed: boolean;
  }>;
  message: string;
}

export type NotificationFilter = 'all' | 'unread' | 'applications' | 'events';

export interface NotificationItem {
  id: string;
  type: string;
  text: string;
  read: boolean;
  link: string;
  createdAt: string;
}

export interface NotificationsResponse {
  items: NotificationItem[];
  unreadCount: number;
  total: number;
}

export interface NotificationUnreadCountResponse {
  unreadCount: number;
}

export interface MessageItem {
  id: string;
  applicationId: string;
  from: string;
  fromName: string;
  fromRole: UserRole;
  fromAvatar?: string;
  to: string;
  text: string;
  read: boolean;
  isMine: boolean;
  createdAt: string;
}

export interface MessageThreadResponse {
  applicationId: string;
  eventId: string;
  eventTitle: string;
  status: ApplicationStatus;
  items: MessageItem[];
}

export interface SendMessageResponse {
  item: MessageItem;
  message: string;
}

export interface CoordinatorMessageThreadSummary {
  applicationId: string;
  eventId: string;
  eventTitle: string;
  volunteerId: string;
  volunteerName: string;
  volunteerAvatar: string;
  lastMessage: string;
  lastMessageAt: string;
  lastMessageFromMe: boolean;
  unreadCount: number;
  status: ApplicationStatus;
}

export interface VolunteerMessageThreadSummary {
  applicationId: string;
  eventId: string;
  eventTitle: string;
  coordinatorId: string;
  coordinatorName: string;
  organiserName: string;
  organiserLogo: string;
  lastMessage: string;
  lastMessageAt: string;
  lastMessageFromMe: boolean;
  unreadCount: number;
  status: ApplicationStatus;
}

export interface CoordinatorMessagesInboxResponse {
  items: CoordinatorMessageThreadSummary[];
  total: number;
  unreadTotal: number;
}

export interface VolunteerMessagesInboxResponse {
  items: VolunteerMessageThreadSummary[];
  total: number;
  unreadTotal: number;
}

export type ProfileVisibility = 'everyone' | 'coordinators' | 'applicants_only';

export interface NotificationSettings {
  emailApplicationUpdates: boolean;
  inAppApplicationUpdates: boolean;
  inAppMessages: boolean;
  eventReminders: boolean;
}

export interface NotificationSettingsResponse extends NotificationSettings {
  profileVisibility?: ProfileVisibility;
  message?: string;
}

