import { ApiError } from '../api/client'

/** What to tell the patient when the code from the email is not accepted. */
export function describeCodeError(error: unknown): string {
  if (error instanceof ApiError && error.status === 400) {
    const detail = error.detail ?? ''
    if (detail.startsWith('Too many')) return 'Забагато невірних спроб. Надішліть новий код.'
    if (detail.startsWith('The code has expired')) {
      return 'Код уже недійсний. Надішліть новий код.'
    }
    return 'Невірний код. Перевірте лист і спробуйте ще раз.'
  }
  if (error instanceof ApiError) return error.message
  return 'Не вдалося перевірити код. Спробуйте ще раз.'
}
