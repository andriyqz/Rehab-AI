import { act, render, screen } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { AppGate } from '../components/AppGate'
import { DownloadPage } from '../pages/DownloadPage'

const APK = 'https://github.com/andriyqz/Rehab-AI/releases/latest/download/airehab.apk'

const openFrom = (search: string) => window.history.replaceState(null, '', `/${search}`)

beforeEach(() => {
  window.sessionStorage.clear()
  vi.stubGlobal(
    'fetch',
    vi.fn(async () => new Response('{"version":"v1"}')),
  )
})

afterEach(() => {
  openFrom('')
  vi.unstubAllGlobals()
})

async function renderGate() {
  const view = render(
    <AppGate version="v1" minAndroidVersion={2}>
      <p>Сторінка</p>
    </AppGate>,
  )
  await act(async () => undefined)
  return view
}

describe('The oldest Android app that is let in', () => {
  it('asks to install the new one, even after the address has changed', async () => {
    openFrom('?android=1')
    const first = await renderGate()
    first.unmount()
    openFrom('')
    await renderGate()

    expect(
      screen.getByRole('heading', { name: 'Встановіть нову версію додатка' }),
    ).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Завантажити' })).toHaveAttribute('href', APK)
    expect(screen.queryByText('Сторінка')).not.toBeInTheDocument()
  })

  it.each([
    ['a current app', '?android=2'],
    ['a browser', ''],
    ['a wrong value', '?android=1e3'],
  ])('lets %s in', async (_name, search) => {
    openFrom(search)
    await renderGate()
    expect(screen.getByText('Сторінка')).toBeInTheDocument()
  })
})

describe('The page of the phone app', () => {
  it('gives the Android file and tells what to do on an iPhone', () => {
    render(<DownloadPage />)
    expect(screen.getByRole('link', { name: 'Завантажити для Android' })).toHaveAttribute(
      'href',
      APK,
    )
    expect(screen.getByRole('heading', { name: 'iPhone' })).toBeInTheDocument()
    expect(screen.queryByRole('status')).not.toBeInTheDocument()
  })

  it('tells people who are in the app already', () => {
    window.sessionStorage.setItem('rehab-ai.android-version', '1')
    render(<DownloadPage />)
    expect(screen.getByRole('status')).toHaveTextContent('Ви вже користуєтеся додатком')
  })
})
