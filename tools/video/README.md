# 발표 영상 만들기 (tools/video)

1. 준호 앱 Fork(`AX-to`, feature/village-entry) 폴더에서 `python -m http.server 8081 --bind 127.0.0.1`
2. 녹화(프레임+시각): `node rec.js "http://127.0.0.1:8081/#demo-video" raw` (빔 놀이 확장은 `#demo-beam`)
   - Playwright + Chrome, 390x800 @2x, CDP 스크린캐스트. 챕터 시작 시각은 페이지의 `window.__vidMarks`
3. 합성: `python build.py raw full out` / `python build.py rawBeam beam out`
   - 30fps 재구성. 3D 구간의 렌더 멈춤만 줄이고, 챕터 길이를 목표에 맞춤(0.87~1.15배)
   - `comp.py`: 1920x1080 틀 (왼쪽 손에 든 폰 = `ref_w05.png`, 오른쪽 남색 판)
   - ffmpeg 경로는 `build.py` 맨 위 `FF` (imageio-ffmpeg 에 든 것). 파이썬은 numpy·opencv·Pillow 필요
4. 흐름 점검: `node flow.js "http://127.0.0.1:8081/#demo-video"` (들른 화면·3D 장면·'두부'·들어가기 횟수·에러)

mp4 는 git 에 올리지 않고 `video/` 에만 둡니다.
