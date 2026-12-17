import { fsrs, type Card } from 'ts-fsrs'
import type { SrsCard } from '../db/types'

export const scheduler = fsrs({ enable_fuzz: true })

export function toFsrsCard(c: SrsCard): Card {
  return {
    due: new Date(c.due),
    stability: c.stability,
    difficulty: c.difficulty,
    elapsed_days: c.elapsed_days,
    scheduled_days: c.scheduled_days,
    learning_steps: c.learning_steps,
    reps: c.reps,
    lapses: c.lapses,
    state: c.state,
    last_review: c.last_review ? new Date(c.last_review) : undefined,
  }
}
