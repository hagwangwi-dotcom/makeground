# Makeground 작업 안내

브라우저에서 3D 세상을 만들고, 블록으로 움직이고, 걸어 다니며 체험하는 수업용 도구다. 학생들이 수업 중에 쓴다. 빌드 단계는 없고, 저장소의 파일이 그대로 실행된다. 사용법은 `README.md`에 있다.

## 꼭 지킬 것

- **main에는 사용자가 말하기 전에 올리지 않는다.** main에 올리면 곧바로 공개 사이트에 배포된다. 작업은 다른 브랜치에서 한다.
- **`docs/`와 `public/`의 공통 코드는 같게 유지한다.** 한쪽을 고치면 다른 쪽에도 반영하고 아래 diff로 확인한다.
- **`index.html`은 통째로 복사해 덮어쓰지 않는다.** 두 파일은 일부러 조금 다르다.
- **방 코드 접속과 함께 편집하기를 깨뜨리지 않는다.** 코드를 고쳤으면 아래 방법으로 두 방식 모두 확인한다.
- **공개 저장소다.** `data/`(방, 작품, 받은 의견, 인증서 개인 키), 학생 이름, 실제 방 코드, 학생 작품이나 화면 사진을 커밋, 이슈, 커밋 메시지에 넣지 않는다. `.gitignore`의 `data/`와 `node_modules/`를 지우지 않는다. `DATA_DIR`로 저장 위치를 바꿀 때는 저장소 밖을 쓴다.

## 구조

| 위치 | 쓰임 | 함께 만들기 방식 |
| --- | --- | --- |
| `docs/` | GitHub Pages | `p2p.js`: 방을 만든 브라우저가 방을 맡고 WebRTC로 잇는다. 서로를 찾을 때만 공개 PeerJS 서버를 쓴다. |
| `public/` + `server.js` | 교실 서버 | `net.js`의 `ServerNet`: WebSocket `/ws`, 방 만들기는 `POST /api/rooms`. 방은 `data/`에 저장한다. |

- `app.js`가 화면과 편집의 중심이다. `window.TTUK_P2P`나 `window.TTUK_SERVER`를 보고 연결 방식을 고른다.
- `PeerNet`(`p2p.js`)은 `ServerNet`(`net.js`)을 상속한다. `net.js`를 고치면 두 방식에 모두 영향이 간다.
- 방 규칙(60명, 조각 3000개, 잠금, 메시지 형식)이 `server.js`와 `p2p.js`의 `Hub`에 따로 구현되어 있다. 한쪽 규칙을 바꾸면 다른 쪽도 바꾼다.

## docs와 public의 차이

`index.html`에서 다른 곳은 `<script type="importmap">` 부근뿐이다.

- `docs/index.html`: 바로 앞에 `<script>window.TTUK_P2P=1</script>`이 있고, three.js를 `./vendor/`에서 읽는다.
- `public/index.html`: `TTUK_P2P` 줄이 없고, three.js 주소가 jsdelivr CDN이다. `server.js`가 이 CDN 주소를 `/vendor/`로 바꾸고 `<script type="importmap">` 앞에 `window.TTUK_SERVER=1`을 넣어 보낸다. 문자열을 그대로 찾아 바꾸므로, 이 줄의 모양이나 three.js 버전을 바꾸면 `server.js`도 함께 고친다.

`docs/`에만 있는 파일: `.nojekyll`, `check.html`(연결 점검 페이지), `vendor/peerjs.min.js`, `vendor/LICENSE-peerjs.txt`.

고친 뒤 확인:

```bash
diff -rq docs public
diff docs/index.html public/index.html
```

첫 명령은 위의 네 파일과 `index.html`만, 둘째 명령은 importmap 부근만 나와야 한다. 그 밖의 차이는 반영을 빠뜨린 것이다.

## 방 접속과 함께 편집하기 확인

브라우저 창 두 개(선생님, 학생)를 서로 다른 프로필이나 시크릿 창으로 열어 교실 서버와 `docs/`에서 각각 확인한다.

1. 선생님이 '이 작품으로 방 만들기'를 누르면 6자리 코드가 나온다.
2. 학생이 `주소/#코드`로 열면 코드가 채워져 있고, '들어가기'로 들어간다. 양쪽에 '함께 2명'이 보인다.
3. 선생님이 고친 것이 학생에게, 학생이 고친 것이 선생님에게 보인다.
4. '학생 편집 잠그기'를 켜면 학생이 고쳐도 선생님 쪽이 바뀌지 않는다.
5. 브라우저 콘솔에 오류가 없다.

교실 서버 (방 파일은 저장소 밖에 둔다):

```bash
npm ci
```

```bash
PORT=3100 DATA_DIR="$(mktemp -d)" node server.js
```

웹 버전:

```bash
python3 -m http.server 3200 -d docs
```

자동 시험(Playwright)을 할 때:

- 주소에 `?test`를 붙이면 화면 루프가 멈추고 `window.T`로 내부 상태를 볼 수 있다. 접속자 정보는 화면 루프에서 보내므로 `T.frame(.11)`을 양쪽에서 직접 불러야 '함께 2명'이 된다.
- 공개 PeerJS 서버에 닿지 않는 환경에서는 npm `peer`를 저장소 밖에 설치해 띄우고, 페이지가 열리기 전에 `window.TTUK_PEER = { host, port, path, secure: false, config: { iceServers: [] } }`를 넣는다. 이 방법은 실제 학교 와이파이에서의 연결까지 확인해 주지는 않는다. 그것은 `check.html`을 두 기기에서 열어 확인한다.

## 저장소와 배포

2026-12-29에 확인한 내용이다.

| 저장소 | 공개 주소 |
| --- | --- |
| `hagwangwi-dotcom/makeground` | https://hagwangwi-dotcom.github.io/makeground/ |
| `makeground/makeground.github.io` | https://makeground.github.io/ |

- 포크 관계가 아닌 별개의 저장소인데, main의 커밋 이력과 해시가 완전히 같다. 같은 커밋을 두 곳에 각각 올려 온 것이다.
- 두 곳 모두 main에 올리면 GitHub Pages가 `docs/`를 자동으로 배포한다. 저장소에 워크플로 파일은 없다. 교실 서버는 이 배포와 관계없이 선생님 컴퓨터에서 실행한다.
- 두 저장소를 자동으로 맞추는 설정은 저장소 안에 없다. 한 곳에만 올리면 다른 사이트는 옛 버전으로 남는다.
- **두 사이트를 모두 최신으로 유지한다(사용자 결정).** 사용자가 main에 올리라고 하면 두 저장소의 main에 같은 커밋을 올리고, 두 곳의 배포 결과를 모두 확인한다.
- 앱 안의 '의견 보내기'와 공식 주소는 `makeground.github.io` 쪽을 가리킨다(`app.js`의 `REPO`, `forClaude`).
- 짧은 간격으로 연달아 올리면 앞 배포가 끝나지 않아 "in progress deployment" 오류로 실패한 적이 있다. 앞 배포가 끝난 뒤 다음을 올리고, 올린 뒤에는 두 저장소의 Actions 결과를 확인한다.

**아직 모르는 것 (추측하지 말고 사용자에게 묻는다)**

- 두 곳에 어떤 방법으로 올리는지, 어느 쪽에 먼저 올리는지
