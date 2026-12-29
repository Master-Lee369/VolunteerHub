import bcrypt from 'bcryptjs';
import mongoose from 'mongoose';
import {env} from './config/env.ts';
import {connectDB} from './config/db.ts';
import {User, VolunteerProfile, Organisation, Event} from './models/index.ts';

const BCRYPT_ROUNDS = 12;

// Dev-only demo credentials (can be overridden with SEED_DEMO_PASSWORD)
const SEED_PASSWORD = process.env.SEED_DEMO_PASSWORD?.trim() || 'VolunteerHub2026!';
const VOLUNTEER_EMAIL = 'priya@volunteerhub.example';
const COORDINATOR_EMAIL = 'arjun@volunteerhub.example';

function daysFromNow(days: number): Date {
  const d = new Date();
  d.setHours(0, 0, 0, 0);
  d.setDate(d.getDate() + days);
  return d;
}

async function seed(): Promise<void> {
  if (!env.MONGODB_URI) {
    console.error('[Seed] MONGODB_URI is not set. Add it to your environment before running the seed script.');
    process.exit(1);
  }

  const connected = await connectDB();
  if (!connected) {
    console.error('[Seed] Could not connect to MongoDB.');
    process.exit(1);
  }

  const passwordHash = await bcrypt.hash(SEED_PASSWORD, BCRYPT_ROUNDS);

  // 1. Seed Volunteer account
  let volunteer = await User.findOne({email: VOLUNTEER_EMAIL});
  if (!volunteer) {
    volunteer = await User.create({
      name: 'Priya Nair',
      email: VOLUNTEER_EMAIL,
      passwordHash,
      role: 'volunteer',
    });
    console.log(`[Seed] Created volunteer: ${VOLUNTEER_EMAIL}`);
  } else {
    console.log(`[Seed] Volunteer already exists: ${VOLUNTEER_EMAIL}`);
  }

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

  // 2. Seed Coordinator account & Organisation
  let coordinator = await User.findOne({email: COORDINATOR_EMAIL});
  if (!coordinator) {
    coordinator = await User.create({
      name: 'Arjun Mehta',
      email: COORDINATOR_EMAIL,
      passwordHash,
      role: 'coordinator',
    });
    console.log(`[Seed] Created coordinator: ${COORDINATOR_EMAIL}`);
  } else {
    console.log(`[Seed] Coordinator already exists: ${COORDINATOR_EMAIL}`);
  }

  await Organisation.findOneAndUpdate(
    {user: coordinator._id},
    {
      $setOnInsert: {
        user: coordinator._id,
        name: 'Bengaluru Runners & Civic Crew',
        description:
          'We organise high-energy community drives, marathons, STEM fairs, and coastal clean-ups across Indian cities.',
        website: 'https://volunteerhub.example',
        logo: '',
      },
    },
    {upsert: true, new: true},
  );

  // 3. Seed 6 sample published events
  const sampleEvents = [
    {
      title: 'City Marathon 2026',
      description:
        'Help thousands of runners cross the finish line safely. We need energetic volunteers across hydration zones, route marshaling, and finisher medal desks at Cubbon Park.',
      category: 'Sports & Wellness',
      coverImage: '/assets/aistudio/image_1_ebf1ba97.png',
      date: daysFromNow(14),
      startTime: '05:30 AM',
      endTime: '11:00 AM',
      location: 'Cubbon Park, Bengaluru',
      volunteersNeeded: 40,
      roles: ['Hydration Crew', 'Route Marshal', 'First Aid', 'Registration Desk'],
      skills: ['First Aid', 'Crowd Management', 'Communication'],
      requirements: 'Comfortable standing outdoors for 4–5 hours. Closed shoes required.',
      responsibilities: [
        'Hand out water and electrolyte cups along designated zones',
        'Guide runners and keep intersections clear',
        'Alert medical leads immediately if any runner needs assistance',
      ],
      schedule: [
        {time: '05:30 AM', activity: 'Volunteer check-in and briefing'},
        {time: '06:15 AM', activity: 'Station setup at hydration zones'},
        {time: '07:00 AM', activity: 'Race flag-off & active shift'},
        {time: '10:30 AM', activity: 'Wrap-up, certificate & breakfast'},
      ],
      deadline: daysFromNow(11),
      status: 'published' as const,
    },
    {
      title: 'Versova Beach Clean-Up',
      description:
        'Join our flagship Sunday morning coastal restoration drive. Gloves, reusable sacks, and safety vests are provided on arrival.',
      category: 'Environment',
      coverImage: '/assets/aistudio/beach_cleanup_hero.jpg',
      date: daysFromNow(5),
      startTime: '06:30 AM',
      endTime: '10:30 AM',
      location: 'Versova Beach, Mumbai',
      volunteersNeeded: 30,
      roles: ['Waste Sorting', 'Collection Lead', 'Safety Briefing', 'Photography'],
      skills: ['Waste Sorting', 'Teamwork', 'Photography'],
      requirements: 'Bring a reusable water bottle and wear sun protection.',
      responsibilities: [
        'Collect and segregate plastics, glass, and organic waste',
        'Log total weight per waste category with zone leads',
        'Brief first-time volunteers on safe handling',
      ],
      schedule: [
        {time: '06:30 AM', activity: 'Check-in & gear distribution'},
        {time: '07:00 AM', activity: 'Beach sweep & segregation'},
        {time: '09:30 AM', activity: 'Weigh-in & impact recap'},
      ],
      deadline: daysFromNow(4),
      status: 'published' as const,
    },
    {
      title: 'Rural Innovation & STEM Fair',
      description:
        'Mentor enthusiastic school students showcasing solar system models, robotics prototypes, and art installations at the annual community fair.',
      category: 'Education',
      coverImage: '/assets/aistudio/image_4_c69ed189.png',
      date: daysFromNow(21),
      startTime: '09:00 AM',
      endTime: '03:00 PM',
      location: 'Community Ground, Pune',
      volunteersNeeded: 25,
      roles: ['Student Mentor', 'Booth Guide', 'Logistics', 'Event Host'],
      skills: ['Teaching', 'Communication', 'Event Setup'],
      requirements: 'Fluency in English or Hindi/Marathi is helpful.',
      responsibilities: [
        'Welcome visitors and guide families between student stalls',
        'Support students with hands-on demos and storytelling',
        'Assist with certificates and feedback collection',
      ],
      schedule: [
        {time: '09:00 AM', activity: 'Volunteer huddle & booth assignments'},
        {time: '10:00 AM', activity: 'Fair opens to families & judges'},
        {time: '02:15 PM', activity: 'Awards & group photo'},
      ],
      deadline: daysFromNow(18),
      status: 'published' as const,
    },
    {
      title: 'Chennai Food Bank Packing Drive',
      description:
        'Pack nutritious weekly grain and produce boxes distributed to 400+ families across South Chennai neighbourhoods.',
      category: 'Community Relief',
      coverImage: '',
      date: daysFromNow(9),
      startTime: '07:00 AM',
      endTime: '11:30 AM',
      location: 'Gate B Warehouse, Adyar, Chennai',
      volunteersNeeded: 20,
      roles: ['Packing Line', 'Inventory Checker', 'Dispatch Runner'],
      skills: ['Logistics', 'Teamwork', 'Inventory'],
      requirements: 'Wear comfortable clothing suitable for warehouse packing.',
      responsibilities: [
        'Weigh and seal grain and lentil packets accurately',
        'Label family kits by neighbourhood route',
        'Help load crates onto dispatch vans',
      ],
      schedule: [
        {time: '07:00 AM', activity: 'Safety & hygiene orientation'},
        {time: '07:30 AM', activity: 'Packing line shifts'},
        {time: '11:00 AM', activity: 'Inventory tally & debrief'},
      ],
      deadline: daysFromNow(7),
      status: 'published' as const,
    },
    {
      title: 'Civic Tech Sprint for Accessibility',
      description:
        'Collaborate with designers, developers, and civic advocates to prototype mobile-first accessibility tools for local public transit riders.',
      category: 'Technology',
      coverImage: '',
      date: daysFromNow(28),
      startTime: '10:00 AM',
      endTime: '05:00 PM',
      location: 'Indiranagar Innovation Hub, Bengaluru',
      volunteersNeeded: 18,
      roles: ['Frontend Dev', 'UX Researcher', 'Facilitator', 'Note Taker'],
      skills: ['Product Design', 'Web Development', 'Research'],
      requirements: 'Bring a laptop if joining builder or design tracks.',
      responsibilities: [
        'Participate in discovery sprints with transit riders',
        'Build and test working clickable or coded prototypes',
        'Document outcomes for the open-source repo',
      ],
      schedule: [
        {time: '10:00 AM', activity: 'Problem statements & team matching'},
        {time: '11:00 AM', activity: 'Sprint build blocks'},
        {time: '04:00 PM', activity: 'Demo showcase & next steps'},
      ],
      deadline: daysFromNow(24),
      status: 'published' as const,
    },
    {
      title: 'Urban Tree Plantation Morning',
      description:
        'Restore native shade cover by planting 150 saplings along the lake perimeter. Saplings, spades, and compost bags are ready at the north gate.',
      category: 'Environment',
      coverImage: '/assets/aistudio/beach_cleanup_hero.jpg',
      date: daysFromNow(33),
      startTime: '06:45 AM',
      endTime: '10:00 AM',
      location: 'Hebbal Lake Trail, Bengaluru',
      volunteersNeeded: 35,
      roles: ['Planting Crew', 'Watering Team', 'Check-in Host'],
      skills: ['Teamwork', 'Gardening', 'Communication'],
      requirements: 'Closed shoes, hat, and reusable water bottle recommended.',
      responsibilities: [
        'Plant native saplings using the spacing markers provided',
        'Mulch and water each pit thoroughly',
        'Tag saplings for monthly volunteer follow-ups',
      ],
      schedule: [
        {time: '06:45 AM', activity: 'Tool pickup & quick demo'},
        {time: '07:15 AM', activity: 'Sapling planting & watering'},
        {time: '09:30 AM', activity: 'Refreshments & sign-off'},
      ],
      deadline: daysFromNow(30),
      status: 'published' as const,
    },
  ];

  let createdCount = 0;
  for (const eventData of sampleEvents) {
    const exists = await Event.findOne({title: eventData.title, coordinator: coordinator._id});
    if (!exists) {
      await Event.create({...eventData, coordinator: coordinator._id});
      createdCount++;
    }
  }

  console.log(`[Seed] Done. Sample events created: ${createdCount} (total checked: ${sampleEvents.length}).`);
  await mongoose.disconnect();
}

seed().catch((err) => {
  console.error('[Seed] Failed:', err instanceof Error ? err.message : err);
  process.exit(1);
});
