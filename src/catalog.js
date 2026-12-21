// Values are in kobo. The server imports its own copy and ignores client prices.
export const unitPrice = 750000
export const maxQuantity = 8
export const outcomes = ['success', 'failed', 'pending']
export const validReference = (value) =>
  typeof value === 'string' && /^kk-[a-f0-9]{32}$/.test(value)
