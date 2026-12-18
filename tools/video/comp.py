# 발표 영상 틀: 참고 영상(준호 demoWide.mp4) 프레임 w05 를 바탕으로 1920x1080
# 왼쪽: 손에 든 폰(사진) + 폰 화면에 앱 녹화 · 오른쪽: 남색 판(브랜드/챕터/제목/설명/아래 글/진행 표시)
import math, os
import numpy as np, cv2
from PIL import Image, ImageDraw, ImageFont

W, H, K = 1920, 1080, 1.5
REF = os.path.join(os.path.dirname(os.path.abspath(__file__)), 'ref_w05.png')   # 준호 demoWide.mp4 의 5초 프레임
NAVY = (7, 31, 78)
FONT = 'C:/Windows/Fonts/NotoSansKR-VF.ttf'
QUAD = np.float32([[131.5, 65.5], [422.8, 43.3], [526, 668], [219, 694]]) * K   # TL TR BR BL (화면 영역)
SW, SH = 780, 1688            # 폰 화면 원본 크기 (390x844 @2x)
STATUS = 88                   # 화면 맨 위 상태 표시줄(노치 자리) 높이 @2x

def font(size, weight='Bold'):
    weight = {'SemiBold': 'Medium'}.get(weight, weight)
    f = ImageFont.truetype(FONT, size)
    try: f.set_variation_by_name(weight)
    except Exception: pass
    return f

def _plate():
    im = Image.open(REF).convert('RGB').resize((W, H), Image.LANCZOS)
    a = np.array(im).astype(np.uint8)
    a[:, 1050:] = NAVY                                   # 원래 글자 지우고 남색 판만
    return a

def _masks(plate):
    """화면에 녹화를 넣을 자리(0~1). 둥근 모서리·노치·엄지/손바닥은 사진 그대로 둠"""
    src = np.float32([[0, 0], [SW, 0], [SW, SH], [0, SH]])
    Hm = cv2.getPerspectiveTransform(src, QUAD)
    rr = np.zeros((SH, SW), np.uint8)
    r = 96
    cv2.rectangle(rr, (r, 0), (SW - r, SH), 255, -1); cv2.rectangle(rr, (0, r), (SW, SH - r), 255, -1)
    for cx, cy in ((r, r), (SW - r, r), (r, SH - r), (SW - r, SH - r)): cv2.circle(rr, (cx, cy), r, 255, -1, cv2.LINE_AA)
    # 노치 (화면 위 가운데)
    cv2.rectangle(rr, (int(SW * 0.255), 0), (int(SW * 0.745), 58), 0, -1)
    cv2.circle(rr, (int(SW * 0.255), 0), 58, 0, -1, cv2.LINE_AA); cv2.circle(rr, (int(SW * 0.745), 0), 58, 0, -1, cv2.LINE_AA)
    m = cv2.warpPerspective(rr, Hm, (W, H), flags=cv2.INTER_LINEAR).astype(np.float32) / 255
    # 손가락·손바닥(살색)은 앞에 → 화면 아래쪽에서만 찾음
    p = plate.astype(np.int16); R, G, B = p[..., 0], p[..., 1], p[..., 2]
    skin = (R > 135) & (R - B > 22) & (R - G > 6) & (R < 252)
    yy = np.arange(H)[:, None]
    skin &= (yy > 840)
    skin = skin.astype(np.uint8) * 255
    skin = cv2.morphologyEx(skin, cv2.MORPH_OPEN, np.ones((5, 5), np.uint8))
    skin = cv2.morphologyEx(skin, cv2.MORPH_CLOSE, np.ones((15, 15), np.uint8))
    skin = cv2.dilate(skin, np.ones((5, 5), np.uint8))
    skin = cv2.GaussianBlur(skin, (9, 9), 0).astype(np.float32) / 255
    m = m * (1 - skin)
    m = cv2.GaussianBlur(m, (3, 3), 0)
    return Hm, m[..., None]

PLATE = _plate()
HM, MASK = _masks(PLATE)

def screen_canvas(frame):
    """녹화 프레임(780 x ?) → 780x1688 화면 (위에 상태 표시줄 자리)"""
    f = np.asarray(frame.convert('RGB'))
    h = SH - STATUS
    if f.shape[1] != SW or f.shape[0] != h:
        f = cv2.resize(f, (SW, int(f.shape[0] * SW / f.shape[1])), interpolation=cv2.INTER_AREA)[:h]
    top = np.zeros((STATUS, SW, 3), np.uint8); top[:] = f[2:6].reshape(-1, 3).mean(0)
    can = np.vstack([top, f])
    if can.shape[0] < SH: can = np.vstack([can, np.repeat(can[-1:], SH - can.shape[0], 0)])
    return can

_panels = {}
def panel(ch):
    """ch = dict(no, total, head, title, desc, lit)"""
    key = (ch['no'], ch['head'], ch['title'], ch['desc'], ch['lit'], ch['total'], ch.get('tag'))
    if key in _panels: return _panels[key]
    im = Image.new('RGBA', (W - 1050, H), (0, 0, 0, 0)); d = ImageDraw.Draw(im)
    X = 1065 - 1050
    def text(y, s, f, fill):
        d.text((X, y), s, font=f, fill=fill, anchor='lm')
    text(147, 'SEALOOK  ON', font(52, 'Bold'), (255, 255, 255))
    text(392, ch['no'] + '  /  ' + ch['head'], font(32, 'SemiBold'), (125, 199, 236))
    size = 62
    while size > 44 and d.textlength(ch['title'], font=font(size, 'Bold')) > 800: size -= 2   # 긴 제목은 한 줄에 맞게 조금 작게
    text(488, ch['title'], font(size, 'Bold'), (247, 255, 255))
    fd = font(31, 'Regular')
    if d.textlength(ch['desc'], font=fd) <= 800 or ' · ' not in ch['desc']:
        text(596, ch['desc'], fd, (211, 233, 255))
    else:   # 긴 설명은 ' · ' 에서 두 줄로
        a, b = ch['desc'].split(' · ', 1)
        text(596, a, fd, (211, 233, 255)); text(644, b, fd, (211, 233, 255))
    if ch.get('tag'):   # 설명 아래 작은 태그 (생애주기 챕터에서 화면마다 바뀜)
        ft = font(24, 'Bold'); tw = d.textlength(ch['tag'], font=ft)
        d.rounded_rectangle((X, 650, X + tw + 36, 694), radius=22, fill=(26, 63, 120), outline=(125, 199, 236), width=2)
        d.text((X + 18, 672), ch['tag'], font=ft, fill=(190, 228, 250), anchor='lm')
    text(920, 'SEALOOK VILLAGE', font(24, 'Bold'), (122, 148, 194))
    lw = d.textlength('SEALOOK VILLAGE', font=font(24, 'Bold'))
    d.ellipse((X + lw + 27, 917, X + lw + 33, 923), fill=(122, 148, 194))
    text_x = X + lw + 60
    d.text((text_x, 920), 'MOBILE DEMO', font=font(24, 'Bold'), fill=(122, 148, 194), anchor='lm')
    for i in range(ch['total']):
        x0 = 1068 - 1050 + i * 58.5
        d.rounded_rectangle((x0, 975, x0 + 48, 981), radius=3, fill=(126, 217, 253) if i < ch['lit'] else (47, 84, 133))
    arr = np.asarray(im).astype(np.float32)
    _panels[key] = arr
    return arr

X0, X1, Y0, Y1 = 150, 860, 20, 1080          # 폰 화면이 들어가는 범위 (이 안만 계산)
HM_B = np.array([[1, 0, -X0], [0, 1, -Y0], [0, 0, 1]], np.float64) @ HM
MASK_B = MASK[Y0:Y1, X0:X1]
PLATE_B = PLATE[Y0:Y1, X0:X1].astype(np.float32)
_pbase = {}
def compose(frame, ch, t, jitter=True):
    can = screen_canvas(frame)
    scr = cv2.warpPerspective(can, HM_B, (X1 - X0, Y1 - Y0), flags=cv2.INTER_LINEAR)
    left = PLATE[:, :1050].copy()
    left[Y0:Y1, X0:X1] = (PLATE_B + (scr.astype(np.float32) - PLATE_B) * MASK_B).astype(np.uint8)
    if jitter:   # 손에 든 느낌: 아주 작은 흔들림
        dx = 2.2 * math.sin(t * 1.3) + 1.0 * math.sin(t * 2.9 + 1)
        dy = 1.8 * math.sin(t * 1.1 + 2) + 0.8 * math.sin(t * 3.3)
        a = 0.12 * math.sin(t * 0.9)
        M = cv2.getRotationMatrix2D((520, 600), a, 1.0); M[0, 2] += dx; M[1, 2] += dy
        left = cv2.warpAffine(left, M, (1050, H), flags=cv2.INTER_LINEAR, borderMode=cv2.BORDER_REFLECT)
    key = id(panel(ch))
    if key not in _pbase:
        p = panel(ch); a = p[..., 3:4] / 255
        base = np.zeros((H, W - 1050, 3), np.float32); base[:] = NAVY
        _pbase[key] = (base * (1 - a) + p[..., :3] * a).astype(np.uint8)
    return np.concatenate([left, _pbase[key]], axis=1)

if __name__ == '__main__':
    import sys
    fr = Image.open(sys.argv[1])
    ch = dict(no='04', total=10, head='CINEMA', title='영상은 집 TV로, 보리는 극장 옆자리에', desc='함께 본 순간은 마을에 남아요', lit=4)
    Image.fromarray(compose(fr, ch, 0.0)).save(sys.argv[2])
