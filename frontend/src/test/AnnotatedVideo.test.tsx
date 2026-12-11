import { fireEvent, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it } from 'vitest'
import type { ErrorSegment } from '../api/comparisons'
import { AnnotatedVideo } from '../components/AnnotatedVideo'

const errors: ErrorSegment[] = [
  { joint: 'r_knee', start_s: 2, end_s: 3, peak_deviation_deg: 21.6, direction: 'too_bent' },
]

function renderVideo() {
  render(
    <AnnotatedVideo
      url="https://storage.test/session.mp4"
      track={null}
      errors={errors}
      joints={['r_knee']}
    />,
  )
  const video = screen.getByLabelText<HTMLVideoElement>('Відео виконання з розбором помилок')
  let time = 0
  Object.defineProperty(video, 'currentTime', {
    configurable: true,
    get: () => time,
    set: (value: number) => {
      time = value
    },
  })
  Object.defineProperty(video, 'duration', { configurable: true, get: () => 10 })
  fireEvent.loadedMetadata(video)
  return video
}

describe('AnnotatedVideo', () => {
  it('names the joint in error while the error lasts', () => {
    const video = renderVideo()

    expect(screen.queryByRole('list', { name: 'Помилки в цей момент' })).not.toBeInTheDocument()

    video.currentTime = 2.5
    fireEvent.timeUpdate(video)
    expect(screen.getByRole('list', { name: 'Помилки в цей момент' })).toHaveTextContent(
      'Праве коліно: надто зігнуто (до 22°)',
    )

    video.currentTime = 5
    fireEvent.timeUpdate(video)
    expect(screen.queryByRole('list', { name: 'Помилки в цей момент' })).not.toBeInTheDocument()
  })

  it('jumps to an error from its mark on the timeline', async () => {
    const user = userEvent.setup()
    const video = renderVideo()

    const mark = screen.getByRole('button', {
      name: 'Перейти до помилки: Праве коліно, надто зігнуто, 2.0 с',
    })
    expect(mark).toHaveStyle({ left: '20%', width: '10%' })
    await user.click(mark)

    expect(video.currentTime).toBe(2)
  })

  it('says when the session has no joint positions to draw', () => {
    renderVideo()

    expect(screen.getByText(/немає розмітки суглобів/)).toBeInTheDocument()
    expect(screen.queryByLabelText('Показувати суглоби')).not.toBeInTheDocument()
  })
})
