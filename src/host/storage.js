import { SAVE_KEY } from './studio.js'
import { validateBackup } from './backup.js'

export const RECOVERED = SAVE_KEY + '/recovered'
export const PREVIOUS = SAVE_KEY + '/previous'

// Compare the exact bytes last read before changing a shared browser save.
// A hidden tab can receive pagehide long after another tab has taken payment.
export class SalonSaves {
  constructor(storage) {
    this.storage = storage
    this.last = null
    this.ok = false
    this.message = ''
  }
  read(module) {
    const validate = (raw) => validateBackup({ game: 'Velour', studio: JSON.parse(raw), photos: [] }, module)
    const previous = this.storage
    this.last = previous.getItem(SAVE_KEY)
    if (this.last === null) {
      this.ok = true
      return null
    }
    try {
      const record = validate(this.last)
      this.ok = true
      return record
    } catch {
      // Preserve the unreadable bytes before attempting recovery. If storage
      // is full the session stays in memory and the original stays untouched.
      previous.setItem(RECOVERED, this.last)
      const old = previous.getItem(PREVIOUS)
      if (old) {
        try {
          const record = validate(old)
          this.message = 'Recovered the previous autosave. The unreadable copy was kept.'
          this.ok = true
          this.skipRotation = true
          return record
        } catch {}
      }
      this.message = 'The salon save could not be read. Import a backup in Settings.'
      return null
    }
  }
  write(data, replace = false) {
    if (!this.ok && !replace) throw Error(this.message || 'Storage unavailable.')
    if (!replace && this.last !== this.storage.getItem(SAVE_KEY)) {
      this.message = 'Another session changed this salon in another tab. Reload or export your copy.'
      throw Error(this.message)
    }
    const next = JSON.stringify(data)
    if (next === this.last && !replace) return
    if (!this.skipRotation && this.last !== null && this.ok) {
      try {
        this.storage.setItem(PREVIOUS, this.last)
      } catch {
        // A backup copy is optional when the device is low on space.
        this.storage.removeItem(PREVIOUS)
      }
    }
    try {
      this.storage.setItem(SAVE_KEY, next)
    } catch (err) {
      if (err.name !== 'QuotaExceededError' || this.skipRotation) throw err
      this.storage.removeItem(PREVIOUS)
      this.storage.setItem(SAVE_KEY, next)
    }
    this.ok = true
    this.skipRotation = false
    this.last = next
  }
}
