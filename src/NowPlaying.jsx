import { useCallback, useEffect, useState } from 'react'
import styles from './App.module.css'
import {
  beginLogin,
  completeLoginFromRedirect,
  disconnect,
  isConnected,
  isSpotifyConfigured
} from './spotifyAuth.js'
import { useNowPlaying } from './useNowPlaying.js'

const LOGIN_EXPIRED_MESSAGE = 'The Spotify login has ended. Connect again.'

function headingFor(track) {
  if (!track) return 'SPOTIFY'
  return track.isPlaying ? 'NOW PLAYING' : 'PAUSED'
}

function NowPlaying() {
  const [connected, setConnected] = useState(isConnected)
  const [loginMessage, setLoginMessage] = useState(null)

  const handleLoginExpired = useCallback(() => {
    disconnect()
    setConnected(false)
    setLoginMessage(LOGIN_EXPIRED_MESSAGE)
  }, [])

  const { track, message } = useNowPlaying(connected, handleLoginExpired)

  useEffect(() => {
    if (!isSpotifyConfigured) return
    completeLoginFromRedirect().then(result => {
      if (result.completed) {
        setLoginMessage(null)
        setConnected(true)
      }
      if (result.error) setLoginMessage(result.error)
    })
  }, [])

  if (!isSpotifyConfigured) return null

  function handleDisconnect() {
    disconnect()
    setConnected(false)
    setLoginMessage(null)
  }

  if (!connected) {
    return (
      <section className={styles.nowPlayingSection}>
        <h2>SPOTIFY</h2>
        {loginMessage && <p className={styles.nowPlayingMessage}>{loginMessage}</p>}
        <button onClick={beginLogin} className={styles.blindBtn}>
          CONNECT SPOTIFY
        </button>
      </section>
    )
  }

  return (
    <section className={styles.nowPlayingSection}>
      <h2>{headingFor(track)}</h2>
      {track ? (
        <div className={styles.nowPlayingTrack}>
          <div className={styles.nowPlayingTrackName}>{track.name}</div>
          <div className={styles.nowPlayingArtists}>{track.artists}</div>
          <a
            href={track.url}
            target="_blank"
            rel="noopener noreferrer"
            className={styles.playlistLink}
          >
            OPEN SPOTIFY
          </a>
        </div>
      ) : (
        <p className={styles.nowPlayingMessage}>
          {message || 'Nothing is playing on Spotify.'}
        </p>
      )}
      <button onClick={handleDisconnect} className={styles.nowPlayingLinkBtn}>
        DISCONNECT SPOTIFY
      </button>
    </section>
  )
}

export default NowPlaying
