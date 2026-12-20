import { randomInt } from 'node:crypto'

/**
 * Curated word lists used to build anonymous display names for reviews and
 * replies (e.g. "Silent Sparrow", "Midnight Reader").
 *
 * The name is generated fresh for every submission and belongs to that one
 * submission only — readers are never recognised across visits or devices.
 */
const ADJECTIVES = [
  'Silent',
  'Midnight',
  'Wandering',
  'Thoughtful',
  'Curious',
  'Gentle',
  'Quiet',
  'Distant',
  'Wistful',
  'Golden',
  'Velvet',
  'Lonely',
  'Hidden',
  'Amber',
  'Twilight',
  'Restless',
  'Dreaming',
  'Starlit',
  'Mellow',
  'Autumn',
]

const NOUNS = [
  'Sparrow',
  'Reader',
  'Poet',
  'Soul',
  'Dreamer',
  'Wanderer',
  'Listener',
  'Scholar',
  'Owl',
  'Fern',
  'Willow',
  'Ember',
  'Lantern',
  'Storyteller',
  'Voyager',
  'Moth',
  'Crane',
  'Scribe',
  'Traveller',
  'Muse',
]

/**
 * Fixed display name for content written by the site owner (the author). It is
 * a reserved name — `generateReviewerName` can never produce it — so the reader
 * interface can mark author content in a distinct colour.
 */
export const AUTHOR_DISPLAY_NAME = 'Author'

/** A random two-word display name, e.g. "Thoughtful Soul". */
function generateReviewerName() {
  const adjective = ADJECTIVES[randomInt(ADJECTIVES.length)]
  const noun = NOUNS[randomInt(NOUNS.length)]
  return `${adjective} ${noun}`
}

/** The display name to store for a submission — "Author" when it is the owner's. */
export function reviewerNameFor(isAuthor) {
  return isAuthor ? AUTHOR_DISPLAY_NAME : generateReviewerName()
}
