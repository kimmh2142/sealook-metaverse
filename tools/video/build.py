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
    ('01', 'WELCOME', '보리와 떠나는 씰룩 마을', '휴대폰 속 사진이, 마을 속 우리 아이가 됩니다', 3, '앱'),
    ('02', 'TAG', '사진 한 장과 3분이면', '우리 아이도 씰룩 마을의 새 친구가 돼요 · 성향은 재미로, 진단 아님', 8, '앱'),
    ('03', 'VILLAGE', '우리 아이의 평생이 쌓이는 마을', '씰룩과 이웃이 되어 함께 살아요', 6, '앱→3D'),
    ('04', 'CINEMA', '영상은 집 TV로, 보리는 극장 옆자리에', '함께 본 순간은 마을에 남아요', 9, '3D(+앱 시트)'),
    ('05', 'SHOP', '성향으로 고르는 선물', '마을 상점에서 고르면, 마을 속 우리 집에 놓여요', 7, '3D'),
    ('06', 'MY HOME', '마을 속 우리 집', '고른 물건이 바로 놓이고, 실물은 집으로 배송돼요(일부)', 6, '3D'),
    ('07', 'GROW', '올릴수록, 우리 아이를 닮아 가요', '사진·영상에서 찾은 특징이 캐릭터에 쌓여요', 14, '3D'),
    ('08', 'RECORD', '닮은 순간을 영상으로', '우리 아이를 닮은 하루가 앨범에 쌓여요', 6, '3D'),
    ('09', 'SHARE', '씰룩 스티커를 붙여 공유해요', '어디서 퍼져도 씰룩으로 이어져요', 8, '3D→앱(+3D 공유 화면)'),
    ('10', 'SEALOOK ON', '매일 쌓이는 작은 추억', '놀고, 기록하고, 함께 기억해요', 3, '앱'),
]
CH_BEAM = [('+', 'BEAM PLAY · 추후 확장', '폰 속 씰룩 놀이가, 우리 집 바닥으로', '5분 놀이 · 진짜 장난감으로 마무리해요', 12, '앱→3D')]
# 3D 가 보이는 구간(챕터 안 초)에서만 렌더 멈춤을 줄임. 앱 화면의 정지는 그대로 둠
WIN = {'03': [(1.3, 99)], '04': [(0, 99)], '05': [(0, 99)], '06': [(0, 99)], '07': [(0, 99)], '08': [(0, 99)], '09': [(0, 1.6), (2.6, 99)], '+': [(2.4, 99)]}
NAMES = ['welcome', 'tag', 'village', 'cinema', 'shop', 'myhome', 'grow', 'record', 'share', 'sealookon']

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
total = len(CH) if kind == 'full' else 11
t_out = 0.0
clip_paths = []
for ci, ch in enumerate(CH):
    a, b = marks[ci]['t'], marks[ci + 1]['t']
    seq, eff, dur, f = chapter_plan(a, b, ch[4], WIN.get(ch[0], []))
    n = int(round(dur * FPS))
    es = [x[1] for x in seq]
    meta = dict(no=ch[0], head=ch[1], title=ch[2], desc=ch[3], total=total, lit=(ci + 1) if kind == 'full' else 11)
    name = ('%s_%s' % (ch[0], NAMES[ci])) if kind == 'full' else 'beam_extension'
    path = out + '/clips/' + name + '.mp4'
    clip_paths.append(path)
    p = subprocess.Popen([FF, '-y', '-loglevel', 'error', '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-s', '1920x1080', '-r', str(FPS), '-i', '-',
                          '-c:v', 'libx264', '-preset', 'medium', '-crf', '18', '-pix_fmt', 'yuv420p', '-r', str(FPS), '-movflags', '+faststart', path], stdin=subprocess.PIPE)
    cache = (None, None)
    picks = {int(n * 0.3), int(n * 0.75)}
    for k in range(n):
        e = k / FPS * f
        j = seq[max(0, bisect.bisect_right(es, e) - 1)][0]
        if cache[0] != j: cache = (j, Image.open(raw + '/' + frames[j]['f']))
        img = comp.compose(cache[1], meta, t_out + k / FPS)
        p.stdin.write(img.tobytes())
        if k in picks: sheet.append((ch, Image.fromarray(img).resize((640, 360), Image.LANCZOS), t_out + k / FPS))
    p.stdin.close(); p.wait()
    rows.append((ch, t_out, dur, f, eff))
    print('%s %-10s start %5.2f  len %5.2f  (녹화 %5.2f, 멈춤 뺀 %5.2f, 속도 x%.2f)' % (ch[0], ch[1], t_out, dur, b - a, eff, f), flush=True)
    t_out += n / FPS

final = out + ('/sealook_demo_full.mp4' if kind == 'full' else '/sealook_beam_extension.mp4')
if kind == 'full':
    lst = out + '/clips/_list.txt'
    open(lst, 'w').write(''.join("file '%s'\n" % os.path.abspath(x).replace('\\', '/') for x in clip_paths))
    subprocess.run([FF, '-y', '-loglevel', 'error', '-f', 'concat', '-safe', '0', '-i', lst, '-c', 'copy', '-movflags', '+faststart', final], check=True)
    os.remove(lst)
else:
    os.replace(clip_paths[0], final)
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
