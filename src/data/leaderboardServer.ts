import { UserProfile } from '../types';
import { DetectiveCharacter, DETECTIVE_CHARACTERS } from './charactersData';

export interface LeaderboardEntry {
  id: string;
  username: string;
  rankTitle: string;
  characterId: string;
  characterName: string;
  avatarUrl?: string;
  casesSolvedCount: number;
  totalCoinsEarned: number;
  updatedAt: string;
  isCurrentUser?: boolean;
}

export const LEADERBOARD_STORAGE_KEY = 'global_detective_leaderboard_v1';
export const CURRENT_PLAYER_LEADERBOARD_ID = 'PLAYER_SELF';

const charById = (id: string): DetectiveCharacter =>
  DETECTIVE_CHARACTERS.find((c) => c.id === id) || DETECTIVE_CHARACTERS[0];

const SEED_DETECTIVES: LeaderboardEntry[] = [
  {
    id: 'NPC_SHINICHI_01',
    username: 'Kudo Shinichi (Beika)',
    rankTitle: 'Đại Thám Tử Lừng Danh',
    characterId: 'CHAR_SHINICHI',
    characterName: charById('CHAR_SHINICHI').name,
    avatarUrl: charById('CHAR_SHINICHI').avatarUrl,
    casesSolvedCount: 18,
    totalCoinsEarned: 2450,
    updatedAt: '2026-12-07T14:20:00Z',
  },
  {
    id: 'NPC_HEIJI_02',
    username: 'Hattori Heiji (Osaka)',
    rankTitle: 'Đại Thám Tử Lừng Danh',
    characterId: 'CHAR_HEIJI',
    characterName: charById('CHAR_HEIJI').name,
    avatarUrl: charById('CHAR_HEIJI').avatarUrl,
    casesSolvedCount: 15,
    totalCoinsEarned: 2100,
    updatedAt: '2026-12-07T11:05:00Z',
  },
  {
    id: 'NPC_AMURO_03',
    username: 'Bourbon Zero',
    rankTitle: 'Đại Thám Tử Lừng Danh',
    characterId: 'CHAR_AMURO',
    characterName: charById('CHAR_AMURO').name,
    avatarUrl: charById('CHAR_AMURO').avatarUrl,
    casesSolvedCount: 12,
    totalCoinsEarned: 1780,
    updatedAt: '2026-12-06T20:40:00Z',
  },
  {
    id: 'NPC_KAITO_04',
    username: 'Phantom 1412',
    rankTitle: 'Đại Thám Tử Lừng Danh',
    characterId: 'CHAR_KAITO_KID',
    characterName: charById('CHAR_KAITO_KID').name,
    avatarUrl: charById('CHAR_KAITO_KID').avatarUrl,
    casesSolvedCount: 10,
    totalCoinsEarned: 1620,
    updatedAt: '2026-12-06T18:15:00Z',
  },
  {
    id: 'NPC_HAIBARA_05',
    username: 'Sherry APTX',
    rankTitle: 'Thám Tử Cao Cấp',
    characterId: 'CHAR_HAIBARA',
    characterName: charById('CHAR_HAIBARA').name,
    avatarUrl: charById('CHAR_HAIBARA').avatarUrl,
    casesSolvedCount: 8,
    totalCoinsEarned: 1290,
    updatedAt: '2026-12-06T09:50:00Z',
  },
  {
    id: 'NPC_CONAN_06',
    username: 'Thám Tử Kính Trắng',
    rankTitle: 'Thám Tử Cao Cấp',
    characterId: 'CHAR_CONAN',
    characterName: charById('CHAR_CONAN').name,
    avatarUrl: charById('CHAR_CONAN').avatarUrl,
    casesSolvedCount: 6,
    totalCoinsEarned: 980,
    updatedAt: '2026-12-05T19:30:00Z',
  },
  {
    id: 'NPC_KOGORO_07',
    username: 'Mori Ngủ Gật',
    rankTitle: 'Thám Tử Cao Cấp',
    characterId: 'CHAR_KOGORO',
    characterName: charById('CHAR_KOGORO').name,
    avatarUrl: charById('CHAR_KOGORO').avatarUrl,
    casesSolvedCount: 5,
    totalCoinsEarned: 820,
    updatedAt: '2026-12-05T15:10:00Z',
  },
  {
    id: 'NPC_SHINICHI_08',
    username: 'Ran Karate Beika',
    rankTitle: 'Thám Tử Chính Thức',
    characterId: 'CHAR_CONAN',
    characterName: charById('CHAR_CONAN').name,
    avatarUrl: charById('CHAR_CONAN').avatarUrl,
    casesSolvedCount: 3,
    totalCoinsEarned: 560,
    updatedAt: '2026-12-04T21:00:00Z',
  },
  {
    id: 'NPC_HEIJI_09',
    username: 'Kazuha Kyoto',
    rankTitle: 'Thám Tử Chính Thức',
    characterId: 'CHAR_HEIJI',
    characterName: charById('CHAR_HEIJI').name,
    avatarUrl: charById('CHAR_HEIJI').avatarUrl,
    casesSolvedCount: 2,
    totalCoinsEarned: 440,
    updatedAt: '2026-12-04T10:15:00Z',
  },
  {
    id: 'NPC_HAIBARA_10',
    username: 'Thanh Tra Sato',
    rankTitle: 'Thám Tử Tập Sự',
    characterId: 'CHAR_HAIBARA',
    characterName: charById('CHAR_HAIBARA').name,
    avatarUrl: charById('CHAR_HAIBARA').avatarUrl,
    casesSolvedCount: 1,
    totalCoinsEarned: 320,
    updatedAt: '2026-12-03T16:45:00Z',
  },
];

export function sortLeaderboardEntries(entries: LeaderboardEntry[]): LeaderboardEntry[] {
  return [...entries].sort((a, b) => {
    if (b.casesSolvedCount !== a.casesSolvedCount) {
      return b.casesSolvedCount - a.casesSolvedCount;
    }
    if (b.totalCoinsEarned !== a.totalCoinsEarned) {
      return b.totalCoinsEarned - a.totalCoinsEarned;
    }
    if (a.isCurrentUser && !b.isCurrentUser) return -1;
    if (!a.isCurrentUser && b.isCurrentUser) return 1;
    return a.username.localeCompare(b.username, 'vi');
  });
}

function hydrateEntryAvatar(entry: LeaderboardEntry): LeaderboardEntry {
  const matchedChar = charById(entry.characterId);
  const isBrokenLegacyUrl = Boolean(entry.avatarUrl && entry.avatarUrl.includes('images.unsplash.com'));
  return {
    ...entry,
    characterName: entry.characterName || matchedChar.name,
    avatarUrl: !entry.avatarUrl || isBrokenLegacyUrl ? matchedChar.avatarUrl : entry.avatarUrl,
  };
}

export function loadServerLeaderboard(): LeaderboardEntry[] {
  try {
    const raw = localStorage.getItem(LEADERBOARD_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed) && parsed.length > 0) {
        const sanitized = parsed
          .filter((item): item is LeaderboardEntry => Boolean(item && typeof item.id === 'string' && typeof item.username === 'string'))
          .map(hydrateEntryAvatar);
        if (sanitized.length > 0) {
          return sortLeaderboardEntries(sanitized);
        }
      }
    }
  } catch {
    // Fallback to fresh seed data if storage is corrupted
  }

  const seeded = sortLeaderboardEntries(SEED_DETECTIVES.map(hydrateEntryAvatar));
  try {
    localStorage.setItem(LEADERBOARD_STORAGE_KEY, JSON.stringify(seeded));
  } catch {
    // Ignore storage quota errors
  }
  return seeded;
}

export function syncPlayerToServerLeaderboard(
  profile: Partial<UserProfile>,
  character: DetectiveCharacter
): LeaderboardEntry[] {
  const existing = loadServerLeaderboard();
  const isLegacyUnsplash = Boolean(profile.avatarUrl && profile.avatarUrl.includes('images.unsplash.com'));

  const playerEntry: LeaderboardEntry = {
    id: CURRENT_PLAYER_LEADERBOARD_ID,
    username: (profile.username || 'Thám Tử Beika').trim() || 'Thám Tử Beika',
    rankTitle: profile.rankTitle || 'Thám Tử Tập Sự',
    characterId: character.id,
    characterName: character.name,
    avatarUrl: !profile.avatarUrl || isLegacyUnsplash ? character.avatarUrl : profile.avatarUrl,
    casesSolvedCount: Math.max(0, Number(profile.casesSolvedCount) || 0),
    totalCoinsEarned: Math.max(0, Number(profile.totalCoinsEarned) || 0),
    updatedAt: new Date().toISOString(),
    isCurrentUser: true,
  };

  const merged: LeaderboardEntry[] = existing
    .filter((entry) => entry.id !== CURRENT_PLAYER_LEADERBOARD_ID)
    .map((entry): LeaderboardEntry => ({ ...entry, isCurrentUser: false }));
  merged.push(playerEntry);

  const sorted = sortLeaderboardEntries(merged);
  try {
    localStorage.setItem(LEADERBOARD_STORAGE_KEY, JSON.stringify(sorted));
  } catch {
    // Ignore storage quota errors
  }
  return sorted;
}
