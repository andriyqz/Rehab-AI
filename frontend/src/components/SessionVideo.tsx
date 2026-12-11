import { useCallback, useEffect, useRef, useState } from 'react'
import type { ErrorSegment } from '../api/comparisons'
import { getSessionPoseTrack, getSessionVideoUrl, type PoseTrack } from '../api/sessions'
import { getErrorMessage } from '../lib/errorMessage'
import { AnnotatedVideo } from './AnnotatedVideo'

interface SessionVideoProps {
  sessionId: string
  /** Technique errors of the session: these joints turn red while the error lasts. */
  errors?: readonly ErrorSegment[] | null
  /** Joints the analysis compared. */
  joints?: readonly string[]
  /** Open the video straight away instead of showing the button first. */
  initiallyOpen?: boolean
}

interface LoadedVideo {
  url: string
  track: PoseTrack | null
}

const NO_ERRORS: readonly ErrorSegment[] = []
const NO_JOINTS: readonly string[] = []

/** The video a session was recorded from, with the analysed joints drawn over it. */
export function SessionVideo({
  sessionId,
  errors,
  joints = NO_JOINTS,
  initiallyOpen = false,
}: SessionVideoProps) {
  const [video, setVideo] = useState<LoadedVideo | null>(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const openedOnMount = useRef(false)

  const show = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      // The joints are an extra: the video still plays if they cannot be loaded.
      const [url, track] = await Promise.all([
        getSessionVideoUrl(sessionId),
        Promise.resolve()
          .then(() => getSessionPoseTrack(sessionId))
          .catch(() => null),
      ])
      setVideo({ url, track: track ?? null })
    } catch (reason: unknown) {
      setError(getErrorMessage(reason, 'Не вдалося відкрити відео.'))
    } finally {
      setLoading(false)
    }
  }, [sessionId])

  useEffect(() => {
    if (!initiallyOpen || openedOnMount.current) return
    openedOnMount.current = true
    void show()
  }, [initiallyOpen, show])

  if (video) {
    return (
      <div className="session-video session-video--open">
        <AnnotatedVideo
          url={video.url}
          track={video.track}
          errors={errors ?? NO_ERRORS}
          joints={joints}
        />
        <button type="button" className="button button--ghost" onClick={() => setVideo(null)}>
          Сховати відео
        </button>
      </div>
    )
  }

  return (
    <div className="session-video">
      <button
        type="button"
        className="button button--ghost"
        onClick={() => void show()}
        disabled={loading}
      >
        {loading ? 'Завантажуємо…' : 'Переглянути відео з розбором помилок'}
      </button>
      {error && (
        <p className="session-video__error" role="alert">
          {error}
        </p>
      )}
    </div>
  )
}
