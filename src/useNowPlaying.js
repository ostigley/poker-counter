import { useEffect, useState } from 'react'
import { getAccessToken, SpotifyLoginExpiredError } from './spotifyAuth.js'

const CURRENTLY_PLAYING_URL = 'https://api.spotify.com/v1/me/player/currently-playing'
const POLL_INTERVAL_MS = 10 * 1000
const MAX_RATE_LIMIT_RETRIES = 3
const DEFAULT_RETRY_AFTER_SECONDS = 30
const NOTHING_PLAYING = { track: null, message: null }

const FORBIDDEN_MESSAGE =
  'Spotify refused the request. Likely causes: this account is not on the ' +
  "app's user list, the app owner does not have Premium, or the permission " +
  'is missing. Reload the page to try again.'
const QUOTA_MESSAGE =
  'Spotify request quota is used up. Reload the page later to try again.'
const RATE_LIMIT_MESSAGE =
  'Spotify is limiting requests. Reload the page later to try again.'

function trackFrom(body) {
  if (body?.currently_playing_type !== 'track' || !body.item) return null
  return {
    name: body.item.name,
    artists: body.item.artists.map(artist => artist.name).join(', '),
    url: body.item.external_urls.spotify,
    isPlaying: body.is_playing
  }
}

async function fetchCurrentlyPlaying({ forceRefresh }) {
  const accessToken = await getAccessToken({ forceRefresh })
  return fetch(CURRENTLY_PLAYING_URL, {
    headers: { Authorization: `Bearer ${accessToken}` }
  })
}

async function rateLimitReason(response) {
  try {
    const body = await response.json()
    return body?.reason ?? body?.error?.reason ?? null
  } catch {
    return null
  }
}

export function useNowPlaying(connected, onLoginExpired) {
  const [nowPlaying, setNowPlaying] = useState(NOTHING_PLAYING)

  useEffect(() => {
    if (!connected) {
      setNowPlaying(NOTHING_PLAYING)
      return
    }

    let cancelled = false
    let stopped = false
    let inFlight = false
    let timer = null
    let rateLimitRetries = 0

    function pollAgainIn(milliseconds) {
      clearTimeout(timer)
      timer = setTimeout(poll, milliseconds)
    }

    function stopWith(message) {
      stopped = true
      setNowPlaying({ track: null, message })
    }

    async function handleRateLimit(response) {
      const reason = await rateLimitReason(response)
      if (cancelled) return
      if (reason === 'QUOTA_EXCEEDED') {
        stopWith(QUOTA_MESSAGE)
        return
      }
      if (rateLimitRetries >= MAX_RATE_LIMIT_RETRIES) {
        stopWith(RATE_LIMIT_MESSAGE)
        return
      }
      rateLimitRetries += 1
      const retryAfterSeconds =
        Number(response.headers.get('Retry-After')) || DEFAULT_RETRY_AFTER_SECONDS
      pollAgainIn(retryAfterSeconds * 1000)
    }

    async function poll() {
      if (cancelled || stopped || inFlight || document.hidden) return
      inFlight = true
      try {
        let response = await fetchCurrentlyPlaying({ forceRefresh: false })
        if (response.status === 401) {
          response = await fetchCurrentlyPlaying({ forceRefresh: true })
        }
        if (cancelled) return

        if (response.status === 200) {
          const track = trackFrom(await response.json())
          if (cancelled) return
          rateLimitRetries = 0
          setNowPlaying({ track, message: null })
          pollAgainIn(POLL_INTERVAL_MS)
        } else if (response.status === 204) {
          rateLimitRetries = 0
          setNowPlaying(NOTHING_PLAYING)
          pollAgainIn(POLL_INTERVAL_MS)
        } else if (response.status === 401) {
          onLoginExpired()
        } else if (response.status === 403) {
          stopWith(FORBIDDEN_MESSAGE)
        } else if (response.status === 429) {
          await handleRateLimit(response)
        } else {
          setNowPlaying({
            track: null,
            message: `Spotify returned an error (${response.status}). Trying again.`
          })
          pollAgainIn(POLL_INTERVAL_MS)
        }
      } catch (error) {
        if (cancelled) return
        if (error instanceof SpotifyLoginExpiredError) {
          onLoginExpired()
        } else {
          setNowPlaying({ track: null, message: 'Could not reach Spotify. Trying again.' })
          pollAgainIn(POLL_INTERVAL_MS)
        }
      } finally {
        inFlight = false
      }
    }

    function handleVisibilityChange() {
      if (!document.hidden) poll()
    }

    document.addEventListener('visibilitychange', handleVisibilityChange)
    poll()

    return () => {
      cancelled = true
      clearTimeout(timer)
      document.removeEventListener('visibilitychange', handleVisibilityChange)
    }
  }, [connected, onLoginExpired])

  return nowPlaying
}
