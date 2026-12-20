const BN_DIGITS = ['০', '১', '২', '৩', '৪', '৫', '৬', '৭', '৮', '৯']

const BN_MONTHS = [
  'জানুয়ারি',
  'ফেব্রুয়ারি',
  'মার্চ',
  'এপ্রিল',
  'মে',
  'জুন',
  'জুলাই',
  'আগস্ট',
  'সেপ্টেম্বর',
  'অক্টোবর',
  'নভেম্বর',
  'ডিসেম্বর',
]

function toDate(value) {
  if (!value) return null
  const date = value instanceof Date ? value : new Date(value)
  return Number.isNaN(date.getTime()) ? null : date
}

function toBengaliDigits(input) {
  return String(input).replace(/[0-9]/g, (digit) => BN_DIGITS[Number(digit)])
}

/** Example: "২৫ এপ্রিল, ২০২৫" */
export function formatBengaliDate(value) {
  const date = toDate(value)
  if (!date) return ''
  const day = toBengaliDigits(date.getUTCDate())
  const month = BN_MONTHS[date.getUTCMonth()]
  const year = toBengaliDigits(date.getUTCFullYear())
  return `${day} ${month}, ${year}`
}

/** Example: "Apr 25, 2025" */
export function formatEnglishDate(value) {
  const date = toDate(value)
  if (!date) return ''
  return new Intl.DateTimeFormat('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    timeZone: 'UTC',
  }).format(date)
}
