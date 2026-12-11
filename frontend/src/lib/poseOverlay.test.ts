import { describe, expect, it } from 'vitest'
import type { ErrorSegment } from '../api/comparisons'
import type { PoseTrack } from '../api/sessions'
import {
  activeErrors,
  boneKey,
  frameIndexAt,
  framePoints,
  highlightFor,
  jointVertices,
  trackDuration,
  trackFitsVideo,
  videoContentRect,
} from './poseOverlay'

const track: PoseTrack = {
  version: 1,
  fps: 10,
  width: 640,
  height: 480,
  landmarks: [11, 13, 15],
  frames: [[0.1, 0.2, 0.3, 0.4, null, null], null, [0.5, 0.5, 0.6, 0.6, 0.7, 0.7]],
}

const kneeError: ErrorSegment = {
  joint: 'r_knee',
  start_s: 1,
  end_s: 1.5,
  peak_deviation_deg: 18,
  direction: 'too_bent',
}

describe('pose overlay', () => {
  it('picks the frame shown at a moment of the video', () => {
    expect(trackDuration(track)).toBeCloseTo(0.3)
    expect(frameIndexAt(track, 0)).toBe(0)
    expect(frameIndexAt(track, 0.21)).toBe(2)
    expect(frameIndexAt(track, 99)).toBe(2)
    expect(frameIndexAt(track, -1)).toBe(0)
    expect(frameIndexAt({ ...track, frames: [] }, 0)).toBe(-1)
  })

  it('reads only the visible points of a frame', () => {
    const points = framePoints(track, 0)

    expect(points?.get(11)).toEqual({ x: 0.1, y: 0.2 })
    expect(points?.get(13)).toEqual({ x: 0.3, y: 0.4 })
    expect(points?.has(15)).toBe(false)
    expect(framePoints(track, 1)).toBeNull()
  })

  it('finds the errors happening at a moment, with a frame of slack at the edges', () => {
    expect(activeErrors([kneeError], 0.5)).toEqual([])
    expect(activeErrors([kneeError], 0.98)).toEqual([kneeError])
    expect(activeErrors([kneeError], 1.2)).toEqual([kneeError])
    expect(activeErrors([kneeError], 1.53)).toEqual([kneeError])
    expect(activeErrors([kneeError], 1.7)).toEqual([])
  })

  it('paints the joint and both bones around it red', () => {
    const highlight = highlightFor(['r_knee'])

    expect([...highlight.points]).toEqual([26])
    expect(highlight.bones).toEqual(new Set([boneKey(24, 26), boneKey(26, 28)]))
  })

  it('paints the whole torso for a torso tilt error', () => {
    const highlight = highlightFor(['torso_tilt'])

    expect(highlight.points).toEqual(new Set([11, 12, 23, 24]))
    expect(highlight.bones.has(boneKey(11, 23))).toBe(true)
    expect(highlight.bones.has(boneKey(12, 24))).toBe(true)
  })

  it('ignores joints it does not know', () => {
    expect(highlightFor(['nose']).points.size).toBe(0)
    expect(jointVertices(['l_elbow', 'unknown'])).toEqual(new Set([13]))
  })

  it('places the picture like object-fit: contain', () => {
    // A portrait video in a landscape box: bars on the left and right.
    expect(videoContentRect(800, 450, 1080, 1920)).toEqual({
      x: (800 - 253.125) / 2,
      y: 0,
      width: 253.125,
      height: 450,
    })
    expect(videoContentRect(800, 450, 1920, 1080)).toEqual({ x: 0, y: 0, width: 800, height: 450 })
  })

  it('does not draw a track taken from a differently rotated picture', () => {
    expect(trackFitsVideo(track, 1280, 960)).toBe(true)
    expect(trackFitsVideo(track, 480, 640)).toBe(false)
  })
})
