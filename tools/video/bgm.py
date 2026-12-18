# bgm.py <out.wav> <길이초> [밝아지는 시작초] [차분해지는 시작초]
# 발표 영상용 오리지널 배경음 — 외부 음원 없이 numpy 로 직접 합성 (오르골 · 마림바 · 부드러운 패드 · 낮은 베이스)
# 96 BPM, F 장조, 4마디 진행 F - C/E - Dm - B♭ 반복. 드럼 없음. 곡 전체를 한 번에 만들어 루프 이음새가 없음.
import sys, wave
import numpy as np

SR = 48000
BPM = 96
BEAT = 60 / BPM
BAR = BEAT * 4
rng = np.random.default_rng(317)            # 늘 같은 곡이 나오게

def hz(m): return 440.0 * 2 ** ((m - 69) / 12)

# 화음 (MIDI): 근음, 화음 구성음
CHORDS = [
    (41, [65, 69, 72]),        # F   (F A C)
    (40, [64, 67, 72]),        # C/E (E G C)
    (38, [62, 65, 69]),        # Dm  (D F A)
    (46, [62, 65, 70]),        # B♭  (D F B♭)
]
SCALE = [0, 2, 4, 5, 7, 9, 11]   # F 장조 (F 기준)

def env_ad(n, a, d):
    """짧은 어택 후 지수 감쇠"""
    t = np.arange(n) / SR
    e = np.exp(-t / d)
    na = max(1, int(a * SR)); e[:na] *= np.linspace(0, 1, na)
    return e

def marimba(f, dur):
    n = int(dur * SR); t = np.arange(n) / SR
    s = np.sin(2 * np.pi * f * t) * env_ad(n, 0.003, 0.32)
    s += 0.35 * np.sin(2 * np.pi * f * 3.93 * t) * env_ad(n, 0.002, 0.06)      # 나무 소리 배음 (빨리 사라짐)
    s += 0.12 * np.sin(2 * np.pi * f * 9.2 * t) * env_ad(n, 0.001, 0.02)
    return s

def musicbox(f, dur):
    n = int(dur * SR); t = np.arange(n) / SR
    s = np.sin(2 * np.pi * f * t) * env_ad(n, 0.002, 0.9)
    s += 0.28 * np.sin(2 * np.pi * f * 2.0 * t) * env_ad(n, 0.002, 0.35)
    s += 0.16 * np.sin(2 * np.pi * f * 5.4 * t) * env_ad(n, 0.001, 0.08)      # 금속 빗살의 반짝임
    return s

def pad(fs, dur):
    """부드러운 패드: 살짝 어긋난 사인 여러 개 + 느린 어택/릴리스"""
    n = int(dur * SR); t = np.arange(n) / SR
    s = np.zeros(n)
    for f in fs:
        for det in (-0.12, 0.0, 0.13):
            ph = rng.uniform(0, 2 * np.pi)
            g = 2 ** (det / 12)
            s += np.sin(2 * np.pi * f * g * t + ph) + 0.18 * np.sin(2 * np.pi * 2 * f * g * t + ph)
    a, r = min(0.9, dur / 3), min(1.1, dur / 2.5)
    e = np.ones(n); na, nr = int(a * SR), int(r * SR)
    e[:na] = np.sin(np.linspace(0, np.pi / 2, na)) ** 2
    e[-nr:] *= np.cos(np.linspace(0, np.pi / 2, nr)) ** 2
    return s * e / (len(fs) * 3)

def bass(f, dur):
    n = int(dur * SR); t = np.arange(n) / SR
    s = np.sin(2 * np.pi * f * t) + 0.25 * np.sin(2 * np.pi * 2 * f * t)
    e = np.minimum(1, t / 0.02) * np.exp(-t / 1.4)
    return s * e

def add(buf, x, at, gain, pan=0.0):
    i = int(at * SR)
    if i >= buf.shape[0]: return
    x = x[: buf.shape[0] - i] * gain
    buf[i:i + len(x), 0] += x * (1 - pan) ** 0.5
    buf[i:i + len(x), 1] += x * (1 + pan) ** 0.5

def melody_for(bar_idx, chord):
    """한 마디 오르골 선율: 화음 구성음 중심, 가끔 경과음. (박, 길이, 음) 목록"""
    tones = [m + 12 for m in chord[1]]
    pats = [
        [(0, 1), (1, 0.5), (1.5, 0.5), (2, 1.5)],
        [(0, 0.5), (0.5, 0.5), (1, 1), (2.5, 1.5)],
        [(0, 1.5), (1.5, 0.5), (2, 1), (3, 1)],
        [(0, 1), (1, 1), (2, 2)],
    ]
    pat = pats[(bar_idx * 7 + bar_idx // 4) % len(pats)]
    out, prev = [], tones[1]
    for k, (b, l) in enumerate(pat):
        if k and rng.random() < 0.3:      # 경과음: 장음계 안에서 한 칸
            step = rng.choice([-1, 1])
            base = (prev - 65) % 12
            idx = min(range(7), key=lambda j: abs(SCALE[j] - base))
            m = prev - base + SCALE[(idx + step) % 7] + (12 if idx + step >= 7 else 0) - (12 if idx + step < 0 else 0)
        else:
            m = tones[rng.integers(0, 3)]
            if abs(m - prev) > 7: m += -12 if m > prev else 12
        m = int(np.clip(m, 69, 88)); out.append((b, l, m)); prev = m
    return out

def make(dur, bright_at=None, calm_at=None):
    n = int((dur + 3) * SR)
    buf = np.zeros((n, 2))
    nbars = int(np.ceil(dur / BAR)) + 1
    for bi in range(nbars):
        t0 = bi * BAR
        root, ch = CHORDS[bi % 4]
        bright = bright_at is not None and t0 + BAR > bright_at and (calm_at is None or t0 < calm_at)
        calm = calm_at is not None and t0 + BAR * 0.5 > calm_at
        intro = t0 < BAR * 2
        # 패드 (마디보다 조금 길게 → 마디 사이가 부드럽게 이어짐)
        add(buf, pad([hz(m - 12) for m in ch], BAR + 1.0), t0 - 0.2 if bi else 0, 0.16 if not calm else 0.2)
        # 베이스 (2분음표)
        if not calm:
            for h in (0, 2):
                add(buf, bass(hz(root), BEAT * 2), t0 + h * BEAT, 0.20)
        else:
            add(buf, bass(hz(root), BAR), t0, 0.15)
        # 마림바 아르페지오 (8분음표)
        if not intro and not calm:
            arp = [ch[0], ch[1], ch[2], ch[1] + 12 if bright else ch[1], ch[0] + 12, ch[2], ch[1], ch[2]]
            for k, m in enumerate(arp):
                g = 0.13 * (1.0 if k % 2 == 0 else 0.75)
                add(buf, marimba(hz(m), 0.9), t0 + k * BEAT / 2, g, pan=-0.25)
        # 오르골 선율 (intro 는 2마디째부터, calm 은 첫 음만)
        if bi >= 1:
            mel = melody_for(bi, (root, ch))
            if calm: mel = mel[:1]
            for b, l, m in mel:
                add(buf, musicbox(hz(m), max(1.2, l * BEAT + 0.8)), t0 + b * BEAT, 0.11 if not bright else 0.12, pan=0.25)
                if bright:   # 챕터 10: 한 옥타브 위를 살짝 겹쳐 밝게
                    add(buf, musicbox(hz(m + 12), 1.0), t0 + b * BEAT, 0.045, pan=0.35)
    buf = buf[: int(dur * SR)]
    # 아주 가벼운 공간감 (짧은 지연 몇 개)
    for d, g in ((0.083, 0.18), (0.131, 0.12), (0.197, 0.08)):
        k = int(d * SR); buf[k:] += buf[:-k][:, ::-1] * g
    # 페이드 인 1.5초 · 아웃 2초
    fi, fo = int(1.5 * SR), int(2.0 * SR)
    buf[:fi] *= (np.sin(np.linspace(0, np.pi / 2, fi)) ** 2)[:, None]
    buf[-fo:] *= (np.cos(np.linspace(0, np.pi / 2, fo)) ** 2)[:, None]
    buf /= np.abs(buf).max() / 0.5          # 정규화는 일단 -6dBFS, 음량 맞춤은 ffmpeg loudnorm(-18 LUFS)에서
    return buf

if __name__ == '__main__':
    out, dur = sys.argv[1], float(sys.argv[2])
    bright = float(sys.argv[3]) if len(sys.argv) > 3 else None
    calm = float(sys.argv[4]) if len(sys.argv) > 4 else None
    x = make(dur, bright, calm)
    pcm = (np.clip(x, -1, 1) * 32767).astype('<i2')
    with wave.open(out, 'wb') as w:
        w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR); w.writeframes(pcm.tobytes())
    print('wrote', out, '%.2fs' % (len(x) / SR))
