# Poker Blind Timer - Project Documentation

## Project Overview

Single-page React application for tracking poker blinds during home games. Features a configurable countdown timer that automatically moves blinds up a fixed dollar table at each level.

**Repository:** https://github.com/ostigley/poker-counter

## Tech Stack

- **Framework:** React 19.0.0
- **Build Tool:** Vite 6.0.0
- **Styling:** CSS Modules (retro terminal aesthetic)
- **Audio:** Web Audio API (square wave beep)
- **Persistence:** localStorage API
- **Package Manager:** npm

## Architecture Philosophy

**Single-Component Design:** Intentionally minimal architecture with all logic in `App.jsx` (~250 lines). This was a deliberate choice over a modular approach for simplicity and ease of maintenance for a small application.

**Few External Dependencies:** The only runtime dependency beyond React and ReactDOM is `qrcode.react`, which draws the Spotify QR code. Audio, storage and styling use browser-native APIs.

## Blind Structure

The chip set has six denominations: $50, $100, $500, $1,000, $5,000, $10,000.

Blinds follow the `BLIND_LEVELS` table in `App.jsx`. The level number is the only stored blind state. Small and big blind are derived from the level with `blindsForLevel()`.

```
Level  1:     50 / 100
Level  2:    100 / 200
Level  3:    200 / 400
Level  4:    300 / 600
Level  5:    500 / 1,000
Level  6:  1,000 / 2,000
Level  7:  2,000 / 4,000
Level  8:  3,000 / 6,000
Level  9:  5,000 / 10,000
Level 10: 10,000 / 20,000
Level 11: 20,000 / 40,000
```

The level stops at 11. `clampLevel()` keeps the level inside the table, including a level restored from localStorage.

**Why not doubling:** the denominations are not powers of two. Doubling from $50/$100 gives $800, $1,600 and $3,200, which no single chip matches.

## Starting Stacks Page

A second page at `/poker-counter/stacks/` shows the starting stack for each player. The page is a separate Vite entry, not a client-side route, so GitHub Pages serves the page with no router.

- `stacks/index.html` - page entry
- `src/stacksEntry.jsx` - React entry
- `src/Stacks.jsx` - page component, with the `STARTING_STACK` array
- `vite.config.js` - lists both pages under `build.rollupOptions.input`

The stack is $30,000 in 40 chips: 10 × $50, 10 × $100, 7 × $500, 10 × $1,000, 3 × $5,000. The $10,000 chips stay out of play at the start.

## Spotify Now Playing Panel

The timer page has two panels. The left panel holds the poker timer, the blinds and the blind levels table. The right panel shows the track playing on the host's Spotify account, with a QR code that opens the track, and the playlist link. The right panel stays in view while the left panel scrolls. Below 1000px wide, the panels stack with the poker panel first.

- `src/spotifyAuth.js` - login with Authorization Code with PKCE, token storage in localStorage, token refresh
- `src/useNowPlaying.js` - polls `GET /v1/me/player/currently-playing` every 10 seconds
- `src/NowPlaying.jsx` - the panel, the QR code and the Spotify logo

**Setup:** set `CLIENT_ID` in `src/spotifyAuth.js` to the Client ID of a Spotify developer app. The panel is hidden while `CLIENT_ID` is empty. The Client ID is public. The app uses no client secret.

**Redirect URIs registered on the Spotify app:**

```
https://ostigley.github.io/poker-counter/
http://127.0.0.1:5173/poker-counter/
```

Spotify rejects `localhost`, so the dev server binds to `127.0.0.1` (see `vite.config.js`).

**Rules from Spotify's builder guidelines that the code follows:**

- Only the `user-read-currently-playing` scope is requested
- A 403 stops the polling and shows the likely causes
- A 429 with reason `QUOTA_EXCEEDED` stops the polling; other 429s wait for `Retry-After` and give up after 3 tries
- A rejected token refresh clears the tokens and shows CONNECT SPOTIFY again
- Track data is held in memory only; localStorage holds the login tokens and nothing else
- Use only endpoints in the Personal app spec: https://developer.spotify.com/reference/web-api/open-api-schema-personal.yaml

The login shows the track of whichever account logged in. Only the app owner and up to 5 listed users can use a Personal app.

## Key Implementation Details

### Timer Logic

The timer completion logic is **inlined within the useEffect** to avoid React closure issues:

```javascript
useEffect(() => {
  if (!isRunning) return

  const interval = setInterval(() => {
    setTimeRemaining(prev => {
      if (prev === 1) {
        // Completion logic here - inline to avoid stale closures
        playBeep()
        setCurrentLevel(prevLevel => clampLevel(prevLevel + 1))
        setIsRunning(false)
        return timerDuration * 60
      }
      return prev > 0 ? prev - 1 : 0
    })
  }, 1000)

  return () => clearInterval(interval)
}, [isRunning, timerDuration]) // Critical: includes timerDuration
```

**Important:** Do NOT extract completion logic to separate function - causes stale closure bugs.

### Blind Display

Each blind panel shows the dollar amount, formatted by `formatDollars()` (for example `$1,000`). The chip colour breakdown was removed when the chip set changed to dollar denominations.

A **BLIND LEVELS** table sits under the blind panels. The table lists every entry in `BLIND_LEVELS` and highlights the row for the current level.

### React StrictMode

**REMOVED from production code.** StrictMode causes effects to run twice in development, which created duplicate intervals and caused blinds to quadruple instead of double. The timer logic requires a single interval instance.

### State Persistence

All game state persists to localStorage on every update:

```javascript
{
  timeRemaining: number,
  timerDuration: number,
  currentLevel: number
}
```

Automatically restores on page load. RESET button clears localStorage.

## File Structure

```
poker-counter/
├── .github/
│   └── workflows/
│       └── deploy.yml       # GitHub Actions deployment workflow
├── src/
│   ├── App.jsx              # Main component (~250 lines, all logic here)
│   ├── App.module.css       # Retro terminal styling
│   ├── main.jsx             # React entry (NO StrictMode wrapper)
│   └── index.css            # Global resets only
├── index.html               # Entry point
├── vite.config.js           # Vite configuration (includes GitHub Pages base path)
├── package.json             # Dependencies
├── IMPLEMENTATION_PLAN.md   # Development progress tracker
├── TESTING_CHECKLIST.md     # Manual testing guide
└── .gitignore               # Excludes node_modules, dist, .DS_Store
```

## Development Workflow

### Running Locally

```bash
npm install
npm run dev
```

Visit: http://127.0.0.1:5173/poker-counter/

### Testing

Manual testing only. Follow `TESTING_CHECKLIST.md` for comprehensive scenarios.

**Key test cases:**
- Timer accuracy over 10+ minutes
- Blind table steps at level transitions
- localStorage persistence across page refreshes
- Audio alert on timer completion (may not work until user interaction due to browser policies)
- Manual blind adjustment controls
- Dollar amounts at every level, and the stop at level 11

### Deployment

**Live URL:** https://ostigley.github.io/poker-counter/

**Automatic Deployment:**
GitHub Actions automatically builds and deploys to GitHub Pages on every push to `main` branch. The workflow:
1. Checks out code
2. Installs dependencies with `npm ci`
3. Builds production bundle with `npm run build`
4. Deploys to GitHub Pages

**Manual Deployment:**
```bash
npm run deploy
```

This builds the app and pushes to the `gh-pages` branch.

**Configuration:**
- `vite.config.js`: Sets `base: '/poker-counter/'` for correct asset paths
- `.github/workflows/deploy.yml`: GitHub Actions workflow
- GitHub repository settings: Pages must be enabled, source set to GitHub Actions

### Git Workflow

User prefers to manage commits manually. When changes are complete:
1. Stage changes: `git add <files>`
2. User will create commit with conventional commit format
3. Push to origin/main

**Conventional Commit Format:**
- `feature(scope):` for new features
- `fix(scope):` for bug fixes
- `style(scope):` for UI/styling changes

## Design Principles

### Retro Terminal Aesthetic

- Dark background (#1a1a1a)
- Bright green text (#00ff00) with glow effects
- Monospace font (Courier New)
- Blocky buttons with drop shadows
- Yellow accents for level display and dividers
- Border effects with box-shadow glows

### Responsive Design

- Wide (1000px and up): Poker panel on the left, Spotify panel on the right
- Below 1000px: Panels stacked, poker panel first
- Desktop: Side-by-side blind displays
- Tablet (<768px): Stacked blind displays
- Mobile (<480px): Full-width buttons, reduced font sizes

## Known Issues & Limitations

1. **Timer Drift:** `setInterval` can drift slightly over long periods (acceptable for poker use case)
2. **Audio Autoplay:** First beep may not play due to browser autoplay policies - requires user interaction first
3. **No Multi-Table:** Supports one game session at a time
4. **localStorage Corruption:** No validation - refresh page if state becomes corrupted

## Common Modifications

### Change Timer Default Duration

```javascript
const [timerDuration, setTimerDuration] = useState(25) // Change this value
const [timeRemaining, setTimeRemaining] = useState(1500) // And this (duration * 60)
```

### Adjust Audio Alert

Modify `playBeep()` function in `App.jsx`:
- `oscillator.frequency.value` - Change pitch (Hz)
- `oscillator.type` - Change waveform ('sine', 'square', 'sawtooth', 'triangle')
- Duration in `oscillator.stop()` call

### Change the Blind Structure

Edit the `BLIND_LEVELS` array in `App.jsx`. The final level and the button limits follow the array length.

## Critical Bugs Fixed

### Blinds Quadrupling Bug (Fixed)

**Symptom:** Blinds increased 4× instead of 2× (1→4→16 instead of 1→2→4)

**Root Cause:** React StrictMode running effects twice + stale closure in timer completion handler

**Solution:**
- Removed StrictMode from `main.jsx`
- Inlined completion logic within useEffect
- Added `timerDuration` to dependency array
- Changed to exact match: `if (prev === 1)`
- Used functional setState throughout

## Future Enhancement Ideas

(Not implemented, but potential features to consider)

- Customizable blind structure (small/big blind ratios)
- Break timer mode
- Sound on/off toggle
- Multiple timer presets
- Chip stack calculator
- Dark/light theme toggle
- Ante support
- Tournament payout calculator

## Browser Compatibility

Tested and working on:
- Chrome/Edge (Chromium)
- Firefox
- Safari (macOS)

**Required APIs:**
- Web Audio API (audio alerts)
- localStorage (persistence)
- CSS Grid (layout)
- ES6+ JavaScript (React 19 requirement)

## Questions or Issues?

Refer to:
- `TESTING_CHECKLIST.md` - Complete manual testing scenarios
- `IMPLEMENTATION_PLAN.md` - Original development phases
- Git commit history - Detailed change log with explanations
