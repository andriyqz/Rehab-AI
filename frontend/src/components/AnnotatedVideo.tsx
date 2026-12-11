import { useEffect, useId, useRef, useState } from 'react'
import type { ErrorSegment } from '../api/comparisons'
import type { PoseTrack } from '../api/sessions'
import { directionLabel, jointLabel } from '../lib/jointLabels'
import {
  activeErrors,
  drawPoseOverlay,
  trackDuration,
  trackFitsVideo,
  videoContentRect,
} from '../lib/poseOverlay'

interface AnnotatedVideoProps {
  url: string
  /** Joint positions per frame; without them the video plays with the error timeline only. */
  track: PoseTrack | null
  errors: readonly ErrorSegment[]
  /** Joints the analysis compared with the reference. */
  joints: readonly string[]
}

function errorKey(errors: readonly ErrorSegment[]): string {
  return errors.map((error) => `${error.joint}@${error.start_s}`).join('|')
}

function formatSeconds(seconds: number): string {
  return `${seconds.toFixed(1)} с`
}

/**
 * The session video with the patient's skeleton drawn over it. A joint turns red while its
 * deviation from the reference is beyond the tolerance the doctor set for the exercise.
 */
export function AnnotatedVideo({ url, track, errors, joints }: AnnotatedVideoProps) {
  const videoRef = useRef<HTMLVideoElement>(null)
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const playheadRef = useRef<HTMLSpanElement>(null)
  const shownKey = useRef('')
  const [showSkeleton, setShowSkeleton] = useState(true)
  const [current, setCurrent] = useState<ErrorSegment[]>([])
  const [mismatch, setMismatch] = useState(false)
  const [videoDuration, setVideoDuration] = useState<number | null>(null)
  const toggleId = useId()
  const duration = track ? trackDuration(track) : videoDuration
  const drawsSkeleton = track !== null && showSkeleton && !mismatch

  useEffect(() => {
    const video = videoRef.current
    const canvas = canvasRef.current
    if (!video || !canvas) return
    const context = drawsSkeleton ? canvas.getContext('2d') : null
    let animationFrame = 0

    const draw = () => {
      const time = video.currentTime
      const now = activeErrors(errors, time)
      const key = errorKey(now)
      if (key !== shownKey.current) {
        shownKey.current = key
        setCurrent(now)
      }
      if (playheadRef.current && duration) {
        const share = Math.min(Math.max(time / duration, 0), 1)
        playheadRef.current.style.left = `${share * 100}%`
      }
      if (!context || !track) return

      const width = video.clientWidth
      const height = video.clientHeight
      const ratio = window.devicePixelRatio || 1
      const canvasWidth = Math.round(width * ratio)
      const canvasHeight = Math.round(height * ratio)
      if (canvas.width !== canvasWidth || canvas.height !== canvasHeight) {
        canvas.width = canvasWidth
        canvas.height = canvasHeight
      }
      context.clearRect(0, 0, canvas.width, canvas.height)
      if (!video.videoWidth || !video.videoHeight) return
      if (!trackFitsVideo(track, video.videoWidth, video.videoHeight)) {
        setMismatch(true)
        return
      }
      drawPoseOverlay(context, {
        track,
        time,
        rect: videoContentRect(width, height, video.videoWidth, video.videoHeight),
        joints,
        wrongJoints: now.map((error) => error.joint),
        pixelRatio: ratio,
      })
    }

    const loop = () => {
      draw()
      animationFrame = window.requestAnimationFrame(loop)
    }
    const start = () => {
      window.cancelAnimationFrame(animationFrame)
      animationFrame = window.requestAnimationFrame(loop)
    }
    const stop = () => {
      window.cancelAnimationFrame(animationFrame)
      draw()
    }

    const redrawEvents = ['loadeddata', 'seeked', 'timeupdate'] as const
    video.addEventListener('play', start)
    video.addEventListener('pause', stop)
    video.addEventListener('ended', stop)
    redrawEvents.forEach((name) => video.addEventListener(name, draw))
    const resize = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(draw)
    resize?.observe(video)

    draw()
    if (!video.paused) start()

    return () => {
      window.cancelAnimationFrame(animationFrame)
      video.removeEventListener('play', start)
      video.removeEventListener('pause', stop)
      video.removeEventListener('ended', stop)
      redrawEvents.forEach((name) => video.removeEventListener(name, draw))
      resize?.disconnect()
    }
  }, [drawsSkeleton, duration, errors, joints, track])

  const readDuration = () => {
    const value = videoRef.current?.duration
    if (value !== undefined && Number.isFinite(value) && value > 0) setVideoDuration(value)
  }

  const jumpTo = (error: ErrorSegment) => {
    const video = videoRef.current
    if (!video) return
    video.currentTime = error.start_s
  }

  return (
    <div className="annotated-video">
      <div className="annotated-video__frame">
        <video
          key={url}
          ref={videoRef}
          className="annotated-video__video"
          src={url}
          controls
          playsInline
          preload="metadata"
          onLoadedMetadata={readDuration}
          onDurationChange={readDuration}
          aria-label="Відео виконання з розбором помилок"
        />
        <canvas
          ref={canvasRef}
          className="annotated-video__canvas"
          hidden={!drawsSkeleton}
          aria-hidden="true"
        />
        {current.length > 0 && (
          <ul className="annotated-video__live-errors" aria-label="Помилки в цей момент">
            {current.map((error) => (
              <li key={`${error.joint}-${error.start_s}`}>
                {jointLabel(error.joint)}: {directionLabel(error.direction)} (до{' '}
                {error.peak_deviation_deg.toFixed(0)}°)
              </li>
            ))}
          </ul>
        )}
      </div>

      {duration !== null && errors.length > 0 && (
        <div className="annotated-video__timeline">
          <span className="annotated-video__timeline-label">Моменти з помилками</span>
          <div className="annotated-video__track">
            <span ref={playheadRef} className="annotated-video__playhead" aria-hidden="true" />
            {errors.map((error, index) => {
              const left = Math.min(error.start_s / duration, 1) * 100
              const width = Math.max(((error.end_s - error.start_s) / duration) * 100, 1)
              return (
                <button
                  key={`${error.joint}-${error.start_s}-${index}`}
                  type="button"
                  className="annotated-video__marker"
                  style={{ left: `${left}%`, width: `${Math.min(width, 100 - left)}%` }}
                  title={`${jointLabel(error.joint)}: ${directionLabel(error.direction)}`}
                  aria-label={`Перейти до помилки: ${jointLabel(error.joint)}, ${directionLabel(error.direction)}, ${formatSeconds(error.start_s)}`}
                  onClick={() => jumpTo(error)}
                />
              )
            })}
          </div>
        </div>
      )}

      <div className="annotated-video__footer">
        {track && !mismatch ? (
          <>
            <label className="annotated-video__toggle" htmlFor={toggleId}>
              <input
                id={toggleId}
                type="checkbox"
                checked={showSkeleton}
                onChange={(event) => setShowSkeleton(event.currentTarget.checked)}
              />
              <span>Показувати суглоби</span>
            </label>
            <p className="annotated-video__legend">
              <span className="annotated-video__swatch annotated-video__swatch--joint" />
              суглоби, що оцінюються
              <span className="annotated-video__swatch annotated-video__swatch--error" />
              відхилення більше за допуск лікаря
            </p>
          </>
        ) : (
          <p className="annotated-video__legend">
            {mismatch
              ? 'Не вдалося точно сумістити суглоби з цим відео, тому показуємо лише моменти з помилками.'
              : 'Для цього запису немає розмітки суглобів: її зберігають для нових аналізів.'}
          </p>
        )}
      </div>
    </div>
  )
}
