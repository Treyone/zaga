// N'accepte que les mesures dans l'ordre, sans trou. L'ESP32 renvoie tout ce qui
// n'a pas été confirmé ; il indique dans chaque lot sa plus ancienne mesure non
// confirmée (firstUnacked) : ce qui précède a été confirmé ou écrasé dans son tampon.
export class SeqTracker {
  private bootId: number | null = null;
  private lastSeq = -1;

  // Nouveau démarrage de l'ESP32 : la numérotation repart de 0
  setBoot(bootId: number): void {
    if (bootId !== this.bootId) {
      this.bootId = bootId;
      this.lastSeq = -1;
    }
  }

  // false = doublon, ou trou (un message a été perdu : on attend son renvoi)
  accept(seq: number, firstUnacked: number): boolean {
    const expected = Math.max(this.lastSeq + 1, firstUnacked);
    if (seq !== expected) return false;
    this.lastSeq = seq;
    return true;
  }

  get currentBoot(): number | null {
    return this.bootId;
  }

  // Valeur à renvoyer dans l'ack (-1 = rien reçu)
  get ackSeq(): number {
    return this.lastSeq;
  }
}
