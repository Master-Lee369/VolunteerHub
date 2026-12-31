export interface IndianCityCoords {
  name: string;
  lat: number;
  lng: number;
  aliases?: string[];
}

/**
 * Built-in catalog of major Indian cities with WGS84 coordinates.
 * Used by the seed script, migration backfill, and event creation/editing.
 */
export const INDIAN_CITIES: IndianCityCoords[] = [
  {name: 'Mumbai', lat: 19.076, lng: 72.8777, aliases: ['bombay', 'bandra', 'versova', 'dadar', 'andheri', 'thane', 'navi mumbai']},
  {name: 'Delhi', lat: 28.6139, lng: 77.209, aliases: ['new delhi', 'ncr', 'lajpat nagar', 'dwarka', 'rohini']},
  {name: 'Bengaluru', lat: 12.9716, lng: 77.5946, aliases: ['bangalore', 'cubbon', 'hebbal', 'koramangala', 'indiranagar', 'whitefield']},
  {name: 'Chennai', lat: 13.0827, lng: 80.2707, aliases: ['madras', 'adyar', 'marina', 'velachery']},
  {name: 'Hyderabad', lat: 17.385, lng: 78.4867, aliases: ['secunderabad', 'banjara hills', 'gachibowli']},
  {name: 'Kolkata', lat: 22.5726, lng: 88.3639, aliases: ['calcutta', 'sealdah', 'kumartuli', 'howrah', 'salt lake']},
  {name: 'Pune', lat: 18.5204, lng: 73.8567, aliases: ['katraj', 'kothrud', 'hinjewadi', 'balgandharva']},
  {name: 'Ahmedabad', lat: 23.0225, lng: 72.5714, aliases: ['sabarmati', 'gandhinagar']},
  {name: 'Jaipur', lat: 26.9124, lng: 75.7873, aliases: ['pink city']},
  {name: 'Kochi', lat: 9.9312, lng: 76.2673, aliases: ['cochin', 'ernakulam', 'fort kochi']},
  {name: 'Goa', lat: 15.4909, lng: 73.8278, aliases: ['panaji', 'panjim', 'margao', 'calangute', 'mapusa']},
  {name: 'Lucknow', lat: 26.8467, lng: 80.9462, aliases: ['gomti nagar']},
  {name: 'Chandigarh', lat: 30.7333, lng: 76.7794, aliases: ['mohali', 'panchkula']},
  {name: 'Indore', lat: 22.7196, lng: 75.8577},
  {name: 'Bhopal', lat: 23.2599, lng: 77.4126},
  {name: 'Coimbatore', lat: 11.0168, lng: 76.9558},
  {name: 'Surat', lat: 21.1702, lng: 72.8311},
  {name: 'Nagpur', lat: 21.1458, lng: 79.0882},
  {name: 'Thiruvananthapuram', lat: 8.5241, lng: 76.9366, aliases: ['trivandrum']},
  {name: 'Visakhapatnam', lat: 17.6868, lng: 83.2185, aliases: ['vizag']},
  {name: 'Mysuru', lat: 12.2958, lng: 76.6394, aliases: ['mysore']},
  {name: 'Noida', lat: 28.5355, lng: 77.391},
  {name: 'Gurugram', lat: 28.4595, lng: 77.0266, aliases: ['gurgaon']},
  {name: 'Vadodara', lat: 22.3072, lng: 73.1812, aliases: ['baroda']},
  {name: 'Nashik', lat: 19.9975, lng: 73.7898},
  {name: 'Bhubaneswar', lat: 20.2961, lng: 85.8245},
  {name: 'Patna', lat: 25.5941, lng: 85.1376},
  {name: 'Guwahati', lat: 26.1445, lng: 91.7362},
  {name: 'Dehradun', lat: 30.3165, lng: 78.0322},
  {name: 'Varanasi', lat: 25.3176, lng: 82.9739, aliases: ['banaras', 'kashi']},
  {name: 'Madurai', lat: 9.9252, lng: 78.1198},
  {name: 'Mangaluru', lat: 12.9141, lng: 74.856, aliases: ['mangalore']},
  {name: 'Udaipur', lat: 24.5854, lng: 73.7125},
  {name: 'Agra', lat: 27.1767, lng: 78.0081},
];

/**
 * Matches a city name or free-text venue string against INDIAN_CITIES.
 */
export function findIndianCityCoords(locationText: string): IndianCityCoords | null {
  const normalized = locationText.trim().toLowerCase();
  if (!normalized) return null;

  // Prefer exact city name match first
  const exact = INDIAN_CITIES.find((c) => c.name.toLowerCase() === normalized);
  if (exact) return exact;

  // Match city name inside venue string (e.g. "Versova Beach, Mumbai")
  for (const city of INDIAN_CITIES) {
    if (normalized.includes(city.name.toLowerCase())) {
      return city;
    }
  }

  // Fallback to known neighbourhood / historical aliases
  for (const city of INDIAN_CITIES) {
    if (city.aliases?.some((alias) => normalized.includes(alias))) {
      return city;
    }
  }

  return null;
}

/**
 * Returns deterministic coordinates with a small offset (up to ±0.02°) based on a seed string
 * so markers in the same city spread apart cleanly without moving on re-seed.
 */
export function getOffsetCityCoords(
  locationText: string,
  seedKey?: string,
): {latitude: number; longitude: number} | null {
  const city = findIndianCityCoords(locationText);
  if (!city) return null;

  if (!seedKey) {
    const latOffset = (Math.random() * 2 - 1) * 0.02;
    const lngOffset = (Math.random() * 2 - 1) * 0.02;
    return {
      latitude: Number((city.lat + latOffset).toFixed(5)),
      longitude: Number((city.lng + lngOffset).toFixed(5)),
    };
  }

  let hash = 2166136261;
  for (let i = 0; i < seedKey.length; i++) {
    hash ^= seedKey.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  const u1 = ((hash >>> 0) % 10000) / 10000;
  const u2 = (((hash * 2654435761) >>> 0) % 10000) / 10000;
  const latOffset = (u1 * 2 - 1) * 0.02;
  const lngOffset = (u2 * 2 - 1) * 0.02;

  return {
    latitude: Number((city.lat + latOffset).toFixed(5)),
    longitude: Number((city.lng + lngOffset).toFixed(5)),
  };
}
