"""The HighScore trailer music engine: one composer, several cue plans (60 / 30 / 15 s, two styles).

120 BPM, so a beat is 0.5 s and a bar is 2 s: every scene cut of the storyboard lands on a beat.
All pitches are written in D major and transposed by the style ("tr").
"""
import math
import numpy as np
import synth as S
from synth import SR, n_of, pan, st

STEP = 0.125  # one sixteenth note at 120 BPM
GAP = 0.03    # a breath of near-silence right before every big hit
STEMS = ('kick', 'drums', 'snr', 'bass', 'pad', 'pluck', 'arp', 'lead', 'fx', 'tense', 'boom')

# name: (bass root, chord tones) in D major
CH = {
    'Bm': (35, (59, 62, 66)),
    'G': (31, (59, 62, 67)),
    'D': (38, (57, 62, 66)),
    'A': (33, (57, 61, 64)),
    'Em': (40, (59, 64, 67)),
}
# two-bar lead motifs: (step, length in steps, midi)
MOTIF = [
    [(0, 3, 78), (3, 3, 81), (6, 4, 83), (10, 2, 81), (12, 4, 78), (16, 3, 74), (19, 3, 76), (22, 6, 78), (28, 2, 76), (30, 2, 74)],
    [(0, 3, 81), (3, 3, 83), (6, 4, 86), (10, 2, 83), (12, 4, 81), (16, 3, 78), (19, 3, 81), (22, 6, 76), (28, 4, 73)],
    [(0, 3, 83), (3, 3, 86), (6, 4, 88), (10, 2, 86), (12, 4, 83), (16, 3, 81), (19, 3, 85), (22, 10, 88)],
]

STYLES = {
    'anthem': dict(tr=0, drums=1.0, snare=True, lead='saw', hats=1.0, pluck='saw', pad=1.0, bass_drive=1.7, seed=7),
    'pulse': dict(tr=3, drums=0.55, snare=False, lead='bell', hats=0.55, pluck='bell', pad=1.25, bass_drive=1.1, seed=19),
}


class Song:
    def __init__(self, dur, style='anthem'):
        self.dur = dur
        self.N = n_of(dur)
        self.sty = STYLES[style]
        self.tr = self.sty['tr']
        self.buf = {k: np.zeros((self.N + SR * 5, 2)) for k in STEMS}
        self.kicks = []
        self.mutes = []      # (t0, t1) windows where drums are dropped
        self.impacts = []    # times of the big hits (for the manifest and for verification)
        self.rng = S.rng(self.sty['seed'])
        self.auto = []       # (start, end, dB at start, dB at end): section level automation

    # ------------------------------------------------------------ plumbing
    def add(self, stem, x, t, g=1.0, p=0.0):
        if x.ndim == 1:
            x = pan(x, p)
        buf = self.buf[stem]
        i = n_of(t)
        if i < 0:
            x, i = x[-i:], 0
        j = min(i + len(x), len(buf))
        if j > i:
            buf[i:j] += x[:j - i] * g

    def muted(self, t):
        return any(a - 1e-6 <= t < b - 1e-6 for a, b in self.mutes)

    def chord(self, name):
        root, tones = CH[name]
        return root + self.tr, tuple(m + self.tr for m in tones)

    # --------------------------------------------------------------- drums
    def k(self, t, g=1.0, depth=0.62):
        if self.muted(t):
            return
        self.add('kick', S.kick(), t, g * self.sty['drums'])
        self.kicks.append((t, depth * min(1.0, g)))

    def sn(self, t, g=1.0):
        if self.muted(t):
            return
        d = self.sty['drums']
        if self.sty['snare']:
            self.add('snr', S.snare(), t, 0.55 * g * d)
        self.add('snr', S.clap(), t, 0.5 * g * d, 0.05)

    def hh(self, t, g=1.0, open_=False, p=0.25):
        if self.muted(t):
            return
        self.add('drums', S.hat(open_), t, 0.5 * g * self.sty['hats'], p)

    def pluck(self, midi, t, g=1.0, p=0.0, dur=0.4):
        if self.sty['pluck'] == 'bell':
            self.add('pluck', S.bell_note(midi, 0.9, 1.1, 2.0), t, g * 0.75, p)
        else:
            self.add('pluck', S.pluck_note(midi, dur), t, g, p)

    def pads(self, tones, t, d, bright, g):
        for i, m in enumerate(tones):
            self.add('pad', S.pad_note(m, round(d, 4), round(bright, 2), self.sty['seed']), t, g * self.sty['pad'])

    # ------------------------------------------------------------- one-offs
    def impact(self, t, size='big', chord='D'):
        """Cinematic hit exactly at t: sub boom + crash + a bright chord stab."""
        g = {'big': 1.0, 'mid': 0.7, 'small': 0.45}[size]
        self.add('boom', S.boom(2.6 if size == 'big' else 1.6, 61, 1.0 if size == 'big' else 0.6), t, 0.95 * g)
        self.add('fx', S.crash(2.6 if size != 'small' else 1.6), t, 0.42 * g)
        if size != 'small':
            root, tones = self.chord(chord)
            for m in tones:
                self.add('lead', S.supersaw(float(S.mtof(m + 12)), 0.9, 5, 0.01, m) * np.exp(-S.tt(n_of(0.9)) / 0.28)[:, None], t, 0.16 * g)
            self.kicks.append((t, 0.75))
            self.impacts.append(round(t, 4))

    def rise(self, t_end, dur=2.0, g=0.3):
        self.add('fx', S.riser(dur), t_end - dur - GAP, g)

    def snare_roll(self, t_end, dur=2.0, g=1.0):
        """8ths, then 16ths, then 32nds, with a crescendo, ending right before t_end."""
        times = []
        t = t_end - dur
        while t < t_end - dur / 2 - 1e-6:
            times.append(t); t += 0.25
        while t < t_end - dur / 4 - 1e-6:
            times.append(t); t += 0.125
        while t < t_end - 1e-6:
            times.append(t); t += 0.0625
        for t in times:
            x = (t - (t_end - dur)) / dur
            lvl = (0.18 + 0.6 * x ** 1.5) * g * self.sty['drums']
            self.add('snr', S.snare(21, 0.8), t, lvl * (0.9 if self.sty['snare'] else 0.0))
            self.add('snr', S.clap(), t, lvl * (0.25 if self.sty['snare'] else 0.55))
            if x > 0.5:
                self.add('drums', S.tom(45 + int(8 * x)), t, lvl * 0.35, -0.3 + 0.6 * x)

    # ------------------------------------------------------------- sections
    def sec_tense(self, s, e, rise_out=True):
        d = e - s
        n = n_of(d)
        t = S.tt(n)
        b1 = float(S.mtof(35 + self.tr))
        drone = S.supersaw(b1, d, 5, 0.006, 3) + 0.7 * S.supersaw(b1 * 2, d, 3, 0.008, 4)
        drone = S.lp(drone, 240) + 0.25 * S.lp(drone, 900) * (0.3 + 0.7 * (t / d))[:, None]
        swell = (0.45 + 0.55 * t / d) * (1 - 0.25 * np.sin(2 * np.pi * 0.5 * t))
        self.add('tense', S.fade_edges(drone * swell[:, None], 0.35, 0.02), s, 0.3)
        # the "wrong note": a flat second rubbing against the root, creeping in
        rub = S.sine(float(S.mtof(48 + self.tr)), n) * (t / d) ** 1.5 * (1 + 0.3 * np.sin(2 * np.pi * 3.1 * t))
        self.add('tense', S.fade_edges(rub, 0.3, 0.02), s, 0.1, -0.3)
        r = S.rng(self.sty['seed'] + 100)
        i = 0
        tk = s
        while tk < e - 0.05:
            x = (tk - s) / d
            click = S.hp(S.noise(n_of(0.02), 500 + i), 3000) * np.exp(-S.tt(n_of(0.02)) / 0.003)
            self.add('tense', click, tk, 0.16 + 0.2 * x, -0.6 if i % 2 else 0.6)
            if r.uniform() < 0.25 + 0.3 * x:      # nervous double
                self.add('tense', click, tk + 0.0625, 0.12, 0.6 if i % 2 else -0.6)
            if i % 8 in (0, 3):                   # heartbeat
                self.add('boom', S.kick(0.7, 0.3), tk, 0.3)
            tk += 0.25
            i += 1
        # eerie minor-second pings, one per bar
        for bi in range(int(d // 2) + 1):
            tp = s + 0.75 + 2 * bi
            if tp < e - 0.4:
                self.add('tense', S.bell_note(78 + self.tr, 1.6, 1.4), tp, 0.1, -0.4)
                self.add('tense', S.bell_note(79 + self.tr, 1.6, 1.4), tp + 0.25, 0.085, 0.4)
        # glitch stutters
        for gi in range(max(1, int(d / 1.5))):
            tg = s + 0.9 + gi * 1.5 + r.uniform(-0.2, 0.2)
            if tg < e - 0.6:
                self.add('tense', glitch(0.22, 600 + gi), tg, 0.14, r.uniform(-0.7, 0.7))
        if rise_out:
            rd = min(2.0, d)
            self.rise(e, rd, 0.34)
            self.add('fx', S.reverse_swell(min(1.2, d)), e - min(1.2, d) - GAP, 0.3)

    def sec_pulse(self, s, e, prog, build=False, level=1.0):
        d = e - s
        nb = math.ceil(d / 2 - 1e-9)
        for b in range(nb):
            t0 = s + 2 * b
            bd = min(2.0, e - t0)
            root, tones = self.chord(prog[b % len(prog)])
            x0 = (t0 - s) / d
            self.pads(tones, t0, bd, 0.55 + (0.35 * x0 if build else 0.07 * b), 0.17 * level)
            for i in range(int(round(bd / STEP))):
                t = t0 + i * STEP
                x = (t - s) / d
                last2 = build and t >= e - 2.0
                if i % 4 == 0 and not (build and t >= e - 1.0):
                    self.k(t, 0.95)
                if build:
                    self.hh(t + (0.012 if i % 2 else 0), (0.22 + 0.35 * x) * (1.0 if i % 2 == 0 else 0.55), False, 0.3 if i % 2 else -0.2)
                    arp = tones[(i * 2) % 3] + 24 if i % 3 else tones[i % 3] + 12
                    self.add('arp', S.pluck_note(arp, 0.3), t, 0.07 + 0.11 * x, 0.6 * math.sin(i * 1.3))
                elif i % 4 == 2:
                    self.hh(t, 0.75)
                if i in (4, 12) and (b >= nb / 2 or build) and not last2:
                    self.sn(t, 0.55 if not build else 0.7)
                if i % 2 == 0:
                    pat = (0, 1, 2, 1, 0, 2, 1, 2)[i // 2]
                    self.pluck(tones[pat] + 12, t, 0.27 * level, -0.35 if (i // 2) % 2 else 0.35)
                if i % 4 == 2:
                    self.add('bass', S.bass_note(root + 12, 0.22, self.sty['bass_drive']), t, 0.55 * level)
                if i == 0:
                    self.add('bass', S.bass_note(root + 12, 0.24, self.sty['bass_drive']), t, 0.4 * level)
        if build:
            self.snare_roll(e, 2.0)
            self.rise(e, 2.0, 0.36)
            self.add('fx', S.reverse_swell(1.2), e - 1.2 - GAP, 0.3)

    def sec_climax(self, s, e, prog, hits=()):
        d = e - s
        nb = math.ceil(d / 2 - 1e-9)
        for t, size in hits:
            if size == 'big':
                self.mutes.append((t - 0.5, t))
        bassp = (0, 0, 12, 0, 0, 12, 0, 12)
        for b in range(nb):
            t0 = s + 2 * b
            bd = min(2.0, e - t0)
            root, tones = self.chord(prog[b % len(prog)])
            self.pads(tones, t0, bd, 0.85, 0.16)
            self.pads((tones[0] + 12,), t0, bd, 0.9, 0.08)
            if b % 2 == 0 and b > 0:
                self.add('fx', S.crash(2.0), t0, 0.2)
            for i in range(int(round(bd / STEP))):
                t = t0 + i * STEP
                if i % 4 == 0:
                    self.k(t, 1.0)
                if i in (4, 12):
                    self.sn(t, 1.0)
                if i == 15 and b % 2 == 1:
                    self.sn(t, 0.45)
                self.hh(t + (0.014 if i % 2 else 0), (0.62, 0.24, 0.44, 0.24)[i % 4], False, 0.3 if i % 2 else -0.15)
                if i % 4 == 2:
                    self.hh(t, 0.42, True, -0.3)
                if i % 2 == 0 and not self.muted(t):
                    self.add('bass', S.bass_note(root + bassp[i // 2], 0.21, self.sty['bass_drive']), t, 0.8)
                arp = tones[(i + b) % 3] + (24 if (i // 3) % 2 else 12)
                self.add('arp', S.pluck_note(arp, 0.28), t, 0.13, 0.7 * math.sin(i * 0.9 + b))
            # lead hook
            mot = MOTIF[(b // 2) % len(MOTIF)]
            for stp, ln, m in mot:
                if stp // 16 != b % 2:
                    continue
                t = t0 + (stp % 16) * STEP
                nd = ln * STEP
                if t >= e - 0.05:
                    continue
                nd = min(nd, e - t)
                if self.sty['lead'] == 'bell':
                    self.add('lead', S.bell_note(m + self.tr, nd + 0.9, 1.8), t, 0.3)
                    self.add('lead', S.bell_note(m + self.tr - 12, nd + 0.6, 1.0, 2.0), t, 0.16)
                else:
                    self.add('lead', S.lead_note(m + self.tr, round(nd - 0.02, 4)), t, 0.36)
                    self.add('lead', S.lead_note(m + self.tr - 12, round(nd - 0.02, 4)), t, 0.14)
        for t, size in hits:
            if size == 'big':
                self.add('fx', S.reverse_swell(0.9), t - 0.9 - GAP, 0.42)
                for q, tm in enumerate((t - 0.5, t - 0.375, t - 0.25, t - 0.125)):
                    self.add('drums', S.tom(52 - 3 * q), tm, 0.5 * self.sty['drums'], -0.5 + 0.33 * q)
                self.impact(t, 'big', prog[int((t - s) // 2) % len(prog)])
                self.add('snr', S.clap(), t, 0.6 * self.sty['drums'])
            else:
                self.impact(t, 'small')
                self.add('snr', S.clap(33), t, 0.5 * self.sty['drums'], 0.2)
                self.add('fx', S.reverse_swell(0.5), t - 0.5, 0.2)

    def sec_warm(self, s, e, prog):
        d = e - s
        nb = math.ceil(d / 2 - 1e-9)
        self.add('fx', S.downlifter(1.8), s, 0.26)
        for b in range(nb):
            t0 = s + 2 * b
            bd = min(2.0, e - t0)
            root, tones = self.chord(prog[b % len(prog)])
            self.pads(tones, t0, bd, 0.4, 0.2)
            for i in range(int(round(bd / STEP))):
                t = t0 + i * STEP
                if i in (0, 10):
                    self.k(t, 0.85, 0.5)
                if i == 8:
                    self.sn(t, 0.5)
                if i % 2 == 0:
                    self.hh(t, 0.3 if i % 4 else 0.16)
                if i in (0, 8):
                    self.add('bass', S.bass_note(root + 12, 0.9, 1.1, 0.35), t, 0.6)
                if i in (0, 3, 6, 8, 11, 14):
                    k = (0, 3, 6, 8, 11, 14).index(i)
                    m = tones[(k + b) % 3] + (24 if k % 2 else 12)
                    self.pluck(m, t, 0.24, 0.45 if k % 2 else -0.45, 0.5)
                if i == 4:
                    self.add('lead', S.bell_note(tones[2] + 24, 1.4, 1.5), t, 0.13, 0.2)
                if i == 12 and b % 2 == 1:
                    self.add('lead', S.bell_note(tones[1] + 24, 1.2, 1.5), t, 0.11, -0.2)

    def sec_drive(self, s, e, prog):
        d = e - s
        nb = math.ceil(d / 2 - 1e-9)
        for b in range(nb):
            t0 = s + 2 * b
            bd = min(2.0, e - t0)
            root, tones = self.chord(prog[b % len(prog)])
            self.pads(tones, t0, bd, 0.5 + 0.35 * b / max(1, nb - 1), 0.17)
            for i in range(int(round(bd / STEP))):
                t = t0 + i * STEP
                x = (t - s) / d
                if i % 4 == 0 and t < e - 0.5 + 1e-6:
                    self.k(t, 1.0)
                if i in (4, 12) and b >= 2 and t < e - 2.0:
                    self.sn(t, 0.75)
                self.hh(t + (0.012 if i % 2 else 0), (0.42, 0.16, 0.3, 0.16)[i % 4] * (0.7 + 0.5 * x), False, 0.3 if i % 2 else -0.15)
                if i % 2 == 0:
                    self.add('bass', S.bass_note(root + (12 if i in (6, 14) else 0), 0.21, self.sty['bass_drive']), t, 0.7)
                    pat = (0, 2, 1, 2, 0, 1, 2, 1)[i // 2]
                    self.pluck(tones[pat] + 12, t, 0.2, -0.35 if (i // 2) % 2 else 0.35)
                if b >= 1:
                    arp = tones[(i + b) % 3] + (24 if (i // 2) % 2 else 12)
                    self.add('arp', S.pluck_note(arp, 0.28), t, 0.05 + 0.1 * x, 0.7 * math.sin(i * 0.9 + b))
            if b >= 2 and bd >= 1.5:
                m = tones[2] + 24
                if self.sty['lead'] == 'bell':
                    self.add('lead', S.bell_note(m, 2.2, 1.6), t0, 0.22)
                else:
                    self.add('lead', S.lead_note(m, 1.5), t0, 0.2)
        self.snare_roll(e, 2.0, 0.85)
        self.rise(e, 2.0, 0.34)
        self.add('fx', S.reverse_swell(1.2), e - 1.2 - GAP, 0.3)

    def sec_final(self, s, e, chord='D'):
        d = e - s
        self.impact(s, 'big', chord)
        root, tones = self.chord(chord)
        n = n_of(d)
        t = S.tt(n)
        # sustained chord with a gentle eighth-note pulse
        pulse = 1 - 0.22 * (0.5 - 0.5 * np.cos(2 * np.pi * 4 * t))
        acc = np.zeros((n_of(d + 0.35), 2))
        for m in tones + (tones[0] + 12, tones[1] + 12):
            x = S.pad_note(m, round(d, 4), 0.75, self.sty['seed'] + 5)
            acc[:len(x)] += x
        acc[:n] *= pulse[:, None]
        self.add('pad', acc, s, 0.17 * self.sty['pad'])
        # shimmer: high octave, slowly breathing, wide
        for j, m in enumerate((tones[0] + 24, tones[2] + 24, tones[1] + 36)):
            x = S.hp(S.supersaw(float(S.mtof(m)), d, 5, 0.012, 40 + j), 1500)
            lfo = 0.55 + 0.45 * np.sin(2 * np.pi * (0.35 + 0.11 * j) * t + j)
            self.add('pad', S.fade_edges(x * lfo[:, None], 0.5, 0.5), s, 0.035)
        self.add('bass', S.bass_note(root + 12, min(d, 3.5), 1.0, 0.3) * np.exp(-S.tt(n_of(min(d, 3.5))) / 1.4), s, 0.6)
        # rising bell arpeggio, fading
        seq = (tones[1] + 12, tones[2] + 12, tones[0] + 24, tones[1] + 24, tones[2] + 24, tones[0] + 36)
        for i, m in enumerate(seq):
            tb = s + 0.5 + i * 0.5
            if tb < e - 2.2:
                self.add('lead', S.bell_note(m, 2.0, 1.4), tb, 0.2 * (1 - i / 9), 0.5 * (-1) ** i)
        # soft heartbeat for two bars
        for i in range(1, 8):
            tk = s + i * 0.5
            if tk < e - 3.0:
                self.add('kick', S.kick(0.8), tk, 0.42 * (1 - i / 9) * self.sty['drums'])
                self.kicks.append((tk, 0.25))

    # ------------------------------------------------------------- mixdown
    def sidechain(self, depth_scale):
        g = np.ones(len(self.buf['pad']))
        ln = n_of(0.27)
        x = np.linspace(0, 1, ln)
        for t, depth in self.kicks:
            i = n_of(t)
            if i >= len(g):
                continue
            c = 1 - depth * depth_scale * (1 - x) ** 1.7
            j = min(i + ln, len(g))
            g[i:j] = np.minimum(g[i:j], c[:j - i])
        return g[:, None]

    def auto_gain(self, n):
        if not self.auto:
            return np.ones(n)
        pts_t, pts_v = [], []
        for a, b, d0, d1 in self.auto:
            pts_t += [a, b - GAP]
            pts_v += [d0, d1]
        t = np.arange(n) / SR
        return 10 ** (np.interp(t, pts_t, pts_v) / 20)

    def mix(self):
        b = self.buf
        sc_hard, sc_soft = self.sidechain(1.0), self.sidechain(0.45)
        pad = b['pad'] * sc_hard
        bass = S.lp(b['bass'], 6000) * sc_hard
        bass = np.stack([bass.mean(axis=1)] * 2, axis=1)           # mono bass
        pluck = b['pluck'] * sc_soft
        arp = S.hp(b['arp'], 300) * sc_soft
        lead = b['lead']
        kick = np.stack([b['kick'].mean(axis=1)] * 2, axis=1)
        boom = np.stack([b['boom'].mean(axis=1)] * 2, axis=1)
        drums = S.hp(b['drums'], 250)
        snr = b['snr']
        fx = b['fx']
        tense = b['tense']
        delay = S.ping_pong(pluck * 0.8 + lead * 0.7 + arp * 0.5, 0.375)
        send = pad * 0.28 + pluck * 0.4 + arp * 0.35 + lead * 0.45 + fx * 0.3 + snr * 0.2 + tense * 0.55 + delay * 0.5 + boom * 0.12
        wet = S.reverb(send, S.make_ir(2.6, 101 + self.sty['seed']))
        m = (kick * 0.62 + boom * 0.8 + drums * 0.9 + snr * 0.9 + bass * 0.5 + pad * 1.3 + pluck * 1.35 + arp * 1.15
             + lead * 1.0 + fx * 0.9 + tense * 1.0 + delay * 0.4 + wet * 0.34)
        m = m[:self.N + SR * 3]
        m = m * self.auto_gain(len(m))[:, None]
        m = S.hp(m, 28)
        m = S.peak_eq(m, 2400, -2.2, 0.8)      # a little room for the narrator
        m = S.peak_eq(m, 260, -1.2, 0.9)       # less mud
        m = S.shelf_hi(m, 9000, 1.5)           # air
        m = S.glue(m, -15.0, 1.6)
        return m[:self.N]


def glitch(dur=0.22, seed=600):
    """Short digital stutter: a tiny slice repeated, bit-crushed."""
    r = S.rng(seed)
    sl = n_of(r.uniform(0.012, 0.03))
    f = r.uniform(300, 1400)
    grain = S.square(f, sl) * 0.6 + S.noise(sl, seed + 1) * 0.5
    grain = np.round(grain * 5) / 5
    reps = max(2, int(n_of(dur) / (sl + n_of(0.004))))
    out = np.zeros(n_of(dur) + sl)
    for k in range(reps):
        if r.uniform() < 0.8:
            i = k * (sl + n_of(0.004))
            out[i:i + sl] += S.fade_edges(grain, 0.0005, 0.0005) * (1 - 0.5 * k / reps)
    return S.hp(out[:n_of(dur)], 250)


def final_fade(m, dur, fade):
    """Fade to digital silence, leaving the last 0.35 s at exactly zero."""
    n = len(m)
    end = n_of(dur - 0.35)
    start = n_of(dur - 0.35 - fade)
    g = np.ones(n)
    k = end - start
    g[start:end] = 0.5 + 0.5 * np.cos(np.linspace(0, np.pi, k))
    g[end:] = 0.0
    return m * g[:, None]


# ------------------------------------------------------------------ cue plans
P_PULSE = ['D', 'A', 'Bm', 'G']
P_BUILD = ['G', 'A', 'Bm', 'A', 'A']
P_CLIMAX = ['Bm', 'G', 'D', 'A', 'G', 'A']
P_WARM = ['D', 'Bm', 'G', 'A']
P_DRIVE = ['Bm', 'G', 'D', 'A', 'A']


def cue_60(style):
    s = Song(60.0, style)
    s.sec_tense(0.0, 6.0)
    s.impact(6.0, 'big', 'D')
    s.sec_pulse(6.0, 14.0, P_PULSE)
    s.sec_pulse(14.0, 23.0, P_BUILD, build=True)
    s.impact(23.0, 'big', 'Bm')
    s.sec_climax(23.0, 35.0, P_CLIMAX, hits=((26.0, 'small'), (29.0, 'small'), (30.0, 'big'), (32.0, 'small')))
    s.impact(35.0, 'mid', 'D')
    s.sec_warm(35.0, 43.0, P_WARM)
    s.impact(43.0, 'mid', 'Bm')
    s.sec_drive(43.0, 53.0, P_DRIVE)
    s.sec_final(53.0, 60.0)
    s.auto = [(0, 6, -9.5, -5.0), (6, 14, -4.0, -3.5), (14, 23, -3.5, -1.0), (23, 35, 1.5, 2.0), (35, 43, -3.5, -3.0), (43, 53, -2.0, 0.0), (53, 60.1, -1.0, -1.0)]
    sections = [(0, 'problem'), (6, 'logo reveal / pulse'), (14, 'build'), (23, 'arena climax'), (30, 'celebration hit'),
                (35, 'warm groove'), (43, 'drive'), (53, 'finale')]
    return s, sections, 3.6


def cue_90(style):
    """The 60 s plan stretched by 1.5 for the slower 90 s flagship."""
    s = Song(90.0, style)
    s.sec_tense(0.0, 9.0)
    s.impact(9.0, 'big', 'D')
    s.sec_pulse(9.0, 21.0, P_PULSE)
    s.sec_pulse(21.0, 34.5, P_BUILD, build=True)
    s.impact(34.5, 'big', 'Bm')
    s.sec_climax(34.5, 52.5, P_CLIMAX, hits=((39.0, 'small'), (43.5, 'small'), (45.0, 'big'), (48.0, 'small')))
    s.impact(52.5, 'mid', 'D')
    s.sec_warm(52.5, 64.5, P_WARM)
    s.impact(64.5, 'mid', 'Bm')
    s.sec_drive(64.5, 79.5, P_DRIVE)
    s.sec_final(79.5, 90.0)
    s.auto = [(0, 9, -9.5, -5.0), (9, 21, -4.0, -3.5), (21, 34.5, -3.5, -1.0), (34.5, 52.5, 1.5, 2.0), (52.5, 64.5, -3.5, -3.0), (64.5, 79.5, -2.0, 0.0), (79.5, 90.1, -1.0, -1.0)]
    sections = [(0, 'problem'), (9, 'logo reveal / pulse'), (21, 'build'), (34.5, 'arena climax'), (45, 'celebration hit'),
                (52.5, 'warm groove'), (64.5, 'drive'), (79.5, 'finale')]
    return s, sections, 4.2


def cue_30(style):
    s = Song(30.0, style)
    s.sec_tense(0.0, 3.0)
    s.impact(3.0, 'big', 'D')
    s.sec_pulse(3.0, 10.0, ['D', 'A', 'Bm', 'A'], build=True)
    s.impact(10.0, 'big', 'Bm')
    s.sec_climax(10.0, 20.0, P_CLIMAX, hits=((13.0, 'small'), (15.0, 'big'), (18.0, 'small')))
    s.impact(20.0, 'mid', 'D')
    s.sec_warm(20.0, 25.0, ['D', 'G', 'A'])
    s.rise(25.0, 1.5, 0.3)
    s.sec_final(25.0, 30.0)
    s.auto = [(0, 3, -9.0, -5.0), (3, 10, -3.5, -1.0), (10, 20, 1.5, 2.0), (20, 25, -3.0, -2.0), (25, 30.1, -1.0, -1.0)]
    sections = [(0, 'problem'), (3, 'logo reveal / pulse'), (10, 'arena climax'), (15, 'celebration hit'), (20, 'warm groove'), (25, 'finale')]
    return s, sections, 2.6


def cue_15(style):
    s = Song(15.0, style)
    s.add('fx', S.reverse_swell(0.5), 0.0, 0.4)
    s.add('fx', S.riser(0.5), 0.0, 0.3)
    s.impact(0.5, 'big', 'Bm')
    s.sec_climax(0.5, 11.5, P_CLIMAX, hits=((3.5, 'small'), (6.5, 'big'), (9.5, 'small')))
    s.rise(11.5, 1.5, 0.3)
    s.sec_final(11.5, 15.0)
    s.auto = [(0, 0.5, -6.0, -3.0), (0.5, 11.5, 1.0, 2.0), (11.5, 15.1, -1.0, -1.0)]
    sections = [(0.5, 'impact / climax'), (6.5, 'celebration hit'), (11.5, 'finale')]
    return s, sections, 1.9


CUES = {
    'anthem-90': (cue_90, 'anthem', 'HighScore Anthem (90 s flagship)'),
    'anthem-60': (cue_60, 'anthem', 'HighScore Anthem (60 s flagship)'),
    'anthem-30': (cue_30, 'anthem', 'HighScore Anthem (30 s trailer)'),
    'anthem-15': (cue_15, 'anthem', 'HighScore Anthem (15 s teaser)'),
    'pulse-60': (cue_60, 'pulse', 'HighScore Pulse (60 s, calmer alternative)'),
}


def render_cue(cue_id):
    fn, style, title = CUES[cue_id]
    song, sections, fade = fn(style)
    m = song.mix()
    m = final_fade(m, song.dur, fade)
    return m, dict(id=cue_id, title=title, durationSec=song.dur, bpm=120, key='D major' if style == 'anthem' else 'F major',
                   sections=[dict(at=a, label=l) for a, l in sections], impacts=sorted(set(song.impacts)))
