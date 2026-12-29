export const SKILL_OPTIONS = [
  'First aid',
  'Photography',
  'Teaching',
  'Crowd management',
  'Cooking',
  'Driving',
  'Social media',
  'Translation',
  'Tech support',
  'Event setup',
  'Counselling',
] as const;

export const INTEREST_OPTIONS = [
  'Environment',
  'Education',
  'Health',
  'Animals',
  'Arts',
  'Sports',
  'Community',
  'Disaster relief',
] as const;

export const AVAILABILITY_OPTIONS = [
  'Weekends',
  'Weekdays',
  'Early mornings',
  'Afternoons',
  'Evenings',
  'Full day shifts',
] as const;

export type SkillOption = (typeof SKILL_OPTIONS)[number];
export type InterestOption = (typeof INTEREST_OPTIONS)[number];
export type AvailabilityOption = (typeof AVAILABILITY_OPTIONS)[number];
