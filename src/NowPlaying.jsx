import { useEffect, useState } from 'react'
import styles from './App.module.css'
import {
  beginLogin,
  completeLoginFromRedirect,
  disconnect,
  isConnected,
  isSpotifyConfigured
} from './spotifyAuth.js'

function NowPlaying() {
  const [connected, setConnected] = useState(isConnected)
  const [loginError, setLoginError] = useState(null)

  useEffect(() => {
    if (!isSpotifyConfigured) return
    completeLoginFromRedirect().then(result => {
      if (result.completed) setConnected(true)
      if (result.error) setLoginError(result.error)
    })
  }, [])

  if (!isSpotifyConfigured) return null

  function handleDisconnect() {
    disconnect()
    setConnected(false)
  }

  return (
    <section className={styles.nowPlayingSection}>
      <h2>NOW PLAYING</h2>
      {loginError && <p className={styles.nowPlayingMessage}>{loginError}</p>}
      {connected ? (
        <>
          <p className={styles.nowPlayingMessage}>Connected to Spotify.</p>
          <button onClick={handleDisconnect} className={styles.nowPlayingLinkBtn}>
            DISCONNECT SPOTIFY
          </button>
        </>
      ) : (
        <button onClick={beginLogin} className={styles.blindBtn}>
          CONNECT SPOTIFY
        </button>
      )}
    </section>
  )
}

export default NowPlaying
