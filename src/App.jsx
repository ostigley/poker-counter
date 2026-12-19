import { useState, useEffect } from 'react'
import styles from './App.module.css'
import { formatDollars } from './formatDollars.js'
import NowPlaying from './NowPlaying.jsx'

const BLIND_LEVELS = [
  { smallBlind: 50, bigBlind: 100 },
  { smallBlind: 100, bigBlind: 200 },
  { smallBlind: 200, bigBlind: 400 },
  { smallBlind: 300, bigBlind: 600 },
  { smallBlind: 500, bigBlind: 1000 },
  { smallBlind: 1000, bigBlind: 2000 },
  { smallBlind: 2000, bigBlind: 4000 },
  { smallBlind: 3000, bigBlind: 6000 },
  { smallBlind: 5000, bigBlind: 10000 },
  { smallBlind: 10000, bigBlind: 20000 },
  { smallBlind: 20000, bigBlind: 40000 }
]

const FINAL_LEVEL = BLIND_LEVELS.length

function clampLevel(level) {
  const wholeLevel = Math.floor(Number(level)) || 1
  return Math.max(1, Math.min(FINAL_LEVEL, wholeLevel))
}

function blindsForLevel(level) {
  return BLIND_LEVELS[clampLevel(level) - 1]
}

function App() {
  // Timer state
  const [timeRemaining, setTimeRemaining] = useState(1500) // 25 minutes in seconds
  const [timerDuration, setTimerDuration] = useState(25) // minutes
  const [isRunning, setIsRunning] = useState(false)

  // Blind state
  const [currentLevel, setCurrentLevel] = useState(1)
  const { smallBlind, bigBlind } = blindsForLevel(currentLevel)

  // Fullscreen state
  const [isFullscreen, setIsFullscreen] = useState(false)

  // Generate beep sound using Web Audio API
  function playBeep() {
    const audioContext = new (window.AudioContext || window.webkitAudioContext)()
    const oscillator = audioContext.createOscillator()
    const gainNode = audioContext.createGain()

    oscillator.connect(gainNode)
    gainNode.connect(audioContext.destination)

    oscillator.frequency.value = 800 // Hz
    oscillator.type = 'square'

    gainNode.gain.setValueAtTime(0.3, audioContext.currentTime)
    gainNode.gain.exponentialRampToValueAtTime(0.01, audioContext.currentTime + 0.5)

    oscillator.start(audioContext.currentTime)
    oscillator.stop(audioContext.currentTime + 0.5)
  }

  // Timer tick effect
  useEffect(() => {
    if (!isRunning) return

    const interval = setInterval(() => {
      setTimeRemaining(prev => {
        if (prev === 1) {
          // Timer completed - execute completion logic directly here
          playBeep()
          setCurrentLevel(prevLevel => clampLevel(prevLevel + 1))
          setIsRunning(false)
          return timerDuration * 60
        }
        return prev > 0 ? prev - 1 : 0
      })
    }, 1000)

    return () => clearInterval(interval)
  }, [isRunning, timerDuration])

  // localStorage persistence effect
  useEffect(() => {
    const state = {
      timeRemaining,
      timerDuration,
      currentLevel
    }
    localStorage.setItem('pokerTimerState', JSON.stringify(state))
  }, [timeRemaining, timerDuration, currentLevel])

  // Load from localStorage on mount
  useEffect(() => {
    const saved = localStorage.getItem('pokerTimerState')
    if (saved) {
      try {
        const state = JSON.parse(saved)
        setTimeRemaining(state.timeRemaining)
        setTimerDuration(state.timerDuration)
        setCurrentLevel(clampLevel(state.currentLevel))
      } catch (error) {
        console.warn('Error loading saved state:', error)
      }
    }
  }, [])

  // Control functions
  function handleStartPause() {
    setIsRunning(!isRunning)
  }

  function handleReset() {
    setTimeRemaining(timerDuration * 60)
    setIsRunning(false)
    setCurrentLevel(1)
    localStorage.removeItem('pokerTimerState')
  }

  function handleDurationChange(minutes) {
    const newMinutes = Math.max(1, Math.min(120, minutes)) // 1-120 minutes
    setTimerDuration(newMinutes)
    if (!isRunning) {
      setTimeRemaining(newMinutes * 60)
    }
  }

  // Manual blind adjustment functions
  function handleBlindsUp() {
    setCurrentLevel(prev => clampLevel(prev + 1))
  }

  function handleBlindsDown() {
    if (currentLevel > 1) {
      setCurrentLevel(prev => prev - 1)
    }
  }

  // Fullscreen toggle function with browser compatibility
  function toggleFullscreen() {
    if (!document.fullscreenElement &&
        !document.webkitFullscreenElement &&
        !document.mozFullScreenElement) {
      // Enter fullscreen
      const elem = document.documentElement
      if (elem.requestFullscreen) {
        elem.requestFullscreen()
      } else if (elem.webkitRequestFullscreen) {
        elem.webkitRequestFullscreen()
      } else if (elem.mozRequestFullScreen) {
        elem.mozRequestFullScreen()
      } else if (elem.msRequestFullscreen) {
        elem.msRequestFullscreen()
      }
      setIsFullscreen(true)
    } else {
      // Exit fullscreen
      if (document.exitFullscreen) {
        document.exitFullscreen()
      } else if (document.webkitExitFullscreen) {
        document.webkitExitFullscreen()
      } else if (document.mozCancelFullScreen) {
        document.mozCancelFullScreen()
      } else if (document.msExitFullscreen) {
        document.msExitFullscreen()
      }
      setIsFullscreen(false)
    }
  }

  // Listen for fullscreen changes (user pressing ESC, etc.)
  useEffect(() => {
    function handleFullscreenChange() {
      const isCurrentlyFullscreen = !!(
        document.fullscreenElement ||
        document.webkitFullscreenElement ||
        document.mozFullScreenElement ||
        document.msFullscreenElement
      )
      setIsFullscreen(isCurrentlyFullscreen)
    }

    document.addEventListener('fullscreenchange', handleFullscreenChange)
    document.addEventListener('webkitfullscreenchange', handleFullscreenChange)
    document.addEventListener('mozfullscreenchange', handleFullscreenChange)
    document.addEventListener('MSFullscreenChange', handleFullscreenChange)

    return () => {
      document.removeEventListener('fullscreenchange', handleFullscreenChange)
      document.removeEventListener('webkitfullscreenchange', handleFullscreenChange)
      document.removeEventListener('mozfullscreenchange', handleFullscreenChange)
      document.removeEventListener('MSFullscreenChange', handleFullscreenChange)
    }
  }, [])

  // Time formatter
  function formatTime(seconds) {
    const mins = Math.floor(seconds / 60)
    const secs = seconds % 60
    return `${mins}:${secs.toString().padStart(2, '0')}`
  }

  // Calculate burn percentage for joint animation
  function getBurnPercentage() {
    const totalSeconds = timerDuration * 60
    const percentage = (timeRemaining / totalSeconds) * 100
    return Math.max(0, Math.min(100, percentage))
  }

  return (
    <div className={styles.splitContainer}>
      <div className={styles.pokerPanel}>
      <div className={styles.app}>
          <header className={styles.header}>
            <h1>♠ POKER BLIND TIMER ♣</h1>
            <button
              onClick={toggleFullscreen}
              className={styles.fullscreenBtn}
              title={isFullscreen ? 'Exit fullscreen (ESC)' : 'Enter fullscreen'}
            >
              {isFullscreen ? '⊗' : '⊡'}
            </button>
          </header>

          {/* Timer Display Section */}
          <section className={styles.timerSection}>
            <div className={styles.levelDisplay}>LEVEL {currentLevel}</div>
            <div className={styles.timerDisplay}>{formatTime(timeRemaining)}</div>

            {/* Burning Joint Animation */}
            <div className={styles.jointContainer}>
              <div className={styles.joint}>
                {/* Unburned portion */}
                <div
                  className={styles.jointUnburned}
                  style={{ width: `${getBurnPercentage()}%` }}
                />
                {/* Burned portion (ash) */}
                <div
                  className={styles.jointBurned}
                  style={{ width: `${100 - getBurnPercentage()}%` }}
                />
                {/* Ember at the burning point */}
                {getBurnPercentage() > 0 && getBurnPercentage() < 100 && (
                  <div
                    className={styles.jointEmber}
                    style={{ left: `${getBurnPercentage()}%` }}
                  />
                )}
              </div>
            </div>

            <div className={styles.controls}>
              <button onClick={handleStartPause} className={styles.btn}>
                {isRunning ? 'PAUSE' : 'START'}
              </button>
              <button onClick={handleReset} className={styles.btn}>
                RESET
              </button>
            </div>

            <div className={styles.durationConfig}>
              <label>Timer Duration (minutes):</label>
              <input
                type="number"
                value={timerDuration}
                onChange={(e) => handleDurationChange(Number(e.target.value))}
                min="1"
                max="120"
                disabled={isRunning}
                className={styles.input}
              />
            </div>
          </section>

          {/* Blinds Display Section */}
          <section className={styles.blindsSection}>
            <div className={styles.blindControls}>
              <button
                onClick={handleBlindsUp}
                className={styles.blindBtn}
                disabled={currentLevel >= FINAL_LEVEL}
                title="Next blind level"
              >
                ▲ NEXT
              </button>
              <button
                onClick={handleBlindsDown}
                className={styles.blindBtn}
                disabled={currentLevel <= 1}
                title="Previous blind level"
              >
                ▼ PREV
              </button>
            </div>

            <div className={styles.blindInfo}>
              <h2>SMALL BLIND</h2>
              <div className={styles.blindAmount}>{formatDollars(smallBlind)}</div>
            </div>

            <div className={styles.blindInfo}>
              <h2>BIG BLIND</h2>
              <div className={styles.blindAmount}>{formatDollars(bigBlind)}</div>
            </div>
          </section>

          <section className={styles.levelsSection}>
            <h2>BLIND LEVELS</h2>
            <table className={styles.levelsTable}>
              <thead>
                <tr>
                  <th>LEVEL</th>
                  <th>SMALL</th>
                  <th>BIG</th>
                </tr>
              </thead>
              <tbody>
                {BLIND_LEVELS.map((blinds, index) => {
                  const level = index + 1
                  const isCurrent = level === currentLevel
                  return (
                    <tr
                      key={level}
                      className={isCurrent ? styles.currentLevelRow : undefined}
                      aria-current={isCurrent ? 'true' : undefined}
                    >
                      <td>{isCurrent ? '▶ ' : ''}{level}</td>
                      <td>{formatDollars(blinds.smallBlind)}</td>
                      <td>{formatDollars(blinds.bigBlind)}</td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </section>

          <footer className={styles.playlistFooter}>
            <a
              href={`${import.meta.env.BASE_URL}stacks/`}
              className={styles.playlistLink}
            >
              ♦ STARTING STACKS →
            </a>
          </footer>
        </div>
      </div>

      <aside className={styles.spotifyPanel}>
        <NowPlaying />
        <a
          href="https://open.spotify.com/playlist/2GfUZqd0vjXI06vYsWLRXe"
          target="_blank"
          rel="noopener noreferrer"
          className={styles.playlistLink}
        >
          ♫ OPEN POKER NIGHT PLAYLIST IN SPOTIFY →
        </a>
      </aside>
    </div>
  )
}

export default App
