const BANNED_WORDS_EN = [
  "fuck", "shit", "ass", "bitch", "bastard", "damn", "crap", "dick",
  "piss", "slut", "whore", "nigger", "faggot", "retard", "moron",
  "idiot", "stupid", "dumb", "kill", "murder", "rape", "molest",
  "abuse", "threat", "bomb", "terror", "suicide", "die", "death threat",
  "hate", "racist", "sexist", "porn", "nude", "naked", "sex",
  "scam", "fraud", "cheat", "corrupt", "bribe", "extort",
];

const BANNED_WORDS_HI = [
  "bhosdi", "bhosdike", "madarchod", "behenchod", "chutiya", "chutiye",
  "gaandu", "gandu", "haramkhor", "harami", "haraamzada", "haramzada",
  "kamina", "kamine", "kameene", "randi", "raand", "saala", "saale",
  "sala", "sale", "suar", "kutte", "kutta", "gadha", "ullu",
  "bewakoof", "nalayak", "nikamma", "ghatiya", "tharki", "lafanga",
  "badtameez", "badmaash", "goonda", "dhamki", "maar dalunga",
  "jaan se marunga", "khatam kar dunga", "udaa dunga",
  "dhoka", "lutera", "chor", "pagal", "bakwas",
];

const ALL_BANNED = [...BANNED_WORDS_EN, ...BANNED_WORDS_HI];

export interface ProfanityResult {
  isFlagged: boolean;
  flaggedWords: string[];
  cleanedText: string;
}

export function scanForProfanity(text: string): ProfanityResult {
  const lowerText = text.toLowerCase();
  const foundWords: string[] = [];

  for (const word of ALL_BANNED) {
    const wordLower = word.toLowerCase();
    const regex = new RegExp(`\\b${wordLower.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\b`, 'gi');
    if (regex.test(lowerText)) {
      foundWords.push(word);
    }
  }

  return {
    isFlagged: foundWords.length > 0,
    flaggedWords: foundWords,
    cleanedText: text,
  };
}

export function getBannedWordsList(): string[] {
  return ALL_BANNED;
}
