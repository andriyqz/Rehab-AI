import type { PatientSession } from './patient'
import { ApiError, apiRequest } from './client'
import { pageQuery, type Page, type PageRequestOptions } from './pagination'

/** Temporary link for playing the video a session was recorded from. */
export async function getSessionVideoUrl(sessionId: string): Promise<string> {
  const response = await apiRequest<{ url: string }>(
    `/api/v1/sessions/${encodeURIComponent(sessionId)}/video`,
  )
  return response.url
}

/**
 * Where the patient's joints are in each frame of the session video.
 * `frames[i]` is null when nobody was found in frame i; otherwise it lists x, y pairs (fractions
 * of the frame, 0..1) in the order of `landmarks`, null for a point that was not clearly visible.
 */
export interface PoseTrack {
  version: number
  fps: number
  width: number
  height: number
  landmarks: number[]
  frames: ((number | null)[] | null)[]
}

/** The joint positions of the session video, or null for a session analysed without them. */
export async function getSessionPoseTrack(sessionId: string): Promise<PoseTrack | null> {
  try {
    return await apiRequest<PoseTrack>(
      `/api/v1/sessions/${encodeURIComponent(sessionId)}/pose-track`,
    )
  } catch (reason: unknown) {
    if (reason instanceof ApiError && reason.kind === 'not-found') return null
    throw reason
  }
}

/** All sessions of one patient (visible to that patient and their therapists). */
export function listPatientSessions(
  patientId: string,
  options: PageRequestOptions = {},
): Promise<Page<PatientSession>> {
  const params = new URLSearchParams(pageQuery(options))
  params.set('patient_id', patientId)
  return apiRequest<Page<PatientSession>>(`/api/v1/sessions/?${params}`, options)
}
