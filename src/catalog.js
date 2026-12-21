// Values are in kobo. The server imports its own copy and ignores client prices.
export const unitPrice = 750000
export const maxQuantity = 8
export const outcomes = ['success', 'failed', 'pending']
export const validReference = (value) =>
  typeof value === 'string' && /^kk-[a-f0-9]{32}$/.test(value)

// Fictional language school. All fees are integer kobo.
export const courses = [
  { id: 'fr-a1', title: 'French foundations', weeks: 8, price: 8000000 },
  { id: 'es-a1', title: 'Spanish foundations', weeks: 10, price: 10000000 },
]
export function courseById(id) {
  return courses.find((course) => course.id === id)
}
