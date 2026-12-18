# build.py <rawDir> <full|beam> <outDir>
# 녹화 프레임(시각) → 챕터별 30fps 재구성(멈춤 구간 압축 + 목표 길이에 맞춰 0.87~1.15배) → 틀 합성 → mp4
import sys, json, bisect, subprocess, os
import numpy as np
from PIL import Image, ImageDraw, ImageFont
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import comp

FF = r'C:/Users/minheekim/AppData/Local/Programs/Python/Python39/lib/site-packages/imageio_ffmpeg/binaries/ffmpeg-win-x86_64-v7.1.exe'
FPS = 30
CH_FULL = [  # (번호, 영문, 제목, 설명, 목표초, 구분)
    ('01', 'WELCOME', '보리와 떠나는 씰룩 마을', '휴대폰 속 사진이, 마을 속 우리 아이가 됩니다', 4, '앱'),
    ('02', 'TAG', '사진 한 장과 3분이면', '우리 아이도 씰룩 마을의 새 친구가 돼요 · 성향은 재미로, 진단 아님', 8, '앱→3D'),
    ('03', 'VILLAGE', '우리 아이의 평생이 쌓이는 마을', '씰룩과 이웃이 되어 함께 살아요', 5, '3D'),
    ('04', 'CINEMA', '영상은 집 TV로, 보리는 극장 옆자리에', '함께 본 순간은 마을에 남아요', 9, '3D(+앱 극장 패널)'),
    ('05', 'SHOP', '성향으로 고르는 선물', '마을 상점에서 고르면, 마을 속 우리 집에 놓여요', 7, '3D'),
    ('06', 'MY HOME', '마을 속 우리 집', '고른 물건이 바로 놓이고, 실물은 집으로 배송돼요(일부)', 6, '3D'),
    ('07', 'GROW', '올릴수록, 우리 아이를 닮아 가요', '사진·영상에서 찾은 특징이 캐릭터에 쌓여요', 14, '3D'),
    ('08', 'RECORD', '닮은 순간을 영상으로', '우리 아이를 닮은 순간이 앨범에 쌓여요', 6, '3D'),
    ('09', 'SHARE', '씰룩 스티커를 붙여 공유해요', '어디서 퍼져도 씰룩으로 이어져요', 8, '3D→앱(+3D 공유 화면)'),
    ('10', 'LIFE CYCLE', '평생을 함께하는 생애주기 기능', '재미부터 식사, 시니어 돌봄까지 한 앱에서', 8, '앱'),
    ('11', 'SEALOOK ON', '매일 쌓이는 작은 추억', '놀고, 기록하고, 함께 기억해요', 3, '앱'),
]
LIFE_TAGS = ['고양이 사주(재미로)', '급여량 계산(참고용)', '시니어 · 병원 찾기']   # 3차: 포토 스튜디오 뺌
CH_BEAM = [('+', 'BEAM PLAY · 추후 확장', '폰 속 씰룩 놀이가, 우리 집 바닥으로', '5분 놀이 · 진짜 장난감으로 마무리해요', 12, '앱→3D')]
# 3D 가 보이는 구간(챕터 안 초)에서만 렌더 멈춤을 줄임. 앱 화면의 정지는 그대로 둠
WIN = {'02': [(1.4, 99)], '03': [(0, 99)], '04': [(0, 99)], '05': [(0, 99)], '06': [(0, 99)], '07': [(0, 99)], '08': [(0, 99)], '09': [(0, 1.6), (2.6, 99)], '+': [(2.4, 99)]}
NAMES = ['welcome', 'tag', 'village', 'cinema', 'shop', 'myhome', 'grow', 'record', 'share', 'lifecycle', 'sealookon']

raw, kind, out = sys.argv[1], sys.argv[2], sys.argv[3]
CH = CH_FULL if kind == 'full' else CH_BEAM
d = json.load(open(raw + '/index.json'))
frames, marks = d['frames'], d['marks']
ts = [f['ts'] for f in frames]
small = {}
def thumb(i):
    if i not in small: small[i] = np.asarray(Image.open(raw + '/' + frames[i]['f']).convert('L').resize((97, 200)), np.float32)
    return small[i]

def chapter_plan(a, b, target, win):
    """구간 [a,b) 의 프레임 → (프레임 번호, 효과 시각) 목록. 화면이 크게 바뀐 긴 간격 = 멈춤 → 짧게"""
    i0 = max(0, bisect.bisect_right(ts, a) - 1)
    i1 = bisect.bisect_left(ts, b)
    seq, e, prev_t = [(i0, 0.0)], 0.0, a
    for i in range(i0 + 1, i1):
        g = ts[i] - prev_t
        rel = prev_t - a
        if g > 0.2 and any(w0 <= rel < w1 for w0, w1 in win) and np.abs(thumb(i) - thumb(i - 1)).mean() > 2.0:
            g = 1 / FPS * 2                                   # 멈춤(렌더 지연) → 거의 바로
        e += g; prev_t = ts[i]; seq.append((i, e))
    eff = e + (b - prev_t)
    f = min(1.15, max(0.87, eff / target))
    return seq, eff, eff / f, f

os.makedirs(out + '/clips', exist_ok=True)
rows, sheet = [], []
total = len(CH) if kind == 'full' else 12
subs = d.get('subs', [])
t_out = 0.0
clip_paths = []
for ci, ch in enumerate(CH):
    a, b = marks[ci]['t'], marks[ci + 1]['t']
    seq, eff, dur, f = chapter_plan(a, b, ch[4], WIN.get(ch[0], []))
    n = int(round(dur * FPS))
    es = [x[1] for x in seq]
    meta = dict(no=ch[0], head=ch[1], title=ch[2], desc=ch[3], total=total, lit=(ci + 1) if kind == 'full' else 12)
    name = ('%s_%s' % (ch[0], NAMES[ci])) if kind == 'full' else 'beam_extension'
    path = out + '/clips/' + name + '.mp4'
    clip_paths.append(path)
    p = subprocess.Popen([FF, '-y', '-loglevel', 'error', '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-s', '1920x1080', '-r', str(FPS), '-i', '-',
                          '-c:v', 'libx264', '-preset', 'medium', '-crf', '18', '-pix_fmt', 'yuv420p', '-r', str(FPS), '-movflags', '+faststart', path], stdin=subprocess.PIPE)
    cache = (None, None)
    picks = {int(n * 0.3), int(n * 0.75)}
    if ch[0] == '10' and subs:   # 생애주기: 화면 4개의 결과가 다 보이게 각 화면 끝 무렵 1장씩
        ends = [s_['t'] for s_ in subs[1:]] + [b]
        picks = set()
        for te in ends:
            ee = 0.0
            for fi, e_ in seq:
                if ts[fi] <= te - 0.25: ee = e_
            picks.add(min(n - 1, int(ee / f * FPS)))
    for k in range(n):
        e = k / FPS * f
        j = seq[max(0, bisect.bisect_right(es, e) - 1)][0]
        if cache[0] != j: cache = (j, Image.open(raw + '/' + frames[j]['f']))
        m2 = meta
        if ch[0] == '10' and subs:
            rt = ts[j]; si = 0
            for q, s_ in enumerate(subs):
                if rt >= s_['t'] - 0.05: si = q
            m2 = dict(meta, tag=LIFE_TAGS[si])
        img = comp.compose(cache[1], m2, t_out + k / FPS)
        p.stdin.write(img.tobytes())
        if k in picks: sheet.append((ch, Image.fromarray(img).resize((640, 360), Image.LANCZOS), t_out + k / FPS))
    p.stdin.close(); p.wait()
    rows.append((ch, t_out, dur, f, eff))
    print('%s %-10s start %5.2f  len %5.2f  (녹화 %5.2f, 멈춤 뺀 %5.2f, 속도 x%.2f)' % (ch[0], ch[1], t_out, dur, b - a, eff, f), flush=True)
    t_out += n / FPS

final = out + ('/sealook_demo_full.mp4' if kind == 'full' else '/sealook_beam_extension.mp4')
SILENT = final.replace('.mp4', '_silent.mp4')
if kind == 'full':
    lst = out + '/clips/_list.txt'
    open(lst, 'w').write(''.join("file '%s'\n" % os.path.abspath(x).replace('\\', '/') for x in clip_paths))
    subprocess.run([FF, '-y', '-loglevel', 'error', '-f', 'concat', '-safe', '0', '-i', lst, '-c', 'copy', '-movflags', '+faststart', SILENT], check=True)
    os.remove(lst)
else:
    os.replace(clip_paths[0], SILENT)
# 배경음: 외부 음원 없이 직접 합성 (bgm.py). 전체 영상 길이에 맞춰 한 곡, 챕터 10 에서 밝게, 11 에서 차분히
import bgm, wave, re
BGM = os.environ.get('BGM_WAV', out + '/bgm_generated.wav')
if kind == 'full':
    x = bgm.make(t_out, rows[9][1], rows[10][1])
    with wave.open(BGM, 'wb') as w:
        w.setnchannels(2); w.setsampwidth(2); w.setframerate(bgm.SR); w.writeframes((np.clip(x, -1, 1) * 32767).astype('<i2').tobytes())
    af = 'anull'
else:   # 확장 클립: 같은 곡 앞부분 + 끝 2초 페이드 아웃
    af = 'atrim=0:%.3f,afade=t=out:st=%.3f:d=2' % (t_out, t_out - 2)
meas = subprocess.run([FF, '-hide_banner', '-i', BGM, '-af', af + ',loudnorm=I=-18:TP=-1.5:print_format=summary', '-f', 'null', '-'], capture_output=True, text=True).stderr
lufs = float(re.search(r'Input Integrated:\s+(-?[\d.]+)', meas).group(1)); tp = float(re.search(r'Input True Peak:\s+(-?[\d.]+)', meas).group(1))
gain = min(-18 - lufs, -1.5 - tp)          # -18 LUFS 에 맞추되 순간 최대가 -1.5dBTP 를 넘지 않게
subprocess.run([FF, '-y', '-loglevel', 'error', '-i', SILENT, '-i', BGM, '-filter_complex', '[1:a]%s,volume=%.2fdB[a]' % (af, gain),
                '-map', '0:v', '-map', '[a]', '-c:v', 'copy', '-c:a', 'aac', '-b:a', '192k', '-shortest', '-movflags', '+faststart', final], check=True)
os.remove(SILENT)
print('bgm %.1f LUFS, peak %.1f dBTP -> gain %+.2f dB' % (lufs, tp, gain))
print('total %.2f s ->' % t_out, final)
json.dump([dict(no=r[0][0], head=r[0][1], kind=r[0][5], start=round(r[1], 2), len=round(r[2], 2), speed=round(r[3], 2)) for r in rows], open(out + '/timeline_%s.json' % kind, 'w', encoding='utf-8'), ensure_ascii=False, indent=1)

# 대표 프레임 시트 (챕터마다 2장)
F = ImageFont.truetype('C:/Windows/Fonts/malgunbd.ttf', 22)
cols = 4
rws = (len(sheet) + cols - 1) // cols
S = Image.new('RGB', (cols * 650 + 10, rws * 410 + 10), (240, 243, 248))
for i, (ch, im, t) in enumerate(sheet):
    x, y = 10 + (i % cols) * 650, 10 + (i // cols) * 410
    S.paste(im, (x, y))
    ImageDraw.Draw(S).text((x, y + 366), '%s %s · %.1fs · [%s]' % (ch[0], ch[1], t, ch[5]), font=F, fill=(20, 40, 80))
S.save(out + '/contact_sheet%s.png' % ('' if kind == 'full' else '_beam'))
