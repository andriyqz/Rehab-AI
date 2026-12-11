import type { ErrorSegment } from '../api/comparisons'
import type { PoseTrack } from '../api/sessions'
import { JOINT_TRIPLETS, TORSO_TILT } from './poseMapping'

export interface OverlayPoint {
  x: number
  y: number
}

export interface Rect {
  x: number
  y: number
  width: number
  height: number
}

/** Lines of the drawn skeleton, between MediaPipe landmark indices. */
export const SKELETON_BONES: readonly (readonly [number, number])[] = [
  [11, 12],
  [11, 13],
  [13, 15],
  [12, 14],
  [14, 16],
  [11, 23],
  [12, 24],
  [23, 24],
  [23, 25],
  [25, 27],
  [24, 26],
  [26, 28],
]

const TORSO_POINTS = [11, 12, 23, 24] as const
const TORSO_BONES = [
  [11, 23],
  [12, 24],
  [11, 12],
  [23, 24],
] as const

// The analysis rounds segment edges to 0.01 s and a video frame lasts ~0.033 s: without a little
// slack the first or last frame of an error would flicker.
const SEGMENT_SLACK_S = 0.04

export const OVERLAY_COLORS = {
  bone: 'rgba(255, 255, 255, 0.82)',
  boneShadow: 'rgba(16, 42, 67, 0.55)',
  point: 'rgba(255, 255, 255, 0.95)',
  joint: '#2dd4bf',
  error: '#ef4444',
  errorHalo: 'rgba(239, 68, 68, 0.35)',
} as const

export function boneKey(a: number, b: number): string {
  return a < b ? `${a}-${b}` : `${b}-${a}`
}

/** Length of the analysed video according to the track, in seconds. */
export function trackDuration(track: PoseTrack): number {
  return track.frames.length / track.fps
}

/** Index of the track frame shown at `time`, or -1 for an empty track. */
export function frameIndexAt(track: PoseTrack, time: number): number {
  if (!track.frames.length || !Number.isFinite(time)) return -1
  const index = Math.round(time * track.fps)
  return Math.min(Math.max(index, 0), track.frames.length - 1)
}

/** Visible landmarks of one frame, by landmark index, in fractions of the frame. */
export function framePoints(track: PoseTrack, index: number): Map<number, OverlayPoint> | null {
  const flat = index >= 0 ? track.frames[index] : null
  if (!flat) return null
  const points = new Map<number, OverlayPoint>()
  track.landmarks.forEach((landmark, position) => {
    const x = flat[position * 2]
    const y = flat[position * 2 + 1]
    if (typeof x === 'number' && typeof y === 'number') points.set(landmark, { x, y })
  })
  return points
}

/** Technique errors happening at `time`. */
export function activeErrors(errors: readonly ErrorSegment[], time: number): ErrorSegment[] {
  return errors.filter(
    (error) => time >= error.start_s - SEGMENT_SLACK_S && time <= error.end_s + SEGMENT_SLACK_S,
  )
}

/** The analysed joints' vertices: the points drawn larger than the rest of the skeleton. */
export function jointVertices(joints: readonly string[]): Set<number> {
  const vertices = new Set<number>()
  for (const joint of joints) {
    if (joint === TORSO_TILT) TORSO_POINTS.forEach((point) => vertices.add(point))
    const triplet = JOINT_TRIPLETS[joint as keyof typeof JOINT_TRIPLETS]
    if (triplet) vertices.add(triplet[1])
  }
  return vertices
}

export interface Highlight {
  points: Set<number>
  bones: Set<string>
}

/** Points and bones to paint red for joints whose deviation is beyond the tolerance. */
export function highlightFor(joints: readonly string[]): Highlight {
  const points = new Set<number>()
  const bones = new Set<string>()
  for (const joint of joints) {
    if (joint === TORSO_TILT) {
      TORSO_POINTS.forEach((point) => points.add(point))
      TORSO_BONES.forEach(([a, b]) => bones.add(boneKey(a, b)))
      continue
    }
    const triplet = JOINT_TRIPLETS[joint as keyof typeof JOINT_TRIPLETS]
    if (!triplet) continue
    const [a, vertex, c] = triplet
    points.add(vertex)
    bones.add(boneKey(a, vertex))
    bones.add(boneKey(vertex, c))
  }
  return { points, bones }
}

/** Where a video with `object-fit: contain` shows its picture inside its element. */
export function videoContentRect(
  elementWidth: number,
  elementHeight: number,
  videoWidth: number,
  videoHeight: number,
): Rect {
  if (!elementWidth || !elementHeight || !videoWidth || !videoHeight) {
    return { x: 0, y: 0, width: elementWidth, height: elementHeight }
  }
  const scale = Math.min(elementWidth / videoWidth, elementHeight / videoHeight)
  const width = videoWidth * scale
  const height = videoHeight * scale
  return { x: (elementWidth - width) / 2, y: (elementHeight - height) / 2, width, height }
}

/**
 * Whether the track was taken from the picture the browser shows. A phone video whose rotation
 * was read differently would put every point in the wrong place, so it is better not drawn.
 */
export function trackFitsVideo(track: PoseTrack, videoWidth: number, videoHeight: number) {
  if (!track.width || !track.height || !videoWidth || !videoHeight) return true
  const trackRatio = track.width / track.height
  const videoRatio = videoWidth / videoHeight
  return Math.abs(Math.log(trackRatio / videoRatio)) < 0.15
}

interface DrawOptions {
  track: PoseTrack
  time: number
  rect: Rect
  /** Joints the analysis compared. */
  joints: readonly string[]
  /** Joints in an error at `time`. */
  wrongJoints: readonly string[]
  /** CSS pixels → canvas pixels. */
  pixelRatio: number
}

/** Draws the skeleton of the frame at `time`, with the joints in an error in red. */
export function drawPoseOverlay(context: CanvasRenderingContext2D, options: DrawOptions) {
  const { track, time, rect, joints, wrongJoints, pixelRatio } = options
  const points = framePoints(track, frameIndexAt(track, time))
  if (!points) return

  const highlight = highlightFor(wrongJoints)
  const vertices = jointVertices(joints)
  const size = Math.max(Math.min(rect.width, rect.height) / 120, 2.5) * pixelRatio
  const at = (point: OverlayPoint) => ({
    x: (rect.x + point.x * rect.width) * pixelRatio,
    y: (rect.y + point.y * rect.height) * pixelRatio,
  })

  context.lineCap = 'round'
  for (const [a, b] of SKELETON_BONES) {
    const from = points.get(a)
    const to = points.get(b)
    if (!from || !to) continue
    const start = at(from)
    const end = at(to)
    const wrong = highlight.bones.has(boneKey(a, b))
    // A dark outline keeps the lines readable on a light background.
    context.strokeStyle = OVERLAY_COLORS.boneShadow
    context.lineWidth = size * (wrong ? 1.9 : 1.3)
    context.beginPath()
    context.moveTo(start.x, start.y)
    context.lineTo(end.x, end.y)
    context.stroke()
    context.strokeStyle = wrong ? OVERLAY_COLORS.error : OVERLAY_COLORS.bone
    context.lineWidth = size * (wrong ? 1.3 : 0.75)
    context.stroke()
  }

  for (const [landmark, point] of points) {
    if (landmark === 0) continue // the nose only anchors the head; no dot on the face
    const { x, y } = at(point)
    const wrong = highlight.points.has(landmark)
    const analysed = vertices.has(landmark)
    if (wrong) {
      context.fillStyle = OVERLAY_COLORS.errorHalo
      context.beginPath()
      context.arc(x, y, size * 3.2, 0, Math.PI * 2)
      context.fill()
    }
    context.fillStyle = wrong
      ? OVERLAY_COLORS.error
      : analysed
        ? OVERLAY_COLORS.joint
        : OVERLAY_COLORS.point
    context.strokeStyle = OVERLAY_COLORS.boneShadow
    context.lineWidth = size * 0.45
    context.beginPath()
    context.arc(x, y, size * (wrong ? 1.8 : analysed ? 1.4 : 1), 0, Math.PI * 2)
    context.fill()
    context.stroke()
  }
}
