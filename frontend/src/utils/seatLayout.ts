export type SeatTier = 'VIP' | 'STANDARD';
export type SeatStatus = 'AVAILABLE' | 'OCCUPIED';

export interface SeatNode {
  id: string;
  rowLabel: string;
  seatNumber: number;
  tier: SeatTier;
  status: SeatStatus;
}

export interface SeatRow {
  rowLabel: string;
  tier: SeatTier;
  seats: SeatNode[];
}

export interface VenueSection {
  name: string;
  rows: SeatRow[];
  availableCount: number;
  totalCount: number;
}

function toRowLabel(index: number): string {
  let n = index;
  let label = '';
  while (n >= 0) {
    label = String.fromCharCode(65 + (n % 26)) + label;
    n = Math.floor(n / 26) - 1;
  }
  return label;
}

function deterministicHash(seed: string): number {
  let h = 2166136261;
  for (let i = 0; i < seed.length; i++) {
    h ^= seed.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

export function buildVenueSections(
  eventId: string,
  totalSeats: number,
  availableSeats: number,
): VenueSection[] {
  const safeTotal = Math.max(0, totalSeats);
  const safeAvailable = Math.max(0, Math.min(availableSeats, safeTotal));
  const occupiedCount = safeTotal - safeAvailable;

  if (safeTotal === 0) {
    return [];
  }

  const seatsPerRow = safeTotal <= 36 ? 6 : safeTotal <= 80 ? 8 : 10;
  const totalRows = Math.ceil(safeTotal / seatsPerRow);
  const vipRowLimit = totalRows >= 4 ? 2 : 1;

  // Pick exactly `occupiedCount` deterministic indices so occupied count always equals booked seats
  const rankedIndices = Array.from({ length: safeTotal }, (_, idx) => ({
    idx,
    score: deterministicHash(`${eventId}:${idx}`),
  })).sort((a, b) => a.score - b.score);

  const occupiedSet = new Set<number>(
    rankedIndices.slice(0, occupiedCount).map((item) => item.idx),
  );

  const rows: SeatRow[] = [];
  let cursor = 0;

  for (let r = 0; r < totalRows; r++) {
    const rowLabel = toRowLabel(r);
    const tier: SeatTier = r < vipRowLimit ? 'VIP' : 'STANDARD';
    const rowSeats: SeatNode[] = [];

    for (let s = 1; s <= seatsPerRow && cursor < safeTotal; s++) {
      rowSeats.push({
        id: `${rowLabel}${s}`,
        rowLabel,
        seatNumber: s,
        tier,
        status: occupiedSet.has(cursor) ? 'OCCUPIED' : 'AVAILABLE',
      });
      cursor++;
    }

    rows.push({
      rowLabel,
      tier,
      seats: rowSeats,
    });
  }

  const rowsPerSection = 10;
  if (rows.length <= rowsPerSection) {
    return [
      {
        name: 'Main Floor',
        rows,
        availableCount: safeAvailable,
        totalCount: safeTotal,
      },
    ];
  }

  const sectionNames = ['Front Orchestra', 'Grand Mezzanine', 'Upper Balcony', 'Sky Terrace'];
  const sections: VenueSection[] = [];

  for (let i = 0; i < rows.length; i += rowsPerSection) {
    const chunk = rows.slice(i, i + rowsPerSection);
    const sectionIdx = Math.floor(i / rowsPerSection);
    const firstRow = chunk[0].rowLabel;
    const lastRow = chunk[chunk.length - 1].rowLabel;
    const labelBase = sectionNames[sectionIdx] ?? `Section ${sectionIdx + 1}`;

    let avail = 0;
    let tot = 0;
    for (const row of chunk) {
      tot += row.seats.length;
      avail += row.seats.filter((seat) => seat.status === 'AVAILABLE').length;
    }

    sections.push({
      name: `${labelBase} (${firstRow}–${lastRow})`,
      rows: chunk,
      availableCount: avail,
      totalCount: tot,
    });
  }

  return sections;
}

const SEAT_STORAGE_PREFIX = 'stagepass_booking_seats_';

export function saveBookingSeatLabels(bookingId: string, seatIds: string[]): void {
  try {
    localStorage.setItem(`${SEAT_STORAGE_PREFIX}${bookingId}`, JSON.stringify(seatIds));
  } catch {
    // Ignore storage quota errors cleanly
  }
}

export function loadBookingSeatLabels(bookingId: string): string[] {
  try {
    const raw = localStorage.getItem(`${SEAT_STORAGE_PREFIX}${bookingId}`);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.filter((x): x is string => typeof x === 'string') : [];
  } catch {
    return [];
  }
}
