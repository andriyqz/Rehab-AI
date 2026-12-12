import { act, render, renderHook, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { AppGate } from '../components/AppGate'
import { fetchPublishedVersion } from '../lib/appVersion'
import { useWakeLock } from '../lib/useWakeLock'
import { useKeepWork } from '../lib/workInProgress'

const fetchMock = vi.fn<typeof fetch>()

function publish(version: string) {
  fetchMock.mockImplementation(async () => new Response(JSON.stringify({ version })))
}

function setOnline(online: boolean) {
  vi.spyOn(navigator, 'onLine', 'get').mockReturnValue(online)
}

function Page({ working = false }: { working?: boolean }) {
  useKeepWork(working)
  return <p>Сторінка</p>
}

const comeBack = () => act(async () => void document.dispatchEvent(new Event('visibilitychange')))

beforeEach(() => {
  vi.stubGlobal('fetch', fetchMock)
  // jsdom has no modal dialogs.
  HTMLDialogElement.prototype.showModal = function () {
    this.open = true
  }
  HTMLDialogElement.prototype.close = function () {
    this.open = false
  }
  setOnline(true)
  publish('v1')
})

afterEach(() => {
  vi.unstubAllGlobals()
  fetchMock.mockReset()
})

describe('Mandatory update', () => {
  it('leaves the current version alone', async () => {
    render(
      <AppGate version="v1">
        <Page />
      </AppGate>,
    )
    await waitFor(() => expect(fetchMock).toHaveBeenCalled())
    expect(screen.getByText('Сторінка')).toBeInTheDocument()
  })

  it('replaces an old page with the update screen when the person comes back', async () => {
    render(
      <AppGate version="v1">
        <Page />
      </AppGate>,
    )
    await waitFor(() => expect(fetchMock).toHaveBeenCalled())

    publish('v2')
    await comeBack()

    expect(await screen.findByRole('heading', { name: 'Доступна нова версія' })).toBeVisible()
    expect(screen.getByRole('button', { name: 'Оновити' })).toBeInTheDocument()
    expect(screen.queryByText('Сторінка')).not.toBeInTheDocument()
  })

  it('waits for a recording to finish', async () => {
    publish('v2')
    const { rerender } = render(
      <AppGate version="v1">
        <Page working />
      </AppGate>,
    )
    await waitFor(() => expect(fetchMock).toHaveBeenCalled())
    await act(async () => undefined)
    expect(screen.getByText('Сторінка')).toBeInTheDocument()

    rerender(
      <AppGate version="v1">
        <Page />
      </AppGate>,
    )
    expect(await screen.findByRole('heading', { name: 'Доступна нова версія' })).toBeVisible()
  })

  it('does not lock people out when reloading did not bring the new version', async () => {
    window.sessionStorage.setItem('rehab-ai.update-attempt', 'v2')
    publish('v2')
    render(
      <AppGate version="v1">
        <Page />
      </AppGate>,
    )
    await waitFor(() => expect(fetchMock).toHaveBeenCalled())
    await act(async () => undefined)
    expect(screen.getByText('Сторінка')).toBeInTheDocument()
  })

  it.each([
    ['a page instead of the file', () => new Response('<!doctype html>')],
    ['an error', () => new Response('{"version":"v2"}', { status: 502 })],
    ['a wrong value', () => new Response('{"version":5}')],
  ])('ignores %s', async (_name, answer) => {
    fetchMock.mockImplementation(async () => answer())
    expect(await fetchPublishedVersion()).toBeNull()
  })
})

describe('No internet', () => {
  it('covers the page and keeps what was typed until the network is back', async () => {
    const user = userEvent.setup()
    render(
      <AppGate version="v1">
        <input aria-label="Запитання" />
      </AppGate>,
    )
    await user.type(screen.getByLabelText('Запитання'), 'Чи нормально')

    setOnline(false)
    fetchMock.mockRejectedValue(new TypeError('Failed to fetch'))
    await act(async () => void window.dispatchEvent(new Event('offline')))
    expect(await screen.findByRole('heading', { name: 'Немає інтернету' })).toBeInTheDocument()

    setOnline(true)
    publish('v1')
    await user.click(screen.getByRole('button', { name: 'Спробувати ще раз' }))
    await waitFor(() => expect(screen.queryByText('Немає інтернету')).not.toBeInTheDocument())
    expect(screen.getByLabelText('Запитання')).toHaveValue('Чи нормально')
  })

  it('does not trust the browser when the server still answers', async () => {
    setOnline(false)
    render(
      <AppGate version="v1">
        <Page />
      </AppGate>,
    )
    await waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(2))
    await act(async () => undefined)
    expect(screen.queryByText('Немає інтернету')).not.toBeInTheDocument()
  })

  it('does not interrupt a recording', async () => {
    setOnline(false)
    fetchMock.mockRejectedValue(new TypeError('Failed to fetch'))
    render(
      <AppGate version="v1">
        <Page working />
      </AppGate>,
    )
    await waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(2))
    await act(async () => undefined)
    expect(screen.queryByText('Немає інтернету')).not.toBeInTheDocument()
  })
})

describe('Screen lock', () => {
  it('keeps the screen on only while it is needed', async () => {
    const release = vi.fn(async () => undefined)
    const request = vi.fn(async () => ({ released: false, release }))
    vi.stubGlobal('navigator', { wakeLock: { request } })

    const { rerender } = renderHook(({ active }) => useWakeLock(active), {
      initialProps: { active: true },
    })
    await waitFor(() => expect(request).toHaveBeenCalledWith('screen'))
    expect(release).not.toHaveBeenCalled()

    rerender({ active: false })
    await waitFor(() => expect(release).toHaveBeenCalledTimes(1))
  })
})
