import {connectDB} from '../config/db.ts';
import {Event} from '../models/index.ts';
import {getOffsetCityCoords} from '../constants/indianCities.ts';

/**
 * One-time idempotent migration to backfill latitude/longitude on existing
 * events based on their city name in `location`.
 */
async function backfillEventCoordinates(): Promise<void> {
  const connected = await connectDB();
  if (!connected) {
    console.error('[Migration] Could not connect to MongoDB.');
    process.exit(1);
  }

  const eventsMissingCoords = await Event.find({
    isOnline: {$ne: true},
    $or: [
      {latitude: {$exists: false}},
      {longitude: {$exists: false}},
      {latitude: null},
      {longitude: null},
    ],
  })
    .select('_id title location slug')
    .lean();

  let updated = 0;
  let skipped = 0;

  for (const ev of eventsMissingCoords) {
    const coords = getOffsetCityCoords(ev.location || '', ev.slug || ev._id.toString());
    if (!coords) {
      skipped++;
      continue;
    }
    await Event.updateOne(
      {_id: ev._id},
      {$set: {latitude: coords.latitude, longitude: coords.longitude}},
    );
    updated++;
  }

  console.info(
    `[Migration] Backfilled coordinates for ${updated} event(s); ${skipped} unmatched.`,
  );
  process.exit(0);
}

backfillEventCoordinates().catch((err) => {
  console.error('[Migration] Failed:', err instanceof Error ? err.message : err);
  process.exit(1);
});
