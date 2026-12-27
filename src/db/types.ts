// Data model. All timestamps are epoch milliseconds so records survive JSON
// export/import unchanged.

export interface Example {
  zh: string
  pinyin?: string
  vi?: string
  en?: string
  /** "claude" when the Vietnamese was machine-written rather than from Tatoeba. */
  viBy?: 'claude'
  /** e.g. "tatoeba:12345" or "user" — kept for attribution. */
  source?: string
}

export interface Meaning {
  vi: string
}

export interface Word {
  id: string
  hanzi: string
  /** Tone-marked pinyin, syllables separated by spaces: "hàn yǔ". */
  pinyin: string
  /** Short summary (first meanings joined with "; "); kept for search and lists. */
  meaningVi: string
  /** Separate meanings, in order. Missing on older data: derive from meaningVi. */
  meanings?: Meaning[]
  meaningEn?: string
  /** HSK 3.0 level (1–9); undefined for words outside the list. */
  hsk?: number
  /** Popularity 1–5 stars. */
  freq?: number
  tags: string[]
  examples: Example[]
  notes?: string
  /** Measure words, e.g. ["个", "位"]. */
  classifiers?: string[]
  /** Part-of-speech codes from the source list. */
  pos?: string[]
  source: 'hsk' | 'user'
  /** True once the user edits a built-in item; content updates then leave it alone. */
  edited?: boolean
  createdAt: number
  updatedAt: number
}

export type ExerciseType = 'fill' | 'order'

export interface Exercise {
  id: string
  type: ExerciseType
  /** fill: sentence with "___" for the blank. order: the correct sentence. */
  prompt: string
  /** fill: the missing text. order: the tokens in correct order. */
  answer: string | string[]
  /** fill: wrong choices shown with the answer (when missing, the app picks some). */
  options?: string[]
  vi?: string
  pinyin?: string
  hint?: string
}

export interface GrammarPoint {
  id: string
  hsk?: number
  /** Position within its level (built-in content). */
  order?: number
  title: string
  pattern: string
  explanation: string
  examples: Example[]
  exercises: Exercise[]
  tags: string[]
  source: 'builtin' | 'user'
  edited?: boolean
  createdAt: number
  updatedAt: number
}

export type ItemType = 'word' | 'grammar'

/** FSRS state (mirrors ts-fsrs Card, dates as epoch ms). */
export interface SrsCard {
  /** `${itemType}:${itemId}` (one card per item for V1). */
  id: string
  itemType: ItemType
  itemId: string
  due: number
  stability: number
  difficulty: number
  elapsed_days: number
  scheduled_days: number
  learning_steps: number
  reps: number
  lapses: number
  /** 0 New, 1 Learning, 2 Review, 3 Relearning. */
  state: number
  last_review?: number
  /** Suspended cards are never shown. */
  suspended?: boolean
}

export interface ReviewLog {
  id: string
  cardId: string
  /** 1 Again, 2 Hard, 3 Good, 4 Easy. */
  rating: number
  reviewedAt: number
  /** Study day "YYYY-MM-DD" (day starts at settings.dayStartHour). */
  day: string
  stateBefore: number
  durationMs?: number
}

export interface DailyStat {
  day: string
  reviews: number
  newCards: number
  /** Different readings finished that day; each counts READING_POINTS toward the goal. */
  readings?: number
  /** Different listening / fill-in lessons finished that day; each counts READING_POINTS too. */
  drills?: number
  /** True when the daily goal was met or a freeze covered the day. */
  goalMet: boolean
  frozen?: boolean
}

export interface ReadingLine {
  zh: string
  pinyin?: string
  vi?: string
  /** Dialogue lines: who is speaking. */
  speaker?: string
  speakerPinyin?: string
}

export interface ReadingQuestion {
  type: 'mc' | 'tf'
  zh: string
  vi?: string
  /** mc only. */
  options?: string[]
  /** mc: index of the right option. tf: whether the statement is true. */
  answer: number | boolean
}

export interface Reading {
  id: string
  hsk?: number
  /** Position within its level (built-in content). */
  order?: number
  /** Chinese title. */
  title: string
  /** Vietnamese topic name. */
  topic: string
  lines: ReadingLine[]
  questions: ReadingQuestion[]
  /** Words worth knowing, by hanzi. */
  keyWords: string[]
  /** Grammar point ids used in the text. */
  grammar: string[]
  tags: string[]
  source: 'builtin' | 'user'
  edited?: boolean
  createdAt: number
  updatedAt: number
}

/** One finished attempt at a reading's questions. */
export interface ReadingResult {
  id: string
  readingId: string
  /** Study day "YYYY-MM-DD". */
  day: string
  doneAt: number
  correct: number
  total: number
}

export interface Settings {
  newPerDay: number
  /** New grammar points introduced per day (they share the review limit with words). */
  grammarNewPerDay: number
  reviewsPerDay: number
  dailyGoal: number
  dayStartHour: number
  backupReminderDays: number
  lastBackupAt?: number
  /** Last time the reminder was dismissed. */
  backupReminderSnoozedAt?: number
  typingAnswer: boolean
  /** Version of the built-in HSK content last loaded into the database. */
  contentVersion?: number
}

export const DEFAULT_SETTINGS: Settings = {
  newPerDay: 10,
  grammarNewPerDay: 2,
  reviewsPerDay: 100,
  dailyGoal: 20,
  dayStartHour: 6,
  backupReminderDays: 7,
  typingAnswer: false,
}

export interface SettingRow {
  key: keyof Settings
  value: unknown
}

/** Automatic snapshot taken before an import overwrites anything. */
export interface Snapshot {
  id?: number
  createdAt: number
  reason: string
  data: BackupFile
}

export type DrillKind = 'listen' | 'cloze'
/** Lessons whose results share the drillResults table. */
export type LessonKind = DrillKind | 'story'

/** One dictation sentence: hear it, type it. */
export interface ListenItem {
  zh: string
  pinyin: string
  vi: string
  speaker?: string
}

/** One sentence with a missing word to type. */
export interface ClozeItem {
  before: string
  answer: string
  after: string
  pinyin: string
  answerPinyin: string
  vi: string
}

/** Built-in listening or fill-in lesson (loaded from public/data, not stored). */
export interface Drill {
  id: string
  kind: DrillKind
  hsk: number
  order: number
  title: string
  topic: string
  items: (ListenItem | ClozeItem)[]
  /** Without it the phone's voice reads the lesson. Sentences are numbered from 1. */
  audio?: LessonAudio
}

export interface SpeakLine {
  zh: string
  pinyin: string
  vi: string
}

/** How to use one word in a sentence (loaded from public/data, not stored). */
export interface WordPattern {
  pattern: string
  note: string
  example: SpeakLine
}

/** Topic lesson: conversations, words and grammar (loaded from public/data, not stored). */
export interface SpeakLesson {
  id: string
  title: string
  topic: string
  /** roles[0] is the learner's side. */
  conversations: { title: string; roles: { zh: string; vi: string }[]; lines: (SpeakLine & { role: number })[] }[]
  words: { hanzi: string; pinyin: string; vi: string; example: SpeakLine; /** Set when it is a built-in word. */ wordId?: string }[]
  grammar: { pattern: string; meaning: string; note: string; examples: SpeakLine[] }[]
  /** Reads speakTexts() in order. */
  audio?: LessonAudio
}

/** `stt` is the number of the sentence in Andy's sheet; it ties the recordings to it. */
export interface StoryLine extends SpeakLine { stt: number }

/** One recorded voice of a story or lesson, with [start, end] of each sentence in seconds, by `stt`. */
export interface StoryVoice {
  file: string
  times: Record<number, [number, number]>
}

/** A lesson's recording, sentences numbered from 1. */
export interface LessonAudio { female: StoryVoice }

/** Long listening text with its grammar and key words (loaded from public/data, not stored). */
export interface Story {
  id: string
  /** Chinese title. */
  title: string
  /** Vietnamese title; the parts of one story share it. */
  topic: string
  part?: number
  hsk: number
  sections: { title: string; lines: StoryLine[] }[]
  /** Without it the phone's voice reads the story. */
  audio?: { female: StoryVoice; male: StoryVoice }
  /** `id` is the app's grammar point; the rest is how this story uses it. */
  grammar: { id: string; pattern: string; meaning: string; example: SpeakLine }[]
  /** `wordId` when it is a built-in word, `line` where the story first uses it. */
  words: { hanzi: string; pinyin: string; vi: string; wordId?: string; line?: number }[]
}

export interface DrillResult {
  id: string
  drillId: string
  kind: LessonKind
  day: string
  doneAt: number
  correct: number
  total: number
  /** Item indexes still to practise; shrinks when "only the wrong ones" is redone. */
  missed?: number[]
}

export type BookmarkType = 'word' | 'grammar' | 'reading' | 'speak' | LessonKind

/** A saved word or lesson. Removed ones stay with on = false so other devices learn about it. */
export interface Bookmark {
  /** `${type}:${itemId}` */
  id: string
  type: BookmarkType
  itemId: string
  on: boolean
  updatedAt: number
}

export const BACKUP_APP = 'hoc-tieng-trung'
export const BACKUP_VERSION = 1

export interface BackupTables {
  words: Word[]
  grammar: GrammarPoint[]
  cards: SrsCard[]
  reviewLogs: ReviewLog[]
  dailyStats: DailyStat[]
  settings: SettingRow[]
  readings: Reading[]
  readingResults: ReadingResult[]
  drillResults: DrillResult[]
  bookmarks: Bookmark[]
}

export interface BackupFile {
  app: typeof BACKUP_APP
  version: number
  exportedAt: number
  tables: BackupTables
}
