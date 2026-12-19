const CLIENT_ID = '2438631fecf14e8dab9e482176d2c332'
const SCOPE = 'user-read-currently-playing'
const AUTHORIZE_URL = 'https://accounts.spotify.com/authorize'
const TOKEN_URL = 'https://accounts.spotify.com/api/token'
const TOKENS_KEY = 'pokerTimerSpotifyTokens'
const PENDING_LOGIN_KEY = 'pokerTimerSpotifyPendingLogin'
const EXPIRY_MARGIN_MS = 60 * 1000

export const isSpotifyConfigured = CLIENT_ID !== ''

export class SpotifyLoginExpiredError extends Error {}

function redirectUri() {
  return `${window.location.origin}${import.meta.env.BASE_URL}`
}

function base64Url(bytes) {
  return btoa(String.fromCharCode(...bytes))
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
    .replace(/=+$/, '')
}

function randomString(byteCount) {
  return base64Url(crypto.getRandomValues(new Uint8Array(byteCount)))
}

async function codeChallengeFor(verifier) {
  const digest = await crypto.subtle.digest(
    'SHA-256',
    new TextEncoder().encode(verifier)
  )
  return base64Url(new Uint8Array(digest))
}

function readTokens() {
  try {
    return JSON.parse(localStorage.getItem(TOKENS_KEY))
  } catch {
    return null
  }
}

function saveTokens(response, previousRefreshToken) {
  const tokens = {
    accessToken: response.access_token,
    refreshToken: response.refresh_token || previousRefreshToken,
    expiresAt: Date.now() + response.expires_in * 1000
  }
  localStorage.setItem(TOKENS_KEY, JSON.stringify(tokens))
  return tokens
}

async function requestTokens(params) {
  const response = await fetch(TOKEN_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({ client_id: CLIENT_ID, ...params })
  })
  if (response.status === 400 || response.status === 401) {
    throw new SpotifyLoginExpiredError('Spotify rejected the login')
  }
  if (!response.ok) {
    throw new Error(`Spotify token request failed (${response.status})`)
  }
  return response.json()
}

export function isConnected() {
  return Boolean(readTokens()?.refreshToken)
}

export function disconnect() {
  localStorage.removeItem(TOKENS_KEY)
}

export async function beginLogin() {
  const verifier = randomString(48)
  const state = randomString(16)
  sessionStorage.setItem(PENDING_LOGIN_KEY, JSON.stringify({ verifier, state }))

  const params = new URLSearchParams({
    client_id: CLIENT_ID,
    response_type: 'code',
    redirect_uri: redirectUri(),
    scope: SCOPE,
    state,
    code_challenge_method: 'S256',
    code_challenge: await codeChallengeFor(verifier)
  })
  window.location.assign(`${AUTHORIZE_URL}?${params}`)
}

export async function completeLoginFromRedirect() {
  const query = new URLSearchParams(window.location.search)
  const code = query.get('code')
  const error = query.get('error')
  if (!code && !error) return { completed: false }

  const pending = JSON.parse(sessionStorage.getItem(PENDING_LOGIN_KEY) || 'null')
  sessionStorage.removeItem(PENDING_LOGIN_KEY)
  window.history.replaceState(null, '', window.location.pathname)

  if (error) {
    return { completed: false, error: `Spotify login was not completed (${error}).` }
  }
  if (!pending || pending.state !== query.get('state')) {
    return { completed: false, error: 'Spotify login could not be verified. Try again.' }
  }

  try {
    const response = await requestTokens({
      grant_type: 'authorization_code',
      code,
      redirect_uri: redirectUri(),
      code_verifier: pending.verifier
    })
    saveTokens(response)
    return { completed: true }
  } catch {
    return { completed: false, error: 'Spotify login failed. Try again.' }
  }
}

export async function getAccessToken({ forceRefresh = false } = {}) {
  const tokens = readTokens()
  if (!tokens?.refreshToken) throw new SpotifyLoginExpiredError('Not connected to Spotify')

  const isFresh = tokens.expiresAt - EXPIRY_MARGIN_MS > Date.now()
  if (isFresh && !forceRefresh) return tokens.accessToken

  try {
    const response = await requestTokens({
      grant_type: 'refresh_token',
      refresh_token: tokens.refreshToken
    })
    return saveTokens(response, tokens.refreshToken).accessToken
  } catch (error) {
    if (error instanceof SpotifyLoginExpiredError) disconnect()
    throw error
  }
}
