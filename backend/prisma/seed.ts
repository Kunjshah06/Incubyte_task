import dotenv from 'dotenv';
import path from 'path';
import { PrismaClient, Role } from '@prisma/client';
import { hashPassword } from '../src/utils/password';

dotenv.config({ path: path.resolve(__dirname, '../.env') });

const prisma = new PrismaClient();

async function seedAdmin(): Promise<void> {
  const adminEmail = (process.env.ADMIN_EMAIL ?? '').trim().toLowerCase();
  const adminPassword = process.env.ADMIN_PASSWORD ?? '';
  const adminName = (process.env.ADMIN_NAME ?? 'System Admin').trim();

  if (!adminEmail || !adminPassword) {
    throw new Error(
      'ADMIN_EMAIL and ADMIN_PASSWORD environment variables are required to initialize the admin user.',
    );
  }

  const passwordHash = await hashPassword(adminPassword);

  const admin = await prisma.user.upsert({
    where: { email: adminEmail },
    update: {
      name: adminName,
      role: Role.ADMIN,
    },
    create: {
      name: adminName,
      email: adminEmail,
      passwordHash,
      role: Role.ADMIN,
    },
  });

  console.log(`Admin account ready: ${admin.email} (${admin.role})`);
}

async function seedDemoEvents(): Promise<void> {
  const daysFromNow = (days: number, hour = 19) => {
    const date = new Date();
    date.setDate(date.getDate() + days);
    date.setHours(hour, 0, 0, 0);
    return date;
  };

  const demoEvents = [
    {
      eventCode: 'CON-AURORA-26',
      name: 'Aurora Synthwave Live Tour',
      description:
        'An immersive evening of analog synthwave, synchronized light architecture, and live orchestral accompaniment.',
      venue: 'Royal Meridian Arena, Bengaluru',
      category: 'concert',
      dateTime: daysFromNow(7, 20),
      ticketPrice: 79.0,
      totalSeats: 240,
      availableSeats: 240,
    },
    {
      eventCode: 'CONF-ARCH-26',
      name: 'Distributed Systems & Reliability Summit',
      description:
        'Full-day engineering summit exploring PostgreSQL internals, event-driven architectures, and resilient API design.',
      venue: 'Conrad Tech Convention Hall, Pune',
      category: 'conference',
      dateTime: daysFromNow(14, 9),
      ticketPrice: 149.0,
      totalSeats: 180,
      availableSeats: 180,
    },
    {
      eventCode: 'SPT-CITYOPEN-26',
      name: 'National Indoor Badminton Championship',
      description:
        'Quarter-finals and championship showcase featuring top national doubles and singles contenders.',
      venue: 'Indira Gandhi Indoor Stadium, New Delhi',
      category: 'sports',
      dateTime: daysFromNow(21, 17),
      ticketPrice: 45.0,
      totalSeats: 500,
      availableSeats: 500,
    },
    {
      eventCode: 'THT-GLASS-26',
      name: 'The Glass Clockmaker — Stage Play',
      description:
        'Critically acclaimed contemporary drama in two acts with live chamber score.',
      venue: 'Prithvi Cultural Playhouse, Mumbai',
      category: 'theatre',
      dateTime: daysFromNow(10, 19),
      ticketPrice: 55.0,
      totalSeats: 120,
      availableSeats: 120,
    },
    {
      eventCode: 'CON-JAZZ-26',
      name: 'Midnight Blue Note Quartet',
      description:
        'Intimate acoustic jazz showcase featuring saxophone, upright bass, and grand piano.',
      venue: 'Windmills Craftworks, Bengaluru',
      category: 'concert',
      dateTime: daysFromNow(4, 21),
      ticketPrice: 65.0,
      totalSeats: 60,
      availableSeats: 6,
    },
    {
      eventCode: 'CONF-UI-26',
      name: 'Design Systems Craft Workshop',
      description:
        'Hands-on workshop covering accessible UI components, typography hierarchies, and Tailwind architecture.',
      venue: 'Hitech Innovation Hub, Hyderabad',
      category: 'conference',
      dateTime: daysFromNow(28, 10),
      ticketPrice: 89.0,
      totalSeats: 90,
      availableSeats: 90,
    },
  ];

  for (const evt of demoEvents) {
    await prisma.event.upsert({
      where: { eventCode: evt.eventCode },
      update: {},
      create: evt,
    });
  }

  console.log(`Seeded ${demoEvents.length} demo upcoming events.`);
}

async function main(): Promise<void> {
  await seedAdmin();

  if (process.argv.includes('--demo') || process.env.SEED_DEMO === 'true') {
    await seedDemoEvents();
  }
}

main()
  .catch((err) => {
    console.error('Seed failed:', err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
