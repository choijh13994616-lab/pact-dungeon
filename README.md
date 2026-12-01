# 펫 던전

카드로 싸우고, 계약으로 동료를 모아 10층 던전을 내려가는 도트 로그라이크입니다. 브라우저에서 바로 할 수 있고 휴대폰에서도 됩니다.

## 게임 소개

- **카드 전투**: 아군과 적이 스피드 순서로 행동하고, 내 차례에 손패(5장)에서 카드 한 장을 냅니다. 적의 다음 행동이 미리 보입니다.
- **계약**: 계약서 카드로 야생 몬스터를 동료로 만듭니다. 동료의 전용 카드가 덱에 들어옵니다. 파티는 3마리까지.
- **성장과 진화**: 이길 때마다 레벨이 오르고, 조건을 채우면 휴식방에서 진화합니다.
- **9가지 속성**, 상태이상(화상, 독, 마비, 잠듦), 능력치 단계, 지닌 물건 17종, 보스 패널티.
- **메타 진행**: 도감, 해금 스타터, 업적 13개, 승천(난이도 단계) 5단계, 오늘의 던전(모두 같은 시드), 온라인 랭킹.
- **계정**: 이메일로 회원가입·로그인·로그아웃. 로그인하면 플레이타임이 계정에 쌓입니다. 로그인 없이 게스트로도 바로 할 수 있어요(기록은 그 기기에만 저장).
- **모험가 게시판**: 누구나 읽고, 로그인한 사람은 글을 쓰고 자기 글을 고치거나 지울 수 있어요.

모든 몬스터, 기술, 도트 그림은 이 게임을 위해 새로 만들었습니다.

## 실행

```bash
npm install
npm run dev
```

| 명령 | 하는 일 |
| --- | --- |
| `npm run dev` | 개발 서버 |
| `npm run build` | 타입 검사 후 `dist/` 에 빌드 |
| `npm run sim -- 100` | 봇이 난이도·스타터별로 100판씩 자동 플레이해 승률을 출력 (밸런스 확인용) |

## 배포 (GitHub Pages)

`main` 에 push 하면 `.github/workflows/deploy.yml` 이 빌드해서 GitHub Pages 에 올립니다. 처음 한 번은 저장소 **Settings → Pages → Source** 를 **GitHub Actions** 로 바꿔 주세요.

### 온라인 기능 켜기 (Supabase)

랭킹, 이메일 회원가입·로그인·로그아웃, 플레이타임, 모험가 게시판은 Supabase 를 씁니다. 설정하지 않아도 게스트 플레이는 그대로 됩니다.

1. Supabase 프로젝트를 만들거나, 일시정지된 프로젝트를 **Restore** 로 재개합니다. (무료 프로젝트는 일주일 동안 요청이 없으면 멈춥니다)
2. **SQL Editor → New query** 에 `supabase/schema.sql` 전체를 붙여 넣고 **Run**. 여러 번 실행해도 안전합니다.
3. **Authentication → Sign In / Providers → Email** 이 켜져 있는지 확인합니다. "Confirm email" 을 켜 두면 가입 후 메일 링크를 눌러야 로그인됩니다.
4. **Authentication → URL Configuration** 에서 Site URL 을 `https://choijh13994616-lab.github.io/pact-dungeon/` 로, Redirect URLs 에 같은 주소와 `http://localhost:5173/` 를 넣습니다.
5. **Project Settings → API Keys** 에서 Project URL 과 anon(또는 publishable) 키를 복사합니다. **service_role / secret 키는 절대 쓰지 마세요.**
6. GitHub 저장소 **Settings → Secrets and variables → Actions → Variables** 에 `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY` 를 넣고 다시 배포합니다. (anon 키는 공개용이라 변수로 넣어도 됩니다)

로컬에서 개발할 때는 견본을 복사해 `.env.local` 을 만들고 같은 두 값을 채웁니다.

```bash
cp .env.example .env.local
```

`.env`, `.env.*`(견본 `.env.example` 만 예외), 키·인증서 파일은 `.gitignore` 에 들어 있어 GitHub 에 올라가지 않습니다.

## 구조

```
src/
  data/     속성 상성, 몬스터, 카드, 지닌 물건, 도트 그림 (모두 데이터)
  engine/   시드 난수, 전투 엔진, 던전 진행 (DOM 없음, 테스트 가능)
  meta/     도감·업적·기록(localStorage), 온라인 랭킹(Supabase REST), 계정·플레이타임(Supabase Auth), 게시판 글(posts)
  ui/       화면 그리기, 전투 연출, 효과음(WebAudio)
scripts/sim.ts  자동 플레이 밸런스 시뮬레이터
```

## 라이선스

- 글꼴: [갈무리(Galmuri)](https://github.com/quiple/galmuri), SIL Open Font License 1.1 (`src/fonts/OFL.md`)
