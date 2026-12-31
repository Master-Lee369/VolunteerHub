import bcrypt from 'bcryptjs';
import mongoose from 'mongoose';
import path from 'path';
import {fileURLToPath} from 'url';
import {env} from './config/env.ts';
import {connectDB} from './config/db.ts';
import {
  Application,
  Message,
  Notification,
  User,
  VolunteerProfile,
  Organisation,
  Event,
  type ApplicationStatus,
} from './models/index.ts';
import {getOffsetCityCoords} from './constants/indianCities.ts';

const BCRYPT_ROUNDS = 12;

// Dev-only demo credentials (can be overridden with SEED_DEMO_PASSWORD)
const SEED_PASSWORD = process.env.SEED_DEMO_PASSWORD?.trim() || 'VolunteerHub2026!';
const VOLUNTEER_EMAIL = 'priya@volunteerhub.example';
const COORDINATOR_EMAIL = 'arjun@volunteerhub.example';
const SECOND_COORDINATOR_EMAIL = 'meera@volunteerhub.example';

function daysFromNow(days: number): Date {
  const d = new Date();
  d.setHours(0, 0, 0, 0);
  d.setDate(d.getDate() + days);
  return d;
}

function nextSaturdayOffset(): number {
  const day = new Date().getDay(); // 0 = Sun ... 6 = Sat
  return day === 6 ? 7 : (6 - day + 7) % 7 || 7;
}

export interface SeedSummary {
  eventsCreated: number;
  eventsUpdated: number;
  totalEvents: number;
  applicationsCreated: number;
  applicationsExisting: number;
}

/**
 * Idempotently seeds demo accounts, profiles/organisations, and sample events.
 * Uses $setOnInsert for users/profiles/organisations so existing user data is
 * never overwritten or deleted, and upserts events by stable slug (falling back
 * to matching title for records seeded before slugs were added).
 */
export async function seedDatabase(): Promise<SeedSummary> {
  let cachedHash: string | null = null;
  const getPasswordHash = async (): Promise<string> => {
    if (!cachedHash) {
      cachedHash = await bcrypt.hash(SEED_PASSWORD, BCRYPT_ROUNDS);
    }
    return cachedHash;
  };

  const upsertDemoUser = async (
    email: string,
    name: string,
    role: 'volunteer' | 'coordinator',
  ) => {
    const existing = await User.findOne({email});
    if (existing) {
      return existing;
    }
    const created = await User.findOneAndUpdate(
      {email},
      {
        $setOnInsert: {
          name,
          email,
          passwordHash: await getPasswordHash(),
          role,
        },
      },
      {upsert: true, new: true, setDefaultsOnInsert: true},
    );
    if (!created) {
      throw new Error(`Failed to upsert seeded user for ${email}.`);
    }
    return created;
  };

  // 1. Upsert Volunteer account (never overwrites existing user fields)
  const volunteer = await upsertDemoUser(VOLUNTEER_EMAIL, 'Priya Nair', 'volunteer');

  await VolunteerProfile.findOneAndUpdate(
    {user: volunteer._id},
    {
      $setOnInsert: {
        user: volunteer._id,
        bio: "Weekend community volunteer passionate about coastal clean-ups, youth mentoring, and neighbourhood food drives. St. John's First Aid certified and experienced leading 10-person volunteer pods.",
        city: 'Mumbai, Maharashtra',
        phone: '+91 98200 11223',
        avatar: '',
        skills: ['First aid', 'Crowd management', 'Photography', 'Teaching', 'Translation'],
        interests: ['Environment', 'Education', 'Health', 'Community'],
        availability: ['Weekends', 'Early mornings'],
        experience: [
          {
            role: 'Shoreline Pod Lead',
            organisation: 'Green Earth Foundation',
            year: '2025 – Present',
            description:
              'Coordinated 10-person clean-up pods across Versova and Dadar beaches, managing safety briefings and waste sorting logs.',
          },
          {
            role: 'Weekend STEM Mentor',
            organisation: 'Teach For India',
            year: '2024 – 2025',
            description:
              'Taught foundational coding and science workshops for 25 middle-school students in Bandra East.',
          },
        ],
      },
    },
    {upsert: true, new: true},
  );

  // 2. Upsert Primary Coordinator & Organisation (never overwrites existing user fields)
  const coordinator = await upsertDemoUser(COORDINATOR_EMAIL, 'Arjun Mehta', 'coordinator');

  await Organisation.findOneAndUpdate(
    {user: coordinator._id},
    {
      $setOnInsert: {
        user: coordinator._id,
        name: 'Bengaluru Runners & Civic Crew',
        description:
          'We organise high-energy community drives, marathons, STEM fairs, and health camps across Indian cities.',
        website: 'https://volunteerhub.example/civic-crew',
        logo: '',
      },
    },
    {upsert: true, new: true},
  );

  // 3. Upsert Second Coordinator & Organisation (never overwrites existing user fields)
  const secondCoordinator = await upsertDemoUser(
    SECOND_COORDINATOR_EMAIL,
    'Meera Iyer',
    'coordinator',
  );

  await Organisation.findOneAndUpdate(
    {user: secondCoordinator._id},
    {
      $setOnInsert: {
        user: secondCoordinator._id,
        name: 'Green Earth Collective',
        description:
          'Grassroots environmental restoration, animal welfare, disaster preparedness, and urban arts collective operating nationwide.',
        website: 'https://volunteerhub.example/green-earth',
        logo: '',
      },
    },
    {upsert: true, new: true},
  );

  const sat = nextSaturdayOffset();

  // 4. Seed 14 published events across all 8 categories within the next 60 days
  const sampleEvents = [
    {
      coordinator: secondCoordinator._id,
      slug: 'versova-beach-cleanup',
      title: 'Versova Beach Clean-Up',
      description:
        'Join our flagship coastal restoration morning to clear single-use plastics and marine debris along Versova shoreline. Gloves, reusable sacks, and safety vests are provided at check-in.',
      category: 'Environment',
      coverImage: '/assets/events/beach-cleanup.jpg',
      date: daysFromNow(sat),
      startTime: '06:30 AM',
      endTime: '10:30 AM',
      location: 'Versova Beach, Mumbai',
      volunteersNeeded: 35,
      roles: ['Collection Pod Lead', 'Waste Sorter', 'Safety Marshal', 'Photographer'],
      skills: ['Crowd management', 'Photography', 'Event setup'],
      requirements: 'Bring a reusable water bottle, hat, and closed shoes suitable for wet sand.',
      responsibilities: [
        'Collect and segregate plastics, glass, and fishing gear across assigned beach zones',
        'Log total waste weights per category with zone coordinators',
        'Capture impact photos and assist first-time volunteers during safety briefing',
      ],
      schedule: [
        {time: '06:30 AM', activity: 'Volunteer check-in and gear distribution'},
        {time: '07:00 AM', activity: 'Safety huddle and coastal sweep'},
        {time: '09:30 AM', activity: 'Waste weigh-in, sorting tally, and refreshments'},
      ],
      deadline: daysFromNow(Math.max(1, sat - 1)),
      status: 'published' as const,
    },
    {
      coordinator: coordinator._id,
      slug: 'city-marathon-2026',
      title: 'City Marathon 2026',
      description:
        'Help over 5,000 runners cross the finish line safely. We need energetic volunteers across hydration zones, route marshaling, medical support desks, and finisher medal distribution.',
      category: 'Sports',
      coverImage: '/assets/events/marathon.jpg',
      date: daysFromNow(sat + 1),
      startTime: '05:30 AM',
      endTime: '11:00 AM',
      location: 'Cubbon Park, Bengaluru',
      volunteersNeeded: 45,
      roles: ['Hydration Crew', 'Route Marshal', 'First Aid Desk', 'Registration'],
      skills: ['First aid', 'Crowd management', 'Event setup'],
      requirements: 'Comfortable standing outdoors for 4–5 hours. Closed sports shoes mandatory.',
      responsibilities: [
        'Hand out water and electrolyte cups quickly along assigned hydration stations',
        'Guide runners and keep road crossings safe and clear',
        'Alert on-site medical leads immediately if any runner needs assistance',
      ],
      schedule: [
        {time: '05:30 AM', activity: 'Volunteer check-in and route briefing'},
        {time: '06:15 AM', activity: 'Hydration station setup and barricading'},
        {time: '07:00 AM', activity: 'Race flag-off and active shift support'},
        {time: '10:30 AM', activity: 'Debrief, e-certificates, and breakfast'},
      ],
      deadline: daysFromNow(Math.max(1, sat)),
      status: 'published' as const,
    },
    {
      coordinator: coordinator._id,
      slug: 'rural-stem-fair',
      title: 'Rural Innovation & STEM Fair',
      description:
        'Mentor enthusiastic middle-school students presenting solar models, water-filter prototypes, and community art projects at our annual regional innovation fair.',
      category: 'Education',
      coverImage: '/assets/events/stem-fair.jpg',
      date: daysFromNow(10),
      startTime: '09:00 AM',
      endTime: '03:00 PM',
      location: 'Balgandharva Community Ground, Pune',
      volunteersNeeded: 25,
      roles: ['Student Mentor', 'Translation Guide', 'Booth Coordinator', 'Tech Support'],
      skills: ['Teaching', 'Translation', 'Tech support', 'Event setup'],
      requirements: 'Fluency in English plus Hindi or Marathi is strongly helpful for guiding families.',
      responsibilities: [
        'Welcome visitors and translate project explanations between students and judges',
        'Troubleshoot laptop, projector, and simple circuit demos at student stalls',
        'Help distribute participation certificates and collect parent feedback',
      ],
      schedule: [
        {time: '09:00 AM', activity: 'Volunteer huddle and stall assignments'},
        {time: '10:00 AM', activity: 'Fair opens to schools, families, and judges'},
        {time: '01:00 PM', activity: 'Lunch break and rotating booth coverage'},
        {time: '02:15 PM', activity: 'Awards ceremony and group photograph'},
      ],
      deadline: daysFromNow(8),
      status: 'published' as const,
    },
    {
      coordinator: coordinator._id,
      slug: 'chennai-food-bank',
      title: 'Chennai Food Bank Packing Drive',
      description:
        'Pack nutritious weekly grain, lentil, and fresh produce kits distributed to 400+ families across South Chennai neighbourhoods.',
      category: 'Community',
      coverImage: '/assets/events/food-bank.jpg',
      date: daysFromNow(13),
      startTime: '07:00 AM',
      endTime: '11:30 AM',
      location: 'Gate B Warehouse, Adyar, Chennai',
      volunteersNeeded: 24,
      roles: ['Packing Line', 'Kitchen Prep', 'Dispatch Driver', 'Inventory Lead'],
      skills: ['Cooking', 'Driving', 'Event setup'],
      requirements: 'Wear comfortable cotton clothing suitable for warehouse packing. Hairnets provided.',
      responsibilities: [
        'Weigh, inspect, and seal dry ration and produce boxes accurately',
        'Prepare hot morning porridge trays for distribution staff',
        'Assist licensed drivers with loading labelled crates into dispatch vans',
      ],
      schedule: [
        {time: '07:00 AM', activity: 'Hygiene briefing and station pairing'},
        {time: '07:30 AM', activity: 'Assembly line packing and quality checks'},
        {time: '10:45 AM', activity: 'Dispatch loading and warehouse clean-down'},
      ],
      deadline: daysFromNow(11),
      status: 'published' as const,
    },
    {
      coordinator: secondCoordinator._id,
      slug: 'health-camp-delhi',
      title: 'Neighbourhood Blood & Health Camp',
      description:
        'Support local doctors and nurses during a free community health screening covering blood pressure, diabetes checks, vision tests, and voluntary blood donation.',
      category: 'Health',
      coverImage: '/assets/events/health-camp-delhi.jpg',
      date: daysFromNow(16),
      startTime: '08:00 AM',
      endTime: '02:00 PM',
      location: 'Lajpat Nagar Civic Hall, New Delhi',
      volunteersNeeded: 28,
      roles: ['Triage Assistant', 'Donor Hospitality', 'Patient Translator', 'Counselling Support'],
      skills: ['First aid', 'Translation', 'Counselling', 'Crowd management'],
      requirements: 'Calm, empathetic demeanor required. Basic first aid familiarity is preferred.',
      responsibilities: [
        'Guide residents smoothly from registration to screening booths',
        'Translate doctor guidance into Hindi or Punjabi for senior citizens',
        'Offer post-donation snacks, water, and reassurance in the recovery zone',
      ],
      schedule: [
        {time: '08:00 AM', activity: 'Booth setup and clinical briefing'},
        {time: '09:00 AM', activity: 'Community screening and blood donation drive'},
        {time: '01:30 PM', activity: 'Supply count and closing debrief'},
      ],
      deadline: daysFromNow(14),
      status: 'published' as const,
    },
    {
      coordinator: secondCoordinator._id,
      slug: 'stray-adoption-jaipur',
      title: 'Stray Vaccination & Adoption Sunday',
      description:
        'Partner with city veterinarians to vaccinate street dogs, help families meet rescued puppies, and document animal profiles for adoption outreach.',
      category: 'Animals',
      coverImage: '/assets/events/stray-adoption-jaipur.jpg',
      date: daysFromNow(19),
      startTime: '07:30 AM',
      endTime: '12:30 PM',
      location: 'Central Park North Lawn, Jaipur',
      volunteersNeeded: 20,
      roles: ['Animal Handler', 'Adoption Photographer', 'Social Media Storyteller', 'First Aid'],
      skills: ['Photography', 'Social media', 'First aid', 'Driving'],
      requirements: 'Comfort around calm dogs and cats is required. Full-sleeve shirts recommended.',
      responsibilities: [
        'Keep dogs calm and hydrated while awaiting veterinary check-ups',
        'Take bright portrait photos and short reels for adoption listings',
        'Help transport rescued animals safely to and from shelter kennels',
      ],
      schedule: [
        {time: '07:30 AM', activity: 'Kennel arrival and vet safety walkthrough'},
        {time: '08:30 AM', activity: 'Vaccination checks and adoption meet-and-greet'},
        {time: '12:00 PM', activity: 'Record logging and shelter return'},
      ],
      deadline: daysFromNow(17),
      status: 'published' as const,
    },
    {
      coordinator: secondCoordinator._id,
      slug: 'hebbal-tree-plantation',
      title: 'Hebbal Lake Tree Plantation Morning',
      description:
        'Restore native canopy along the lake walking trail by planting 180 indigenous saplings. Spades, cocopeat, and compost bags are ready at the north gate.',
      category: 'Environment',
      coverImage: '/assets/events/hebbal-tree-plantation.jpg',
      date: daysFromNow(23),
      startTime: '06:45 AM',
      endTime: '10:30 AM',
      location: 'Hebbal Lake North Trail, Bengaluru',
      volunteersNeeded: 40,
      roles: ['Planting Crew', 'Watering Team', 'Check-in Host', 'Documentation'],
      skills: ['Event setup', 'Photography', 'Social media'],
      requirements: 'Wear closed shoes, sun protection, and clothes you do not mind getting dusty.',
      responsibilities: [
        'Dig and prepare pits along marked ecological spacing lines',
        'Plant, mulch, and deeply water each native sapling',
        'Tag trees and publish morning progress updates for community sponsors',
      ],
      schedule: [
        {time: '06:45 AM', activity: 'Tool pickup and planting demonstration'},
        {time: '07:15 AM', activity: 'Sapling plantation and mulching'},
        {time: '09:45 AM', activity: 'Sapling count, breakfast, and sign-off'},
      ],
      deadline: daysFromNow(20),
      status: 'published' as const,
    },
    {
      coordinator: secondCoordinator._id,
      slug: 'flood-readiness-kochi',
      title: 'Monsoon Flood Readiness Workshop',
      description:
        'Build practical emergency response kits and lead neighbourhood preparedness drills covering safe evacuation, basic triage, and radio coordination.',
      category: 'Disaster relief',
      coverImage: '/assets/events/flood-readiness-kochi.jpg',
      date: daysFromNow(27),
      startTime: '09:30 AM',
      endTime: '04:00 PM',
      location: 'Ernakulam Town Hall, Kochi',
      volunteersNeeded: 30,
      roles: ['Kit Assembly Lead', 'First Aid Trainer', 'Logistics Driver', 'Translator'],
      skills: ['First aid', 'Driving', 'Crowd management', 'Translation'],
      requirements: 'Ability to lift 8–10 kg supply cartons. First aid certification is a bonus.',
      responsibilities: [
        'Pack waterproof emergency kits with torches, water filters, and medicines',
        'Assist trainers during live mock evacuation and CPR demonstrations',
        'Coordinate Malayalam-to-English signage and route maps for ward leaders',
      ],
      schedule: [
        {time: '09:30 AM', activity: 'Disaster risk orientation and team roles'},
        {time: '11:00 AM', activity: 'Emergency kit assembly line'},
        {time: '01:30 PM', activity: 'Mock triage and evacuation drill'},
        {time: '03:30 PM', activity: 'Ward dispatch checklist and wrap-up'},
      ],
      deadline: daysFromNow(24),
      status: 'published' as const,
    },
    {
      coordinator: secondCoordinator._id,
      slug: 'heritage-mural-kolkata',
      title: 'Heritage Wall Mural Festival',
      description:
        'Collaborate with local illustrators and neighbourhood youth to paint vibrant civic murals celebrating regional crafts, rivers, and folk stories.',
      category: 'Arts',
      coverImage: '/assets/events/heritage-mural-kolkata.jpg',
      date: daysFromNow(31),
      startTime: '08:00 AM',
      endTime: '02:00 PM',
      location: 'Kumartuli Cultural Lane, Kolkata',
      volunteersNeeded: 22,
      roles: ['Wall Prep Crew', 'Painting Guide', 'Event Photographer', 'Social Media'],
      skills: ['Event setup', 'Photography', 'Social media', 'Teaching'],
      requirements: 'No prior painting experience needed. Brushes, aprons, and water-based paints provided.',
      responsibilities: [
        'Prime wall sections and chalk grid outlines alongside lead artists',
        'Guide children and first-time participants through safe paint mixing',
        'Document time-lapse stories and artist interviews for exhibition boards',
      ],
      schedule: [
        {time: '08:00 AM', activity: 'Drop-cloth setup and primer coating'},
        {time: '09:30 AM', activity: 'Community mural painting blocks'},
        {time: '01:30 PM', activity: 'Artist walk-through and cleanup'},
      ],
      deadline: daysFromNow(28),
      status: 'published' as const,
    },
    {
      coordinator: secondCoordinator._id,
      slug: 'senior-digital-literacy',
      title: 'Digital Literacy Bootcamp for Seniors',
      description:
        'Spend a rewarding afternoon teaching older adults how to use UPI safely, spot phishing scams, book medical appointments, and video call family.',
      category: 'Education',
      coverImage: '/assets/events/senior-digital-literacy.jpg',
      date: daysFromNow(35),
      startTime: '02:00 PM',
      endTime: '05:30 PM',
      location: 'Banjara Hills Library, Hyderabad',
      volunteersNeeded: 18,
      roles: ['1-on-1 Tech Buddy', 'Workshop Facilitator', 'Local Language Guide'],
      skills: ['Teaching', 'Tech support', 'Translation', 'Counselling'],
      requirements: 'Patience and comfort explaining smartphone settings step by step.',
      responsibilities: [
        'Pair with 2–3 seniors to practice essential apps on their own phones',
        'Help enable two-factor authentication and privacy locks',
        'Share printed Telugu/Hindi/English quick-reference cards',
      ],
      schedule: [
        {time: '02:00 PM', activity: 'Welcome tea and participant pairing'},
        {time: '02:30 PM', activity: 'Hands-on smartphone safety stations'},
        {time: '04:45 PM', activity: 'Open Q&A and feedback cards'},
      ],
      deadline: daysFromNow(32),
      status: 'published' as const,
    },
    {
      coordinator: secondCoordinator._id,
      slug: 'wellness-circle-mumbai',
      title: 'Community Mental Wellness Circle',
      description:
        'Facilitate warm peer-support check-ins, mindfulness art tables, and resource booths connecting college students and working adults with free helplines.',
      category: 'Health',
      coverImage: '/assets/events/wellness-circle-mumbai.jpg',
      date: daysFromNow(39),
      startTime: '10:00 AM',
      endTime: '01:30 PM',
      location: 'Carter Road Amphitheatre, Mumbai',
      volunteersNeeded: 16,
      roles: ['Peer Listener', 'Resource Desk Host', 'Setup Crew', 'Media Lead'],
      skills: ['Counselling', 'Event setup', 'Social media', 'Translation'],
      requirements: 'Must complete a 20-minute orientation call with our licensed psychologist lead.',
      responsibilities: [
        'Welcome guests warmly and share verified helpline resource booklets',
        'Co-facilitate small group gratitude journaling and breathing circles',
        'Maintain a calm, respectful, and strictly confidential environment',
      ],
      schedule: [
        {time: '10:00 AM', activity: 'Circle setup and volunteer grounding huddle'},
        {time: '10:30 AM', activity: 'Guided breathwork and peer listening tables'},
        {time: '01:00 PM', activity: 'Closing reflections and debrief'},
      ],
      deadline: daysFromNow(36),
      status: 'published' as const,
    },
    {
      coordinator: secondCoordinator._id,
      slug: 'youth-football-cup',
      title: 'Youth Street Football Cup',
      description:
        'Organise a joyful one-day 5-a-side community football tournament for under-16 neighbourhood teams across East Ahmedabad.',
      category: 'Sports',
      coverImage: '/assets/events/youth-football-cup.jpg',
      date: daysFromNow(44),
      startTime: '07:00 AM',
      endTime: '02:00 PM',
      location: 'Sabarmati Riverfront Turf, Ahmedabad',
      volunteersNeeded: 26,
      roles: ['Scorekeeper', 'Sideline First Aid', 'Crowd Marshal', 'Photographer'],
      skills: ['Crowd management', 'First aid', 'Event setup', 'Photography'],
      requirements: 'High energy, sports-friendly attitude, and ability to work in sunny outdoor shifts.',
      responsibilities: [
        'Check team rosters, manage match timers, and track group-stage scores',
        'Keep sidelines safe and hydrated for players and cheering parents',
        'Provide instant ice-pack/first-aid support for minor scrapes',
      ],
      schedule: [
        {time: '07:00 AM', activity: 'Goalpost checks and team registration'},
        {time: '08:00 AM', activity: 'Group stage fixtures'},
        {time: '12:30 PM', activity: 'Semi-finals, final match, and trophy ceremony'},
      ],
      deadline: daysFromNow(41),
      status: 'published' as const,
    },
    {
      coordinator: secondCoordinator._id,
      slug: 'wildlife-shelter-pune',
      title: 'Urban Bird & Wildlife Shelter Maintenance',
      description:
        'Help repair enclosures, prepare fresh fruit and seed trays, and catalogue recovering birds and injured squirrels with certified wildlife rehabilitators.',
      category: 'Animals',
      coverImage: '/assets/events/wildlife-shelter-pune.jpg',
      date: daysFromNow(49),
      startTime: '07:00 AM',
      endTime: '11:30 AM',
      location: 'Katraj Rescue Centre, Pune',
      volunteersNeeded: 15,
      roles: ['Feed Prep Crew', 'Enclosure Helper', 'Record Logger', 'Driver'],
      skills: ['Cooking', 'Event setup', 'Driving', 'Tech support'],
      requirements: 'Quiet voices inside rehab wards. Closed rubber-sole shoes required.',
      responsibilities: [
        'Chop fresh produce and prepare species-specific feeding bowls',
        'Clean, scrub, and restock outdoor aviary perches safely',
        'Digitise patient intake sheets into the centre tracking tablet',
      ],
      schedule: [
        {time: '07:00 AM', activity: 'Sanitation check and keeper briefing'},
        {time: '07:45 AM', activity: 'Feed prep and enclosure upkeep'},
        {time: '10:45 AM', activity: 'Intake record updates and Q&A'},
      ],
      deadline: daysFromNow(46),
      status: 'published' as const,
    },
    {
      coordinator: secondCoordinator._id,
      slug: 'night-shelter-kitchen',
      title: 'Winter Night Shelter Meal Kitchen',
      description:
        'Cook and serve warm dal, rice, and seasonal vegetable meals to 250+ unhoused residents and night-shift workers near the central transit hub.',
      category: 'Community',
      coverImage: '/assets/events/night-shelter-kitchen.jpg',
      date: daysFromNow(55),
      startTime: '04:30 PM',
      endTime: '08:30 PM',
      location: 'Sealdah Community Kitchen, Kolkata',
      volunteersNeeded: 22,
      roles: ['Line Cook Assistant', 'Meal Distributor', 'Supply Driver', 'Warmth Coordinator'],
      skills: ['Cooking', 'Driving', 'Crowd management', 'Counselling'],
      requirements: 'Wear closed shoes and bring a light scarf or apron. Gloves and masks provided.',
      responsibilities: [
        'Assist head cooks with vegetable chopping, tempering, and portion packing',
        'Serve hot meals with dignity and manage orderly queues at the shelter gate',
        'Check in with regulars needing blankets or referral cards to clinics',
      ],
      schedule: [
        {time: '04:30 PM', activity: 'Kitchen prep and safety briefing'},
        {time: '06:00 PM', activity: 'Meal packing and shelter distribution'},
        {time: '08:00 PM', activity: 'Clean-up and inventory tally for next week'},
      ],
      deadline: daysFromNow(52),
      status: 'published' as const,
    },
  ];

  const eventIdBySlug = new Map<string, mongoose.Types.ObjectId>();
  let eventsCreated = 0;
  let eventsUpdated = 0;
  for (const rawEventData of sampleEvents) {
    const coords = getOffsetCityCoords(rawEventData.location, rawEventData.slug);
    const eventData = coords
      ? {...rawEventData, latitude: coords.latitude, longitude: coords.longitude}
      : rawEventData;
    const existing = await Event.findOne({
      $or: [{slug: eventData.slug}, {title: eventData.title}],
    }).select('_id');

    if (existing) {
      await Event.updateOne({_id: existing._id}, {$set: eventData});
      eventIdBySlug.set(eventData.slug, existing._id as mongoose.Types.ObjectId);
      eventsUpdated++;
    } else {
      const upserted = await Event.findOneAndUpdate(
        {slug: eventData.slug},
        {$set: eventData},
        {upsert: true, new: true, setDefaultsOnInsert: true},
      );
      if (upserted) {
        eventIdBySlug.set(eventData.slug, upserted._id as mongoose.Types.ObjectId);
      }
      eventsCreated++;
    }
  }

  // 5. Upsert 7 additional demo volunteers (Priya is already seeded above = 8 distinct volunteers)
  const extraVolunteers = [
    {
      email: 'rohan@volunteerhub.example',
      name: 'Rohan Kulkarni',
      bio: 'Logistics planner and weekend runner who has managed water stations at three city 10Ks.',
      city: 'Bengaluru, Karnataka',
      phone: '+91 98450 22334',
      skills: ['Crowd management', 'Event setup', 'Driving'],
      interests: ['Sports', 'Community'],
      availability: ['Weekends', 'Early mornings'],
      experience: [
        {
          role: 'Route Marshal',
          organisation: 'Bengaluru 10K Trust',
          year: '2025',
          description: 'Directed 1,200+ runners safely through MG Road junction shifts.',
        },
      ],
    },
    {
      email: 'sana@volunteerhub.example',
      name: 'Sana Merchant',
      bio: 'Documentary photographer and first-aid responder supporting civic festivals and marathons.',
      city: 'Bengaluru, Karnataka',
      phone: '+91 98860 33445',
      skills: ['Photography', 'First aid', 'Social media'],
      interests: ['Sports', 'Arts', 'Health'],
      availability: ['Weekends'],
      experience: [
        {
          role: 'Event Photographer',
          organisation: 'RunForCause India',
          year: '2025',
          description: 'Captured finisher galleries and hydration crew stories.',
        },
        {
          role: 'First Aid Buddy',
          organisation: 'Red Cross Youth',
          year: '2024',
          description: 'Provided sideline hydration and ice-pack response.',
        },
      ],
    },
    {
      email: 'ananya@volunteerhub.example',
      name: 'Ananya Deshmukh',
      bio: 'High-school science teacher passionate about rural STEM mentorship and bilingual translation.',
      city: 'Pune, Maharashtra',
      phone: '+91 98230 44556',
      skills: ['Teaching', 'Translation', 'Tech support'],
      interests: ['Education', 'Community'],
      availability: ['Weekends', 'Afternoons'],
      experience: [
        {
          role: 'Science Fair Judge',
          organisation: 'Pune STEM Circle',
          year: '2025',
          description: 'Mentored 18 student teams building solar and water models.',
        },
      ],
    },
    {
      email: 'vikram@volunteerhub.example',
      name: 'Vikram Thapar',
      bio: 'Supply-chain engineer volunteering on community kitchens, food packing drives, and setup crews.',
      city: 'Chennai, Tamil Nadu',
      phone: '+91 98400 55667',
      skills: ['Event setup', 'Driving', 'Cooking'],
      interests: ['Community', 'Disaster relief'],
      availability: ['Weekends', 'Mornings'],
      experience: [
        {
          role: 'Packing Line Coordinator',
          organisation: 'Adyar Grain Bank',
          year: '2025',
          description: 'Led morning packing shifts preparing 350 weekly family kits.',
        },
      ],
    },
    {
      email: 'neha@volunteerhub.example',
      name: 'Neha Joshi',
      bio: 'Software engineer who loves helping students debug hardware demos and guiding visitors.',
      city: 'Pune, Maharashtra',
      phone: '+91 98220 66778',
      skills: ['Tech support', 'Event setup', 'Photography'],
      interests: ['Education', 'Environment'],
      availability: ['Weekends'],
      experience: [],
    },
    {
      email: 'kabir@volunteerhub.example',
      name: 'Kabir Patel',
      bio: 'Culinary volunteer and licensed van driver dedicated to neighbourhood food security.',
      city: 'Chennai, Tamil Nadu',
      phone: '+91 98410 77889',
      skills: ['Cooking', 'Driving', 'Crowd management'],
      interests: ['Community', 'Health'],
      availability: ['Weekends', 'Early mornings'],
      experience: [
        {
          role: 'Dispatch Volunteer',
          organisation: 'Feed South Chennai',
          year: '2024',
          description: 'Delivered ration crates to 6 community shelters every Sunday.',
        },
      ],
    },
    {
      email: 'divya@volunteerhub.example',
      name: 'Divya Krishnan',
      bio: 'Communications graduate experienced in event hospitality, counselling, and volunteer check-in.',
      city: 'Bengaluru, Karnataka',
      phone: '+91 99000 88990',
      skills: ['Counselling', 'Social media', 'Translation'],
      interests: ['Health', 'Education', 'Community'],
      availability: ['Weekends'],
      experience: [
        {
          role: 'Volunteer Desk Host',
          organisation: 'Civic Health Collective',
          year: '2025',
          description: 'Welcomed 80+ volunteers and coordinated shift check-in.',
        },
      ],
    },
  ];

  const volunteerIdByEmail = new Map<string, mongoose.Types.ObjectId>();
  volunteerIdByEmail.set(VOLUNTEER_EMAIL, volunteer._id as mongoose.Types.ObjectId);

  for (const vol of extraVolunteers) {
    const userDoc = await upsertDemoUser(vol.email, vol.name, 'volunteer');
    volunteerIdByEmail.set(vol.email, userDoc._id as mongoose.Types.ObjectId);
    await VolunteerProfile.findOneAndUpdate(
      {user: userDoc._id},
      {
        $setOnInsert: {
          user: userDoc._id,
          bio: vol.bio,
          city: vol.city,
          phone: vol.phone,
          avatar: '',
          skills: vol.skills,
          interests: vol.interests,
          availability: vol.availability,
          experience: vol.experience,
        },
      },
      {upsert: true, new: true},
    );
  }

  // 6. Idempotently seed 8 sample applications from 8 distinct volunteers across Arjun's 3 events
  const sampleApplications: {
    eventSlug: string;
    volunteerEmail: string;
    status: ApplicationStatus;
    message: string;
    notes: string;
    daysAgo: number;
  }[] = [
    {
      eventSlug: 'city-marathon-2026',
      volunteerEmail: VOLUNTEER_EMAIL,
      status: 'Accepted',
      message: 'Certified first-aider with 3 years of crowd management experience — happy to lead the 10 km medical desk!',
      notes: 'Strong match. Assigned to Zone B First Aid Desk.',
      daysAgo: 12,
    },
    {
      eventSlug: 'city-marathon-2026',
      volunteerEmail: 'rohan@volunteerhub.example',
      status: 'Shortlisted',
      message: 'Have marshaled three Bengaluru 10Ks and can arrive early for route barricading.',
      notes: 'Good route marshal candidate; confirm shift start time.',
      daysAgo: 9,
    },
    {
      eventSlug: 'city-marathon-2026',
      volunteerEmail: 'sana@volunteerhub.example',
      status: 'Reviewing',
      message: 'Would love to cover first-aid support and photograph volunteer teams along the route.',
      notes: '',
      daysAgo: 3,
    },
    {
      eventSlug: 'city-marathon-2026',
      volunteerEmail: 'divya@volunteerhub.example',
      status: 'Rejected',
      message: 'Available after 9 AM to help with social media updates.',
      notes: 'Unable to cover the 5:30 AM briefing shift.',
      daysAgo: 18,
    },
    {
      eventSlug: 'rural-stem-fair',
      volunteerEmail: 'ananya@volunteerhub.example',
      status: 'Accepted',
      message: 'I teach middle-school physics and speak English, Hindi, and Marathi fluently.',
      notes: 'Confirmed as Student Mentor & Translation Guide lead.',
      daysAgo: 14,
    },
    {
      eventSlug: 'rural-stem-fair',
      volunteerEmail: 'neha@volunteerhub.example',
      status: 'Reviewing',
      message: 'Excited to troubleshoot solar and circuit demos at student stalls.',
      notes: '',
      daysAgo: 1,
    },
    {
      eventSlug: 'chennai-food-bank',
      volunteerEmail: 'vikram@volunteerhub.example',
      status: 'Shortlisted',
      message: 'Experienced running morning ration packing lines in Adyar.',
      notes: 'Reliable inventory helper; shortlist for Packing Line.',
      daysAgo: 6,
    },
    {
      eventSlug: 'chennai-food-bank',
      volunteerEmail: 'kabir@volunteerhub.example',
      status: 'Reviewing',
      message: 'I have a valid commercial licence and can help with Sunday van dispatches.',
      notes: '',
      daysAgo: 2,
    },
  ];

  let applicationsCreated = 0;
  let applicationsExisting = 0;

  for (const appData of sampleApplications) {
    const eventId = eventIdBySlug.get(appData.eventSlug);
    const volunteerId = volunteerIdByEmail.get(appData.volunteerEmail);
    if (!eventId || !volunteerId) continue;

    const existingApp = await Application.findOne({
      event: eventId,
      volunteer: volunteerId,
    }).select('_id');

    if (existingApp) {
      applicationsExisting++;
      continue;
    }

    const appliedAt = new Date(Date.now() - appData.daysAgo * 24 * 60 * 60 * 1000);
    const statusHistory: {status: ApplicationStatus; at: Date}[] = [
      {status: 'Reviewing', at: appliedAt},
    ];
    if (appData.status !== 'Reviewing') {
      const changedAt = new Date(appliedAt.getTime() + 12 * 60 * 60 * 1000);
      statusHistory.push({status: appData.status, at: changedAt});
    }

    await Application.collection.insertOne({
      event: eventId,
      volunteer: volunteerId,
      message: appData.message,
      status: appData.status,
      statusHistory,
      notes: appData.notes,
      createdAt: appliedAt,
      updatedAt: statusHistory[statusHistory.length - 1].at,
    });
    applicationsCreated++;
  }

  // 7. Idempotently seed one sample message thread on Priya's City Marathon application
  let messagesCreated = 0;
  const marathonEventId = eventIdBySlug.get('city-marathon-2026');
  if (marathonEventId) {
    const priyaMarathonApp = await Application.findOne({
      event: marathonEventId,
      volunteer: volunteer._id,
    })
      .select('_id')
      .lean();

    if (priyaMarathonApp) {
      const existingMsgCount = await Message.countDocuments({
        application: priyaMarathonApp._id,
      });
      if (existingMsgCount === 0) {
        const baseTime = Date.now() - 2 * 24 * 60 * 60 * 1000;
        await Message.insertMany([
          {
            application: priyaMarathonApp._id,
            from: coordinator._id,
            to: volunteer._id,
            text: 'Welcome aboard, Priya! You are assigned to the Zone B First Aid Desk for City Marathon 2026.',
            read: true,
            createdAt: new Date(baseTime),
            updatedAt: new Date(baseTime),
          },
          {
            application: priyaMarathonApp._id,
            from: volunteer._id,
            to: coordinator._id,
            text: 'Thank you so much, Arjun! Should I bring my own first-aid kit or will supplies be at the desk?',
            read: true,
            createdAt: new Date(baseTime + 3 * 60 * 60 * 1000),
            updatedAt: new Date(baseTime + 3 * 60 * 60 * 1000),
          },
          {
            application: priyaMarathonApp._id,
            from: coordinator._id,
            to: volunteer._id,
            text: 'Full medical kits and hydration vests will be ready at Gate 2 check-in by 05:15 AM. See you there!',
            read: false,
            createdAt: new Date(baseTime + 6 * 60 * 60 * 1000),
            updatedAt: new Date(baseTime + 6 * 60 * 60 * 1000),
          },
        ]);
        messagesCreated = 3;
      }
    }
  }

  // 8. Idempotently seed sample notifications for Priya (volunteer) and Arjun (coordinator)
  const sampleNotifications: {
    user: mongoose.Types.ObjectId;
    type: string;
    text: string;
    read: boolean;
    link: string;
    hoursAgo: number;
  }[] = [
    {
      user: volunteer._id as mongoose.Types.ObjectId,
      type: 'application_status',
      text: 'Your application for City Marathon 2026 was Accepted.',
      read: false,
      link: '/my-applications',
      hoursAgo: 48,
    },
    {
      user: volunteer._id as mongoose.Types.ObjectId,
      type: 'message',
      text: 'Arjun Mehta sent a message about City Marathon 2026',
      read: false,
      link: '/my-applications',
      hoursAgo: 42,
    },
    {
      user: volunteer._id as mongoose.Types.ObjectId,
      type: 'event_published',
      text: 'Versova Beach Clean-Up is now published and open for applications.',
      read: true,
      link: eventIdBySlug.get('versova-beach-cleanup')
        ? `/events/${eventIdBySlug.get('versova-beach-cleanup')!.toString()}`
        : '/explore',
      hoursAgo: 72,
    },
    {
      user: coordinator._id as mongoose.Types.ObjectId,
      type: 'application_received',
      text: 'Sana Merchant applied to City Marathon 2026',
      read: false,
      link: marathonEventId ? `/my-events/${marathonEventId.toString()}/applicants` : '/my-events',
      hoursAgo: 36,
    },
    {
      user: coordinator._id as mongoose.Types.ObjectId,
      type: 'application_received',
      text: 'Neha Joshi applied to Rural Innovation & STEM Fair',
      read: false,
      link: eventIdBySlug.get('rural-stem-fair')
        ? `/my-events/${eventIdBySlug.get('rural-stem-fair')!.toString()}/applicants`
        : '/my-events',
      hoursAgo: 20,
    },
    {
      user: coordinator._id as mongoose.Types.ObjectId,
      type: 'message',
      text: 'Priya Nair sent a message about City Marathon 2026',
      read: true,
      link: marathonEventId ? `/my-events/${marathonEventId.toString()}/applicants` : '/my-events',
      hoursAgo: 45,
    },
  ];

  let notificationsCreated = 0;
  for (const notif of sampleNotifications) {
    const exists = await Notification.findOne({
      user: notif.user,
      type: notif.type,
      text: notif.text,
    })
      .select('_id')
      .lean();
    if (!exists) {
      const createdAt = new Date(Date.now() - notif.hoursAgo * 60 * 60 * 1000);
      await Notification.collection.insertOne({
        user: notif.user,
        type: notif.type,
        text: notif.text,
        read: notif.read,
        link: notif.link,
        createdAt,
        updatedAt: createdAt,
      });
      notificationsCreated++;
    }
  }

  console.log(
    `[VolunteerHub] seeded: ${eventsUpdated} events updated, ${eventsCreated} created, ${applicationsCreated} applications created (${applicationsExisting} already existed), ${notificationsCreated} notifications created, ${messagesCreated} messages created`,
  );
  return {
    eventsCreated,
    eventsUpdated,
    totalEvents: sampleEvents.length,
    applicationsCreated,
    applicationsExisting,
  };
}

// Allow direct CLI execution via `npm run seed` when MONGODB_URI is set in the shell
const currentFile = fileURLToPath(import.meta.url);
const entryFile = process.argv[1] ? path.resolve(process.argv[1]) : '';
const isDirectExecution =
  Boolean(entryFile) &&
  path.resolve(currentFile) === entryFile &&
  /^seed\.(ts|js|mjs|cjs)$/.test(path.basename(entryFile));

if (isDirectExecution) {
  (async () => {
    if (!env.MONGODB_URI) {
      console.error(
        '[Seed] MONGODB_URI is not set. Add it to your environment before running the seed script.',
      );
      process.exit(1);
    }

    const connected = await connectDB();
    if (!connected) {
      console.error('[Seed] Could not connect to MongoDB.');
      process.exit(1);
    }

    await seedDatabase();
    await mongoose.disconnect();
  })().catch((err) => {
    console.error('[Seed] Failed:', err instanceof Error ? err.message : err);
    process.exit(1);
  });
}
