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
  skills?: string[];
}
