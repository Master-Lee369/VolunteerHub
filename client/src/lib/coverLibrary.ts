export const COVER_CATEGORIES = [
  'Featured',
  'Volunteering',
  'Environment',
  'Food drive',
  'Health camp',
  'Education',
  'Sports',
  'Community',
  'Tech',
  'Festival',
] as const;

export type CoverCategory = (typeof COVER_CATEGORIES)[number];

export interface CoverOption {
  id: string;
  title: string;
  category: Exclude<CoverCategory, 'Featured'>;
  kind: 'photo' | 'gradient';
  /** Local photo path for kind === 'photo'. */
  src?: string;
  /** CSS gradient background for preview rendering when kind === 'gradient'. */
  gradient?: string;
  /** Palette used when rasterizing a gradient cover to JPEG via <canvas>. */
  palette?: [string, string, string];
  /** Optional subtle decorative accent label rendered inside generated cover. */
  accentLabel?: string;
  featured?: boolean;
}

/**
 * Built-in cover library using ONLY the 4 local photos in /public/assets/events/
 * plus crisp category gradient covers that rasterize to compact JPEG data URLs on selection.
 */
export const COVER_LIBRARY: CoverOption[] = [
  {
    id: 'photo-beach-cleanup',
    title: 'Coastal Clean-Up',
    category: 'Environment',
    kind: 'photo',
    src: '/assets/events/beach-cleanup.jpg',
    featured: true,
  },
  {
    id: 'photo-marathon',
    title: 'City Marathon',
    category: 'Sports',
    kind: 'photo',
    src: '/assets/events/marathon.jpg',
    featured: true,
  },
  {
    id: 'photo-food-bank',
    title: 'Food Bank Drive',
    category: 'Food drive',
    kind: 'photo',
    src: '/assets/events/food-bank.jpg',
    featured: true,
  },
  {
    id: 'photo-stem-fair',
    title: 'STEM School Fair',
    category: 'Education',
    kind: 'photo',
    src: '/assets/events/stem-fair.jpg',
    featured: true,
  },
  {
    id: 'grad-volunteer-royal',
    title: 'Royal Volunteer',
    category: 'Volunteering',
    kind: 'gradient',
    gradient: 'linear-gradient(135deg, #07122E 0%, #1D4ED8 55%, #38BDF8 100%)',
    palette: ['#07122E', '#1D4ED8', '#38BDF8'],
    accentLabel: 'VOLUNTEER',
    featured: true,
  },
  {
    id: 'grad-environment-teal',
    title: 'Mangrove Tide',
    category: 'Environment',
    kind: 'gradient',
    gradient: 'linear-gradient(135deg, #064E3B 0%, #0D9488 55%, #5EEAD4 100%)',
    palette: ['#064E3B', '#0D9488', '#5EEAD4'],
    accentLabel: 'GREEN DRIVE',
    featured: true,
  },
  {
    id: 'grad-food-amber',
    title: 'Warm Pantry',
    category: 'Food drive',
    kind: 'gradient',
    gradient: 'linear-gradient(135deg, #7C2D12 0%, #EA580C 55%, #FCD34D 100%)',
    palette: ['#7C2D12', '#EA580C', '#FCD34D'],
    accentLabel: 'FOOD DRIVE',
    featured: true,
  },
  {
    id: 'grad-health-sky',
    title: 'Care & Relief',
    category: 'Health camp',
    kind: 'gradient',
    gradient: 'linear-gradient(135deg, #881337 0%, #E11D48 52%, #FDA4AF 100%)',
    palette: ['#881337', '#E11D48', '#FDA4AF'],
    accentLabel: 'HEALTH CAMP',
    featured: true,
  },
  {
    id: 'grad-education-indigo',
    title: 'Bright Scholars',
    category: 'Education',
    kind: 'gradient',
    gradient: 'linear-gradient(135deg, #1E1B4B 0%, #4338CA 55%, #818CF8 100%)',
    palette: ['#1E1B4B', '#4338CA', '#818CF8'],
    accentLabel: 'EDUCATION',
  },
  {
    id: 'grad-sports-cobalt',
    title: 'Sunrise Track',
    category: 'Sports',
    kind: 'gradient',
    gradient: 'linear-gradient(135deg, #0C4A6E 0%, #0284C7 55%, #7DD3FC 100%)',
    palette: ['#0C4A6E', '#0284C7', '#7DD3FC'],
    accentLabel: 'SPORTS',
  },
  {
    id: 'grad-community-violet',
    title: 'Civic Together',
    category: 'Community',
    kind: 'gradient',
    gradient: 'linear-gradient(135deg, #3B0764 0%, #7C3AED 55%, #C4B5FD 100%)',
    palette: ['#3B0764', '#7C3AED', '#C4B5FD'],
    accentLabel: 'COMMUNITY',
    featured: true,
  },
  {
    id: 'grad-tech-cyan',
    title: 'Civic Tech Lab',
    category: 'Tech',
    kind: 'gradient',
    gradient: 'linear-gradient(135deg, #0F172A 0%, #1E40AF 48%, #22D3EE 100%)',
    palette: ['#0F172A', '#1E40AF', '#22D3EE'],
    accentLabel: 'TECH SPRINT',
  },
  {
    id: 'grad-festival-magenta',
    title: 'Impact Festival',
    category: 'Festival',
    kind: 'gradient',
    gradient: 'linear-gradient(135deg, #500724 0%, #BE185D 55%, #F472B6 100%)',
    palette: ['#500724', '#BE185D', '#F472B6'],
    accentLabel: 'FESTIVAL',
  },
  {
    id: 'grad-health-mint',
    title: 'Wellness Morning',
    category: 'Health camp',
    kind: 'gradient',
    gradient: 'linear-gradient(135deg, #065F46 0%, #10B981 55%, #A7F3D0 100%)',
    palette: ['#065F46', '#10B981', '#A7F3D0'],
    accentLabel: 'WELLNESS',
  },
  {
    id: 'grad-community-horizon',
    title: 'Harbor Light',
    category: 'Community',
    kind: 'gradient',
    gradient: 'linear-gradient(135deg, #172554 0%, #2563EB 50%, #FDE68A 100%)',
    palette: ['#172554', '#2563EB', '#FDE68A'],
    accentLabel: 'NEIGHBOURHOOD',
  },
  {
    id: 'grad-volunteer-aurora',
    title: 'Weekend Hands',
    category: 'Volunteering',
    kind: 'gradient',
    gradient: 'linear-gradient(135deg, #0B1D4D 0%, #0EA5E9 55%, #34D399 100%)',
    palette: ['#0B1D4D', '#0EA5E9', '#34D399'],
    accentLabel: 'ACTION',
  },
];

/**
 * Generates a compact 640x640 JPEG data URL from a gradient cover option so it
 * passes the server's raster image validator (no SVG data URLs) and stays tiny (~15 KB).
 */
export function renderGradientCoverToDataUrl(option: CoverOption): string {
  const [start, mid, end] = option.palette ?? ['#07122E', '#1D4ED8', '#38BDF8'];
  const size = 640;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    return '/assets/events/beach-cleanup.jpg';
  }

  // Main diagonal gradient
  const grad = ctx.createLinearGradient(0, 0, size, size);
  grad.addColorStop(0, start);
  grad.addColorStop(0.55, mid);
  grad.addColorStop(1, end);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  // Soft ambient light orbs for depth
  const orb1 = ctx.createRadialGradient(size * 0.2, size * 0.2, 20, size * 0.2, size * 0.2, 280);
  orb1.addColorStop(0, 'rgba(255, 255, 255, 0.22)');
  orb1.addColorStop(1, 'rgba(255, 255, 255, 0)');
  ctx.fillStyle = orb1;
  ctx.fillRect(0, 0, size, size);

  const orb2 = ctx.createRadialGradient(size * 0.85, size * 0.78, 10, size * 0.85, size * 0.78, 260);
  orb2.addColorStop(0, 'rgba(255, 255, 255, 0.16)');
  orb2.addColorStop(1, 'rgba(255, 255, 255, 0)');
  ctx.fillStyle = orb2;
  ctx.fillRect(0, 0, size, size);

  // Subtle concentric rings
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.12)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(size * 0.5, size * 0.5, 190, 0, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(size * 0.5, size * 0.5, 255, 0, Math.PI * 2);
  ctx.stroke();

  // Subtle dot grid accent
  ctx.fillStyle = 'rgba(255, 255, 255, 0.12)';
  for (let x = 64; x <= size - 64; x += 48) {
    for (let y = 64; y <= size - 64; y += 48) {
      ctx.beginPath();
      ctx.arc(x, y, 1.5, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // Crisp subtle monogram / label in center
  const label = (option.accentLabel || option.category).toUpperCase();
  ctx.font = '700 22px Inter, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = 'rgba(255, 255, 255, 0.25)';
  ctx.fillText(label, size / 2, size / 2 + 125);

  // Minimal heart-circle mark in center
  ctx.fillStyle = 'rgba(255, 255, 255, 0.18)';
  ctx.beginPath();
  ctx.arc(size / 2, size / 2 - 12, 68, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.45)';
  ctx.lineWidth = 3;
  ctx.stroke();

  ctx.font = '700 44px Oswald, Inter, sans-serif';
  ctx.fillStyle = 'rgba(255, 255, 255, 0.92)';
  ctx.fillText('VH', size / 2, size / 2 - 10);

  return canvas.toDataURL('image/jpeg', 0.84);
}
