# 펫 던전

카드로 싸우고, 계약으로 동료를 모아 10층 던전을 내려가는 도트 로그라이크입니다. 브라우저에서 바로 할 수 있고 휴대폰에서도 됩니다.

## 게임 소개

- **카드 전투**: 아군과 적이 스피드 순서로 행동하고, 내 차례에 손패(5장)에서 카드 한 장을 냅니다. 적의 다음 행동이 미리 보입니다.
- **계약**: 계약서 카드로 야생 몬스터를 동료로 만듭니다. 동료의 전용 카드가 덱에 들어옵니다. 파티는 3마리까지.
- **성장과 진화**: 이길 때마다 레벨이 오르고, 조건을 채우면 휴식방에서 진화합니다.
- **9가지 속성**, 상태이상(화상, 독, 마비, 잠듦), 능력치 단계, 지닌 물건 17종, 보스 패널티.
- **메타 진행**: 도감, 해금 스타터, 업적 13개, 승천(난이도 단계) 5단계, 오늘의 던전(모두 같은 시드), 온라인 랭킹.
- **계정**: 이메일로 로그인하면 플레이타임이 계정에 쌓입니다. 로그인 없이 게스트로도 바로 할 수 있어요(기록은 그 기기에만 저장).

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

온라인 랭킹을 켜려면 저장소 **Settings → Secrets and variables → Actions → Variables** 에 다음 두 값을 넣습니다. (공개용 anon 키라 변수로 넣어도 됩니다.)

- `VITE_SUPABASE_URL`
- `VITE_SUPABASE_ANON_KEY`

랭킹 테이블과 플레이타임 테이블(`player_stats`, `add_playtime()`)은 `supabase/schema.sql` 로 만듭니다. Supabase 대시보드의 **Authentication → Sign In / Providers** 에서 Email 로그인을 켜 두세요. 두 값이 없으면 랭킹과 회원 로그인만 꺼지고, 게스트 플레이는 그대로 됩니다.

## 구조

```
src/
  data/     속성 상성, 몬스터, 카드, 지닌 물건, 도트 그림 (모두 데이터)
  engine/   시드 난수, 전투 엔진, 던전 진행 (DOM 없음, 테스트 가능)
  meta/     도감·업적·기록(localStorage), 온라인 랭킹(Supabase REST), 계정·플레이타임(Supabase Auth)
  ui/       화면 그리기, 전투 연출, 효과음(WebAudio)
scripts/sim.ts  자동 플레이 밸런스 시뮬레이터
```

## 라이선스

- 글꼴: [갈무리(Galmuri)](https://github.com/quiple/galmuri), SIL Open Font License 1.1 (`src/fonts/OFL.md`)
