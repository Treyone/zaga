import { describe, expect, it } from 'vitest';
import { SeqTracker } from '../src/seqTracker.js';

describe('SeqTracker', () => {
  it('rejette les doublons renvoyés après une coupure', () => {
    const t = new SeqTracker();
    t.setBoot(1);
    expect([0, 1, 2].map((s) => t.accept(s, 0))).toEqual([true, true, true]);
    // l'ESP32 n'a pas reçu l'ack et renvoie depuis 1
    expect([1, 2, 3].map((s) => t.accept(s, 1))).toEqual([false, false, true]);
    expect(t.ackSeq).toBe(3);
  });

  it('attend le renvoi quand un message est perdu', () => {
    const t = new SeqTracker();
    t.setBoot(1);
    t.accept(0, 0);
    t.accept(1, 0);
    // le lot 2..4 est perdu, le lot 5..6 arrive
    expect(t.accept(5, 2)).toBe(false);
    expect(t.ackSeq).toBe(1);
    // renvoi après le délai d'ack
    expect([2, 3, 4, 5].map((s) => t.accept(s, 2))).toEqual([true, true, true, true]);
  });

  it('accepte un trou quand les mesures ont été écrasées dans le tampon', () => {
    const t = new SeqTracker();
    t.setBoot(1);
    t.accept(0, 0);
    expect(t.accept(500, 500)).toBe(true);
    expect(t.ackSeq).toBe(500);
  });

  it('reprend là où en est l’ESP32 après un redémarrage du serveur', () => {
    const t = new SeqTracker();
    t.setBoot(1);
    expect(t.accept(1000, 1000)).toBe(true);
  });

  it('repart de zéro après un redémarrage de l’ESP32', () => {
    const t = new SeqTracker();
    t.setBoot(1);
    t.accept(10, 10);
    t.setBoot(2);
    expect(t.ackSeq).toBe(-1);
    expect(t.accept(0, 0)).toBe(true);
  });
});
