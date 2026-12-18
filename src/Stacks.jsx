import styles from './App.module.css'
import { formatDollars } from './formatDollars.js'

const STARTING_STACK = [
  { chipValue: 50, count: 10 },
  { chipValue: 100, count: 10 },
  { chipValue: 500, count: 7 },
  { chipValue: 1000, count: 10 },
  { chipValue: 5000, count: 3 }
]

const TOTAL_CHIPS = STARTING_STACK.reduce((sum, { count }) => sum + count, 0)
const TOTAL_VALUE = STARTING_STACK.reduce(
  (sum, { chipValue, count }) => sum + chipValue * count,
  0
)

function Stacks() {
  return (
    <div className={styles.container}>
      <div className={styles.app}>
        <header className={styles.header}>
          <h1>♠ STARTING STACKS ♣</h1>
        </header>

        <section className={styles.levelsSection}>
          <h2>EACH PLAYER GETS</h2>
          <table className={styles.levelsTable}>
            <thead>
              <tr>
                <th>CHIPS</th>
                <th>CHIP</th>
                <th>VALUE</th>
              </tr>
            </thead>
            <tbody>
              {STARTING_STACK.map(({ chipValue, count }) => (
                <tr key={chipValue}>
                  <td>{count} ×</td>
                  <td>{formatDollars(chipValue)}</td>
                  <td>{formatDollars(chipValue * count)}</td>
                </tr>
              ))}
            </tbody>
            <tfoot>
              <tr className={styles.currentLevelRow}>
                <td>{TOTAL_CHIPS} chips</td>
                <td></td>
                <td>{formatDollars(TOTAL_VALUE)}</td>
              </tr>
            </tfoot>
          </table>
        </section>

        <footer className={styles.playlistFooter}>
          <a href={import.meta.env.BASE_URL} className={styles.playlistLink}>
            ← BACK TO BLIND TIMER
          </a>
        </footer>
      </div>
    </div>
  )
}

export default Stacks
