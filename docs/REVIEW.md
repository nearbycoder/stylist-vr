# Review of the first public release

The review compared [c4c1bb8](https://github.com/nearbycoder/stylist-vr/tree/c4c1bb8) with the project standards and game brief. References below point to that snapshot. The fixes and regression coverage are in the current tree. See [validation](VALIDATION.md) for the scope of those checks.

## Standards

**Confirmed failures**

- **Lost styles.** [tools.blood](https://github.com/nearbycoder/stylist-vr/blob/c4c1bb8/game/tools.blood#L151) multiplies length by 0.975 without enforcing the minimum required by [style.blood](https://github.com/nearbycoder/stylist-vr/blob/c4c1bb8/game/style.blood#L58). A whole-head razor pass followed by one thinning pass discarded the appointment on reload. This breaks the saved style requirement in [CONTRIBUTING.md](https://github.com/nearbycoder/stylist-vr/blob/c4c1bb8/CONTRIBUTING.md#L49). Share one minimum length constant and recover existing undersized locks.
- **Missing ledger accepted.** [backup.js](https://github.com/nearbycoder/stylist-vr/blob/c4c1bb8/src/host/backup.js#L33) calls `e.ledger(data.ledger)`. Null invokes the getter, so an import can replace the original finances with starting funds. The validator also accepted a nonexistent client in transaction history, breaking the shop. Require the full ledger and validate history references before any writes.
- **Community tool limit.** The contributor guide describes 32 tool bits. [exports.blood](https://github.com/nearbycoder/stylist-vr/blob/c4c1bb8/game/exports.blood#L296) rejects values above 16,777,215. Using a 25th tool would invalidate a saved booking. Pack the mask into two exact 16-bit words and migrate existing saves.
- **Competition pause.** [appointments.blood](https://github.com/nearbycoder/stylist-vr/blob/c4c1bb8/game/appointments.blood#L169) checks for zero work. Undoing the first stroke paused the clock indefinitely at ten seconds. Persist the start flag independently of undo history.

**Judgment call**

- **Duplicated mode routing.** [play.js](https://github.com/nearbycoder/stylist-vr/blob/c4c1bb8/src/play.js#L291) changes the URL, while the tablet and signature loading skip that step. Reload can reopen the wrong mode. Share the URL update in the booking transition.

## Spec

- **Save loss.** In the published module, applying the razor and then thinning all hair produced 0.78 mm locks. Restore failed and reload replaced the client. Clamp thinning and recover affected saves.
- **Invisible transformations earn perfect scores.** After shaving every lock to 0.8 mm in Bridal Studio, recipe 13, seed 7, following the chignon instructions earned 100/100. [Tools](https://github.com/nearbycoder/stylist-vr/blob/c4c1bb8/game/tools.blood#L196) assign the braid flag unconditionally and scoring checks only that flag. Require enough length to reach and form the requested shape.
- **Competition clock stops after undo.** After ten seconds, undoing the first stroke and advancing another 250 seconds left the clock at ten seconds, unexpired. Preserve a separate timer start flag.
- **Partial physical interaction.** [The preferred grip](https://github.com/nearbycoder/stylist-vr/blob/c4c1bb8/game/interaction.blood#L89) sets feedback word 35, which input handling ignores. Fingertip contact highlights the tablet but still requires a pinch. Add sustained lock grabs and debounced touch selection.
- **Client progression.** [Every successful visit](https://github.com/nearbycoder/stylist-vr/blob/c4c1bb8/game/business.blood#L64) increments regulars, including repeat clients. Eligibility uses appointment count alone for VIPs. Track returning individuals and make reputation affect bookings.

The standards review found five issues, with ordinary styling causing appointment loss the most severe. The spec review found five issues, with save loss the most consequential.
