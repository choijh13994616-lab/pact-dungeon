import './style.css';
import { card as cardDef } from './data/cards';
import { HELD_MAP, type HeldId } from './data/items';
import { SPECIES, STARTERS, species } from './data/species';
import { ELEM_INFO, strongAgainst, weakAgainst } from './data/types';
import { defOf } from './engine/battle';
import { dailySeed, randomSeed } from './engine/rng';
import {
  buy, canEvolve, enterDoor, equip, EVENTS, evolve, finishBattle, newRun, nextFloor, releaseMon, resolveEvent,
  resolvePending, restHeal, restUpgrade, score, takeRewardCard, takeRewardHeld, takeTreasure,
} from './engine/run';
import { DIFF_INFO, FLOORS, PARTY_MAX, monMaxHp, type DeckCard, type Difficulty, type RoomKind, type Run } from './engine/state';
import { ACHIEVEMENTS, finishRunMeta, loadProfile, markCaught, markSeen, saveProfile, type RunRecord } from './meta/profile';
import { fetchBoard, rankingEnabled, submitScore, type BoardRow } from './meta/ranking';
import { BODY_MAX, createPost, deletePost, listPosts, PAGE_SIZE, postsEnabled, TITLE_MAX, updatePost, type Post } from './meta/posts';
import {
  accountsEnabled, consumeAuthRedirect, currentSession, flushPlaytime, formatPlaytime, onSessionLost, playAsGuest, playtimeSeconds, setPlaying,
  signIn, signOut, signUp, startPlaytimeClock,
} from './meta/account';
import { logoEl } from './ui/logo';
import { mountBattle } from './ui/battleView';
import { cardEl, modal, monPanel, toast } from './ui/components';
import { clear, h, remove, save, setSpeed, sleep, store } from './ui/dom';
import { setMuted, sfx } from './ui/sfx';
import { spriteEl } from './ui/sprite';
import { elemChip, heldName, josa, ro } from './ui/text';

const RUN_KEY = 'pact-dungeon/run';

type Screen = 'title' | 'setup' | 'run' | 'dex' | 'records' | 'ach' | 'howto' | 'ranking' | 'board';

const app = {
  profile: loadProfile(),
  run: store<Run | null>(RUN_KEY, null),
  screen: 'title' as Screen,
  result: null as null | { record: RunRecord; newAch: string[]; unlocks: string[]; submitted?: boolean },
};
if (app.run && app.run.v !== 1) app.run = null;
setMuted(app.profile.muted);
setSpeed(app.profile.fast ? 0.55 : 1);

const root = document.getElementById('app')!;

function saveRun() { if (app.run) save(RUN_KEY, app.run); }
function go(s: Screen) { app.screen = s; render(); window.scrollTo(0, 0); }

startPlaytimeClock();
onSessionLost(() => { toast('로그인이 만료됐어요. 다시 로그인해 주세요.'); go('title'); });

function render() {
  clear(root);
  setPlaying(app.screen === 'run');
  switch (app.screen) {
    case 'title': return renderTitle();
    case 'setup': return renderSetup();
    case 'run': return renderRun();
    case 'dex': return renderDex();
    case 'records': return renderRecords();
    case 'ach': return renderAch();
    case 'howto': return renderHowto();
    case 'ranking': return renderRanking();
    case 'board': return renderBoard();
  }
}

// ───────── 타이틀 ─────────

function renderTitle() {
  const p = app.profile;
  const parade = h('div', { class: 'parade' });
  for (const id of ['pongdang', 'ssiatbuk', 'jeongu', 'dotoram', 'teolmung', 'moraege', 'geuneul', 'bitbang']) parade.append(spriteEl(id, 3));
  const today = dailySeed().replace('DAILY-', '');
  const dailyDone = p.dailyPlayed.includes(today);
  const signedIn = !!currentSession();
  root.append(h('div', { class: 'title-screen' },
    logoEl(),
    h('p', { class: 'tagline' }, '카드로 싸우고, 계약으로 동료를 모아 어둠의 던전 10층을 내려가세요'),
    parade,
    signedIn ? accountBar() : null,
    signedIn ? h('div', { class: 'menu' },
      app.run && app.run.phase.t !== 'over' ? h('button', { class: 'btn primary', onclick: () => { sfx.click(); go('run'); } }, `이어하기 (${app.run.floor}층)`) : null,
      h('button', { class: `btn${app.run && app.run.phase.t !== 'over' ? '' : ' primary'}`, onclick: () => { sfx.click(); setupDaily = false; go('setup'); } }, '새 모험'),
      h('button', { class: 'btn', onclick: () => { sfx.click(); setupDaily = true; go('setup'); } }, `오늘의 던전${dailyDone ? ' ✓' : ''}`),
      h('div', { class: 'row', style: 'gap:8px' },
        h('button', { class: 'btn grow', onclick: () => go('dex') }, '도감'),
        h('button', { class: 'btn grow', onclick: () => go('ranking') }, '랭킹'),
        h('button', { class: 'btn grow', onclick: () => go('board') }, '게시판'),
      ),
      h('div', { class: 'row', style: 'gap:8px' },
        h('button', { class: 'btn grow', onclick: () => go('records') }, '기록'),
        h('button', { class: 'btn grow', onclick: () => go('ach') }, '업적'),
        h('button', { class: 'btn grow', onclick: () => go('howto') }, '도움말'),
      ),
      h('div', { class: 'row', style: 'gap:8px' },
        h('button', { class: 'btn sm grow ghost', onclick: () => { p.muted = !p.muted; setMuted(p.muted); saveProfile(p); render(); } }, p.muted ? '소리 꺼짐' : '소리 켜짐'),
        h('button', { class: 'btn sm grow ghost', onclick: () => { p.fast = !p.fast; setSpeed(p.fast ? 0.55 : 1); saveProfile(p); render(); } }, p.fast ? '연출 빠르게' : '연출 보통'),
      ),
    ) : renderGate(),
    signedIn ? h('p', { class: 'footer-note' }, `도감 ${p.caught.length}/${SPECIES.filter((s) => !s.boss).length} · 클리어 ${p.clears.easy + p.clears.normal + p.clears.hard}회 · 승천 ${p.maxAscension}`) : null,
    h('p', { class: 'footer-note' }, '모든 몬스터, 기술, 그림은 이 게임을 위해 새로 만든 것입니다.'),
  ));
}

/** 로그인한 계정(또는 게스트)과 누적 플레이타임 */
function accountBar() {
  const s = currentSession()!;
  const guest = s.kind === 'guest';
  const time = h('span', { class: 'time' }, `⏳ 플레이타임 ${formatPlaytime(playtimeSeconds())}`);
  const timer = setInterval(() => {
    if (!time.isConnected) { clearInterval(timer); return; }
    time.textContent = `⏳ 플레이타임 ${formatPlaytime(playtimeSeconds())}`;
  }, 5000);
  return h('div', { class: 'panel account-bar' },
    h('div', { class: 'avatar' }, spriteEl(guest ? 'teolmung' : 'kongbul', 2)),
    h('div', { class: 'who' },
      h('b', null, guest ? '게스트 모험가' : s.nickname, guest ? h('span', { class: 'badge-guest' }, '이 기기에만 저장') : null),
      time,
    ),
    guest
      ? (accountsEnabled() ? h('button', { class: 'btn sm', onclick: () => { gateMode = 'signin'; signOut().then(render); } }, '로그인') : null)
      : h('button', { class: 'btn sm ghost', onclick: async () => { await signOut(); toast('로그아웃했어요'); render(); } }, '로그아웃'),
  );
}

let gateMode: 'signin' | 'signup' = 'signin';

/** 처음 화면: 계정으로 로그인하거나 게스트로 시작 */
function renderGate() {
  const enabled = accountsEnabled();
  const email = h('input', { class: 'txt', type: 'email', placeholder: '이메일', autocomplete: 'email', disabled: !enabled }) as HTMLInputElement;
  const pw = h('input', { class: 'txt', type: 'password', placeholder: '비밀번호 (6자 이상)', autocomplete: gateMode === 'signin' ? 'current-password' : 'new-password', disabled: !enabled }) as HTMLInputElement;
  const nick = h('input', { class: 'txt', placeholder: '닉네임 (2~12자)', maxLength: 12, value: app.profile.nickname, disabled: !enabled }) as HTMLInputElement;
  const err = h('p', { class: 'err' }, enabled ? '' : '계정 서버가 아직 연결되지 않아 게스트로만 플레이할 수 있어요.');
  const submit = h('button', { class: 'btn primary', type: 'submit', disabled: !enabled }, gateMode === 'signin' ? '로그인' : '가입하고 시작') as HTMLButtonElement;

  const form = h('form', {
    onsubmit: async (e: Event) => {
      e.preventDefault();
      err.textContent = '';
      const em = email.value.trim(), pass = pw.value, nn = nick.value.trim();
      if (!em || !pass) { err.textContent = '이메일과 비밀번호를 입력해 주세요.'; return; }
      if (gateMode === 'signup' && (nn.length < 2 || nn.length > 12)) { err.textContent = '닉네임은 2~12자로 정해 주세요.'; return; }
      submit.disabled = true;
      submit.textContent = '잠시만요...';
      try {
        if (gateMode === 'signin') {
          await signIn(em, pass);
        } else {
          const r = await signUp(em, pass, nn);
          if (r === 'confirm') {
            gateMode = 'signin';
            render();
// 가입 확인 메일 링크로 들어왔을 때 (주소 뒤 #access_token=...) 바로 로그인
const handleAuthLink = () => void consumeAuthRedirect().then((msg) => { if (msg) { toast(msg, 3500); go('title'); } });
handleAuthLink();
window.addEventListener('hashchange', handleAuthLink);
            toast('가입 확인 메일을 보냈어요. 메일의 링크를 누른 뒤 로그인해 주세요.');
            return;
          }
        }
        const s = currentSession();
        if (s?.kind === 'user' && !app.profile.nickname) { app.profile.nickname = s.nickname; saveProfile(app.profile); }
        sfx.door();
        toast(`어서 와요, ${s?.kind === 'user' ? s.nickname : ''}님!`);
        render();
// 가입 확인 메일 링크로 들어왔을 때 (주소 뒤 #access_token=...) 바로 로그인
const handleAuthLink = () => void consumeAuthRedirect().then((msg) => { if (msg) { toast(msg, 3500); go('title'); } });
handleAuthLink();
window.addEventListener('hashchange', handleAuthLink);
      } catch (ex) {
        err.textContent = (ex as Error).message;
        submit.disabled = false;
        submit.textContent = gateMode === 'signin' ? '로그인' : '가입하고 시작';
      }
    },
  },
    email, pw, gateMode === 'signup' ? nick : null, err, submit,
  );

  return h('div', { class: 'panel gate' },
    h('h3', null, '모험가 명부'),
    h('div', { class: 'tabs' },
      h('button', { class: `btn sm${gateMode === 'signin' ? ' on' : ''}`, onclick: () => { gateMode = 'signin'; render(); } }, '로그인'),
      h('button', { class: `btn sm${gateMode === 'signup' ? ' on' : ''}`, onclick: () => { gateMode = 'signup'; render(); } }, '회원가입'),
    ),
    form,
    h('div', { class: 'or' }, '또는'),
    h('button', { class: 'btn guest-btn', onclick: () => { sfx.click(); playAsGuest(); render(); } }, '🐾 게스트로 시작'),
    h('p', { class: 'small mute center', style: 'margin:0' }, '게스트는 기록과 플레이타임이 이 기기에만 저장돼요. 로그인하면 플레이타임이 계정에 쌓여요.'),
  );
}

// ───────── 새 모험 설정 ─────────

let setupDaily = false;
let setupStarter = 'kongbul';
let setupDiff: Difficulty = 'normal';
let setupAsc = 0;

function renderSetup() {
  const p = app.profile;
  const daily = setupDaily;
  const grid = h('div', { class: 'starter-grid' });
  for (const id of STARTERS) {
    const sp = species(id);
    const locked = !p.starters.includes(id);
    const max = 120;
    const stats: [string, number][] = [['HP', sp.base.hp], ['공격', sp.base.atk], ['방어', sp.base.def], ['특공', sp.base.sat], ['특방', sp.base.sdf], ['스피드', sp.base.spe]];
    grid.append(h('div', {
      class: `panel starter${setupStarter === id ? ' sel' : ''}${locked ? ' locked' : ''}`,
      onclick: () => { if (locked) { toast('전구벌레와 계약하거나 한 번 클리어하면 열려요'); return; } sfx.click(); setupStarter = id; render(); },
    },
      spriteEl(id, 4),
      h('h3', null, locked ? '???' : sp.name),
      h('div', { class: 'row', style: 'justify-content:center;gap:4px' }, sp.types.map((t) => elemChip(t))),
      h('p', { class: 'small dim', style: 'margin:0;min-height:54px' }, locked ? '아직 만나지 못한 스타터' : sp.dex),
      h('div', { class: 'stats' }, stats.map(([n, v]) => [h('span', { class: 'dim' }, n), h('div', { class: 'bar' }, h('i', { style: `width:${(v / max) * 100}%` })), h('span', null, v)])),
    ));
  }
  const diffSeg = h('div', { class: 'seg' }, (['easy', 'normal', 'hard'] as Difficulty[]).map((d) =>
    h('button', { class: `btn sm${setupDiff === d ? ' on' : ''}`, disabled: daily, onclick: () => { setupDiff = d; render(); } }, DIFF_INFO[d].name)));
  const ascSeg = h('div', { class: 'seg' }, Array.from({ length: p.maxAscension + 1 }, (_, i) =>
    h('button', { class: `btn sm${setupAsc === i ? ' on' : ''}`, disabled: daily, onclick: () => { setupAsc = i; render(); } }, i === 0 ? '없음' : `승천 ${i}`)));
  const ascDesc = ['', '적이 5% 강해진다', '보스 옆에 부하가 붙는다', '보스 패널티 +1', '적이 더 강해진다', '최고 난도'];

  root.append(h('div', { class: 'col', style: 'gap:14px' },
    h('div', { class: 'row' }, h('button', { class: 'btn sm', onclick: () => go('title') }, '← 뒤로'), h('h2', null, daily ? `오늘의 던전 (${dailySeed().replace('DAILY-', '')})` : '새 모험')),
    daily ? h('p', { class: 'dim', style: 'margin:0' }, '오늘 하루 모든 사람이 같은 던전(같은 갈림길, 같은 적)을 만납니다. 난이도는 보통으로 고정이고 랭킹이 따로 집계돼요.') : null,
    h('h3', null, '스타터를 고르세요'),
    grid,
    h('div', { class: 'panel col' },
      h('div', { class: 'row' }, h('b', { style: 'min-width:64px' }, '난이도'), diffSeg, h('span', { class: 'small dim' }, daily ? '보통 고정' : `적 세기 ×${DIFF_INFO[setupDiff].mult}, 보스 패널티 ${DIFF_INFO[setupDiff].penalties}개, 점수 ×${DIFF_INFO[setupDiff].score}`)),
      p.maxAscension > 0 ? h('div', { class: 'row' }, h('b', { style: 'min-width:64px' }, '승천'), ascSeg, h('span', { class: 'small dim' }, ascDesc[setupAsc] ?? '')) : null,
    ),
    h('button', { class: 'btn primary', style: 'font-size:20px', onclick: startRun }, '던전으로 출발!'),
  ));
}

function startRun() {
  if (!app.profile.starters.includes(setupStarter)) setupStarter = 'kongbul';
  const daily = setupDaily;
  const run = newRun({
    starter: setupStarter, difficulty: daily ? 'normal' : setupDiff, seed: daily ? dailySeed() : randomSeed(),
    daily, ascension: daily ? 0 : setupAsc,
  });
  app.run = run;
  app.result = null;
  markCaught(app.profile, [setupStarter]);
  saveRun();
  sfx.door();
  go('run');
}

// ───────── 모험 화면 ─────────

const ROOM_INFO: Record<RoomKind, { name: string; icon: string; desc: string; color: string }> = {
  battle: { name: '전투', icon: '⚔', desc: '야생 몬스터와 싸운다', color: '#ff8a5a' },
  elite: { name: '강적', icon: '☠', desc: '강한 몬스터. 보상이 좋다', color: '#ff4a6a' },
  rest: { name: '휴식', icon: '☾', desc: '회복하거나 카드를 강화. 진화도 여기서', color: '#6be36b' },
  treasure: { name: '보물', icon: '✦', desc: '지닌 물건이나 골드', color: '#ffd23f' },
  shop: { name: '상점', icon: '¤', desc: '골드로 카드와 물건을 산다', color: '#6ab8ff' },
  event: { name: '???', icon: '?', desc: '무슨 일이 일어날지 모른다', color: '#c8a0ff' },
  boss: { name: '보스', icon: '♛', desc: '던전의 주인', color: '#ff2a4a' },
};

function hud(run: Run) {
  const bar = h('div', { class: 'floorbar' });
  for (let i = 1; i <= FLOORS; i++) bar.append(h('i', { class: i < run.floor ? 'done' : i === run.floor ? 'now' : i === FLOORS ? 'boss' : '' }));
  const party = h('div', { class: 'row', style: 'gap:4px' });
  for (const m of run.party) {
    const r = Math.min(1, Math.max(0, m.hp / monMaxHp(m)));
    party.append(h('div', { title: `${species(m.sp).name} ${m.hp}/${monMaxHp(m)}`, style: `opacity:${m.hp > 0 ? 1 : 0.35}` },
      spriteEl(m.sp, 1), h('div', { class: 'hpbar', style: 'height:5px;border-width:1px;width:32px' }, h('i', { style: `width:${r * 100}%;background:${r > 0.5 ? 'var(--hp-hi)' : r > 0.2 ? 'var(--hp-mid)' : 'var(--hp-lo)'}` }))));
  }
  return h('div', { class: 'panel hud' },
    h('div', { class: 'stat' }, h('b', null, `${run.floor}층`), bar),
    h('div', { class: 'stat gold' }, `¤ ${run.gold}`),
    run.stones ? h('div', { class: 'stat', title: '각성석: 휴식방에서 조건 없이 진화' }, `◆ ${run.stones}`) : null,
    run.daily ? h('span', { class: 'chip gold' }, '오늘의 던전') : h('span', { class: 'chip' }, `${DIFF_INFO[run.difficulty].name}${run.ascension ? ` · 승천 ${run.ascension}` : ''}`),
    h('div', { class: 'grow' }),
    party,
    h('button', { class: 'btn sm', onclick: () => openParty(run) }, '파티'),
    h('button', { class: 'btn sm', onclick: () => openDeck(run) }, `덱 ${run.deck.length}`),
    h('button', { class: 'btn sm ghost', onclick: () => openMenu(run) }, '≡'),
  );
}

function renderRun() {
  const run = app.run;
  if (!run) return go('title');
  const ph = run.phase;
  if (ph.t === 'over') return renderOver(run);
  root.append(hud(run));
  const body = h('div', { class: 'col grow' });
  root.append(body);
  switch (ph.t) {
    case 'doors': return renderDoors(body, run);
    case 'battle':
      return mountBattle(body, {
        run, save: saveRun,
        onSeen: (ids) => markSeen(app.profile, ids),
        openDeck: () => openDeck(run),
        onEnd: () => {
          const caught = run.battle?.pacted.map((id) => run.battle!.enemies.find((e) => e.id === id)!.sp) ?? [];
          finishBattle(run);
          if (caught.length) markCaught(app.profile, caught);
          saveRun();
          render();
// 가입 확인 메일 링크로 들어왔을 때 (주소 뒤 #access_token=...) 바로 로그인
const handleAuthLink = () => void consumeAuthRedirect().then((msg) => { if (msg) { toast(msg, 3500); go('title'); } });
handleAuthLink();
window.addEventListener('hashchange', handleAuthLink);
        },
      });
    case 'reward': return renderReward(body, run);
    case 'rest': return renderRest(body, run);
    case 'treasure': return renderTreasure(body, run);
    case 'shop': return renderShop(body, run);
    case 'event': return renderEvent(body, run);
  }
}

function renderDoors(body: HTMLElement, run: Run) {
  const doors = h('div', { class: 'doors' });
  run.doors.forEach((d, i) => {
    const info = ROOM_INFO[d.kind];
    doors.append(h('button', { class: 'door', style: `--dc:${info.color}`, onclick: () => { sfx.door(); enterDoor(run, i); saveRun(); render(); } },
      h('div', { class: 'arch', style: `color:${info.color}` }, info.icon),
      h('h3', { style: `color:${info.color}` }, info.name),
      h('p', null, info.desc),
    ));
  });
  const lowParty = run.party.some((m) => m.hp <= 0);
  const evoReady = run.party.filter((m) => canEvolve(run, m) === 'cond');
  body.append(...([
    h('div', { class: 'panel' }, h('h2', null, run.floor === FLOORS ? '마지막 층. 던전의 주인이 기다린다.' : `${run.floor}층 갈림길`), h('p', { class: 'dim', style: 'margin:4px 0 0' }, run.floor === FLOORS ? '준비가 되었다면 들어가자.' : '어느 길로 갈까?')),
    doors,
    evoReady.length ? h('p', { class: 'center gold' }, `✨ ${evoReady.map((m) => species(m.sp).name).join(', ')}${josa(species(evoReady[evoReady.length - 1].sp).name, '이', '가')} 진화할 수 있다! 휴식방에 들러 보자.`) : null,
    lowParty ? h('p', { class: 'center', style: 'color:var(--red)' }, '쓰러진 동료가 있다. 휴식방이나 상점에서 회복할 수 있다.') : null,
    run.heldBag.length ? h('p', { class: 'center dim' }, `가방에 지닌 물건 ${run.heldBag.length}개가 있다. `, h('button', { class: 'btn sm', onclick: () => openParty(run) }, '파티에서 장착')) : null,
  ].filter(Boolean) as Node[]));
}

function roomHead(kind: RoomKind, title: string, sub?: string) {
  const info = ROOM_INFO[kind];
  return h('div', { class: 'panel room-head' }, h('div', { class: 'ico', style: `color:${info.color}` }, info.icon), h('div', null, h('h2', null, title), sub ? h('p', { class: 'dim', style: 'margin:2px 0 0' }, sub) : null));
}

function continueBtn(run: Run, label = '다음 층으로 →') {
  return h('button', { class: 'btn primary', style: 'align-self:center;min-width:240px', onclick: () => {
    if (run.pending.length) { openPending(run); return; }
    sfx.click(); nextFloor(run); saveRun(); render();
// 가입 확인 메일 링크로 들어왔을 때 (주소 뒤 #access_token=...) 바로 로그인
const handleAuthLink = () => void consumeAuthRedirect().then((msg) => { if (msg) { toast(msg, 3500); go('title'); } });
handleAuthLink();
window.addEventListener('hashchange', handleAuthLink);
  } }, label);
}

function renderReward(body: HTMLElement, run: Run) {
  const ph = run.phase;
  if (ph.t !== 'reward') return;
  body.append(roomHead(run.room ?? 'battle', '승리!', `¤ ${ph.gold} 골드를 얻었다${ph.stone ? ' · 각성석 ◆ 을 주웠다!' : ''}`));
  const recruited = run.party.filter((m) => ph.recruits.includes(m.uid));
  if (recruited.length) body.append(h('div', { class: 'panel center gold' }, `${recruited.map((m) => species(m.sp).name).join(', ')}${josa(species(recruited[0].sp).name, '이', '가')} 동료가 되었다! 전용 카드가 덱에 들어왔다.`));
  if (ph.cards.length) {
    body.append(h('h3', { class: 'center' }, '카드 한 장을 고르세요'));
    body.append(h('div', { class: 'choice-row' },
      ph.cards.map((c, i) => cardEl(c, { onclick: () => { sfx.card(); takeRewardCard(run, i); saveRun(); render(); } })),
    ));
    body.append(h('button', { class: 'btn sm ghost', style: 'align-self:center', onclick: () => { takeRewardCard(run, null); saveRun(); render(); } }, '건너뛰기'));
  }
  if (ph.held.length) {
    body.append(h('h3', { class: 'center' }, '지닌 물건을 하나 고르세요'));
    body.append(h('div', { class: 'choice-row' }, ph.held.map((id) => heldCard(id, () => { sfx.coin(); takeRewardHeld(run, id); saveRun(); toast(`${heldName(id)}${josa(heldName(id), '을', '를')} 가방에 넣었다. 파티 화면에서 장착하세요`); render(); }))));
    body.append(h('button', { class: 'btn sm ghost', style: 'align-self:center', onclick: () => { takeRewardHeld(run, null); saveRun(); render(); } }, '건너뛰기'));
  }
  if (!ph.cards.length && !ph.held.length) body.append(continueBtn(run));
  if (run.pending.length) setTimeout(() => openPending(run), 50);
}

function heldCard(id: HeldId, onclick: () => void, extra?: Node) {
  const d = HELD_MAP[id];
  return h('button', { class: 'panel item-card', onclick }, h('div', { class: 'big-ico' }, d.icon), h('b', null, d.name), h('span', { class: 'small dim' }, d.desc), extra ?? null);
}

function renderRest(body: HTMLElement, run: Run) {
  const ph = run.phase;
  if (ph.t !== 'rest') return;
  body.append(roomHead('rest', '모닥불', ph.done ? '충분히 쉬었다.' : '한 가지를 할 수 있다. 진화는 따로 할 수 있다.'));
  const evo = run.party.map((m) => ({ m, how: canEvolve(run, m) })).filter((x) => x.how);
  if (evo.length) {
    body.append(h('div', { class: 'mon-row' }, evo.map(({ m, how }) => monPanel(m, h('button', { class: 'btn primary sm', onclick: () => doEvolve(run, m.uid) },
      how === 'cond' ? `✨ ${species(species(m.sp).evo!.to).name}${ro(species(species(m.sp).evo!.to).name)} 진화` : `◆ 각성석으로 진화 (${run.stones}개)`)))));
  }
  if (!ph.done) {
    body.append(h('div', { class: 'choice-row' },
      h('button', { class: 'panel item-card', onclick: () => { sfx.heal(); restHeal(run); saveRun(); render(); } }, h('div', { class: 'big-ico', style: 'color:var(--green)' }, '♥'), h('b', null, '쉬기'), h('span', { class: 'small dim' }, '파티 전체 최대 HP의 50% 회복 (쓰러진 동료도)')),
      h('button', { class: 'panel item-card', onclick: () => pickCard(run, '강화할 카드를 고르세요', (c) => !c.plus, (c) => { restUpgrade(run, c.uid); sfx.buff(); saveRun(); render(); }) }, h('div', { class: 'big-ico' }, '⚒'), h('b', null, '수련'), h('span', { class: 'small dim' }, '카드 한 장을 강화(+)한다')),
    ));
  }
  body.append(continueBtn(run));
}

async function doEvolve(run: Run, uid: number) {
  const m = run.party.find((x) => x.uid === uid)!;
  const from = m.sp;
  const to = species(from).evo!.to;
  const a = spriteEl(from, 5);
  const b = spriteEl(to, 5);
  b.style.visibility = 'hidden';
  const flashEl = h('div', { class: 'flash' });
  const text = h('p', { class: 'center', style: 'font-size:18px' }, `어라...? ${species(from).name}의 모습이...!`);
  const stage = h('div', { class: 'evo-stage' }, a, b, flashEl);
  const box = h('div', { class: 'col', style: 'align-items:stretch' }, stage, text);
  const close = modal(box, { closable: false });
  await sleep(1000);
  a.classList.add('sil'); b.classList.add('sil');
  sfx.evolve();
  const gaps = [380, 320, 260, 220, 180, 150, 120, 100, 80, 70, 60, 60, 50, 50];
  let showB = false;
  for (const g of gaps) {
    showB = !showB;
    a.style.visibility = showB ? 'hidden' : 'visible';
    b.style.visibility = showB ? 'visible' : 'hidden';
    await sleep(g);
  }
  flashEl.classList.add('go');
  await sleep(500);
  evolve(run, uid);
  saveRun();
  markCaught(app.profile, [to]);
  a.remove();
  b.classList.remove('sil');
  b.style.visibility = 'visible';
  sfx.win();
  text.textContent = `${species(from).name}${josa(species(from).name, '은', '는')} ${species(to).name}${ro(species(to).name)} 진화했다!`;
  const learn = species(to).learn.map((id) => cardDef(id).name).join(', ');
  box.append(h('p', { class: 'center dim', style: 'margin:0' }, `새 카드: ${learn}`), h('button', { class: 'btn primary', onclick: () => { close(); render(); } }, '좋아!'));
}

function renderTreasure(body: HTMLElement, run: Run) {
  const ph = run.phase;
  if (ph.t !== 'treasure') return;
  body.append(roomHead('treasure', '보물 상자', ph.taken ? '상자는 비었다.' : '하나만 가져갈 수 있다.'));
  if (!ph.taken) {
    body.append(h('div', { class: 'choice-row' },
      ph.held.map((id) => heldCard(id, () => { sfx.coin(); takeTreasure(run, id); saveRun(); render(); })),
      h('button', { class: 'panel item-card', onclick: () => { sfx.coin(); takeTreasure(run, 'gold'); saveRun(); render(); } }, h('div', { class: 'big-ico' }, '¤'), h('b', null, `${ph.gold} 골드`), h('span', { class: 'small dim' }, '반짝이는 동전 더미')),
    ));
  }
  body.append(continueBtn(run));
}

function renderShop(body: HTMLElement, run: Run) {
  const ph = run.phase;
  if (ph.t !== 'shop') return;
  body.append(roomHead('shop', '떠돌이 상인', '"천천히 둘러보라고. 물건은 확실하니까."'));
  const grid = h('div', { class: 'shop-grid' });
  ph.stock.forEach((it, i) => {
    const afford = run.gold >= it.price;
    const buyBtn = (fn?: () => void) => h('button', { class: 'btn sm', disabled: !afford || it.sold, onclick: fn ?? (() => { if (buy(run, i)) { sfx.coin(); saveRun(); render(); } }) }, it.sold ? '팔림' : h('span', { class: 'price' }, `¤ ${it.price}`));
    let el: HTMLElement;
    switch (it.k) {
      case 'card': el = h('div', { class: 'shop-item' }, cardEl(it.card, { mini: true }), buyBtn()); break;
      case 'held': el = h('div', { class: 'shop-item panel' }, h('div', { class: 'big-ico gold', style: 'font-size:28px' }, HELD_MAP[it.id].icon), h('b', null, HELD_MAP[it.id].name), h('span', { class: 'small dim center' }, HELD_MAP[it.id].desc), buyBtn()); break;
      case 'stone': el = h('div', { class: 'shop-item panel' }, h('div', { style: 'font-size:28px;color:#9ad4ff' }, '◆'), h('b', null, '각성석'), h('span', { class: 'small dim center' }, '휴식방에서 조건 없이 진화'), buyBtn()); break;
      case 'heal': el = h('div', { class: 'shop-item panel' }, h('div', { style: 'font-size:28px;color:var(--green)' }, '♥'), h('b', null, '응급 치료'), h('span', { class: 'small dim center' }, '파티 전체 30% 회복'), buyBtn()); break;
      case 'remove': el = h('div', { class: 'shop-item panel' }, h('div', { style: 'font-size:28px;color:var(--red)' }, '✂'), h('b', null, '카드 제거'), h('span', { class: 'small dim center' }, '덱에서 카드 1장을 뺀다'),
        buyBtn(() => pickCard(run, '뺄 카드를 고르세요', () => true, (c) => { if (buy(run, i, c.uid)) { sfx.coin(); saveRun(); render(); } else toast('덱이 너무 작아요'); }))); break;
    }
    if (it.sold) el.classList.add('sold');
    grid.append(el);
  });
  body.append(grid, continueBtn(run, '상점을 떠난다 →'));
}

function renderEvent(body: HTMLElement, run: Run) {
  const ph = run.phase;
  if (ph.t !== 'event') return;
  const ev = EVENTS.find((e) => e.id === ph.id)!;
  body.append(roomHead('event', ev.title, ev.text));
  if (!ph.resolved) {
    body.append(h('div', { class: 'col' }, ev.options.map((o, i) => {
      const can = !o.can || o.can(run);
      return h('button', { class: 'btn', disabled: !can, style: 'text-align:left', onclick: () => { sfx.click(); resolveEvent(run, i); saveRun(); render(); } },
        h('b', null, o.label), o.hint ? h('span', { class: 'dim small' }, `  ${o.hint}`) : null);
    })));
  } else {
    body.append(h('div', { class: 'panel', style: 'font-size:16px' }, ph.resolved));
    body.append(continueBtn(run));
  }
}

// ───────── 결과 ─────────

function renderOver(run: Run) {
  if (!app.result) {
    const r = finishRunMeta(app.profile, run);
    app.result = { record: r.record, newAch: r.newAch.map((a) => a.name), unlocks: r.unlocks };
  }
  const res = app.result;
  const victory = run.phase.t === 'over' && run.phase.victory;
  const nickInput = h('input', { class: 'txt', maxLength: 12, placeholder: '닉네임 (2~12자)', value: app.profile.nickname || (currentSession()?.kind === 'user' ? (currentSession() as { nickname: string }).nickname : '') }) as HTMLInputElement;
  const submitBox = h('div', { class: 'col' });
  const drawSubmit = () => {
    clear(submitBox);
    if (!rankingEnabled()) { submitBox.append(h('p', { class: 'small mute' }, '온라인 랭킹이 아직 설정되지 않았어요.')); return; }
    if (res.submitted) { submitBox.append(h('p', { class: 'gold' }, '랭킹에 등록했어요!'), h('button', { class: 'btn sm', onclick: () => go('ranking') }, '랭킹 보기')); return; }
    submitBox.append(h('div', { class: 'row' }, nickInput, h('button', { class: 'btn primary', onclick: async () => {
      const nick = nickInput.value.trim();
      if (nick.length < 2) { toast('닉네임은 2자 이상'); return; }
      app.profile.nickname = nick; saveProfile(app.profile);
      try { await submitScore(nick, run, res.record); res.submitted = true; toast('등록 완료!'); } catch (e) { toast('등록 실패: ' + (e as Error).message); }
      drawSubmit();
    } }, '랭킹 등록')));
  };
  drawSubmit();

  root.append(h('div', { class: 'col', style: 'gap:14px;align-items:stretch' },
    h('div', { class: 'panel center col', style: 'align-items:center' },
      h('h1', { style: `color:${victory ? 'var(--gold)' : 'var(--red)'}` }, victory ? '던전 정복!' : '모험 끝'),
      h('p', { class: 'dim', style: 'margin:0' }, victory ? `${species(run.bossId).name}${josa(species(run.bossId).name, '을', '를')} 쓰러뜨렸다!` : `${run.floor}층에서 쓰러졌다...`),
      h('div', { class: 'parade' }, run.party.map((m) => spriteEl(m.sp, 4))),
      h('h2', { class: 'gold' }, `점수 ${res.record.score.toLocaleString()}`),
      h('p', { class: 'small dim', style: 'margin:0' }, `${DIFF_INFO[run.difficulty].name}${run.ascension ? ` 승천 ${run.ascension}` : ''} · 전투 ${run.stats.battles} · 강적 ${run.stats.elites} · 계약 ${run.stats.captured.length} · 진화 ${run.stats.evolved.length} · ${run.stats.turns}라운드 · 시드 ${run.seed}`),
    ),
    res.unlocks.length || res.newAch.length ? h('div', { class: 'panel col' },
      res.unlocks.map((u) => h('div', { class: 'gold' }, `🔓 ${u}`)),
      res.newAch.map((a) => h('div', null, `🏆 업적 달성: ${a}`)),
    ) : null,
    h('div', { class: 'panel col' }, h('h3', null, '온라인 랭킹'), submitBox),
    h('div', { class: 'row', style: 'justify-content:center' },
      h('button', { class: 'btn primary', onclick: () => { app.run = null; remove(RUN_KEY); app.result = null; setupDaily = false; go('setup'); } }, '다시 도전'),
      h('button', { class: 'btn', onclick: () => { app.run = null; remove(RUN_KEY); app.result = null; go('title'); } }, '타이틀로'),
    ),
  ));
}

// ───────── 모달: 덱, 파티, 메뉴, 대기 몬스터 ─────────

function openDeck(run: Run) {
  const sorted = [...run.deck].sort((a, b) => cardDef(a.id).kind.localeCompare(cardDef(b.id).kind) || a.id.localeCompare(b.id));
  modal(h('div', { class: 'col' }, h('h2', null, `덱 (${run.deck.length}장)`), h('div', { class: 'card-grid' }, sorted.map((c) => cardEl(c, { mini: true })))));
}

function pickCard(run: Run, title: string, filter: (c: DeckCard) => boolean, onPick: (c: DeckCard) => void) {
  let close = () => {};
  const grid = h('div', { class: 'card-grid' }, run.deck.filter(filter).map((c) => cardEl(c, { mini: true, onclick: () => { close(); onPick(c); } })));
  close = modal(h('div', { class: 'col' }, h('h2', null, title), grid));
}

function openParty(run: Run) {
  let close = () => {};
  const inBattle = run.phase.t === 'battle';
  const content = h('div', { class: 'col' });
  const draw = () => {
    clear(content);
    content.append(h('h2', null, '파티'));
    for (const m of run.party) {
      const ctrl = h('div', { class: 'row', style: 'gap:6px' });
      if (!inBattle) {
        if (m.held) ctrl.append(h('button', { class: 'btn sm', onclick: () => { equip(run, m.uid, null); saveRun(); draw(); } }, '물건 빼기'));
        for (const it of run.heldBag) ctrl.append(h('button', { class: 'btn sm', title: HELD_MAP[it].desc, onclick: () => { equip(run, m.uid, it); saveRun(); sfx.click(); draw(); } }, `${HELD_MAP[it].icon} ${HELD_MAP[it].name} 장착`));
        if (run.party.length > 1) ctrl.append(h('button', { class: 'btn sm danger', onclick: () => { if (confirm(`${species(m.sp).name}${josa(species(m.sp).name, '을', '를')} 떠나보낼까요? 전용 카드도 덱에서 빠집니다.`)) { releaseMon(run, m.uid); saveRun(); draw(); } } }, '떠나보내기'));
      }
      content.append(monPanel(m, ctrl));
    }
    if (run.heldBag.length) content.append(h('p', { class: 'dim small' }, `가방: ${run.heldBag.map((i) => HELD_MAP[i].name).join(', ')}`));
    if (inBattle) content.append(h('p', { class: 'dim small' }, '전투 중에는 장비를 바꿀 수 없어요.'));
  };
  draw();
  close = modal(content, { onClose: () => render() });
  void close;
}

function openPending(run: Run) {
  const p = run.pending[0];
  if (!p) return;
  let close = () => {};
  const sp = species(p.sp);
  close = modal(h('div', { class: 'col' },
    h('h2', null, `${sp.name}${josa(sp.name, '이', '가')} 동료가 되고 싶어 한다!`),
    h('p', { class: 'dim', style: 'margin:0' }, `파티는 ${PARTY_MAX}마리까지예요. 누군가와 바꾸거나 보내 줄 수 있어요.`),
    monPanel(p),
    h('h3', null, '누구와 바꿀까?'),
    h('div', { class: 'mon-row' }, run.party.map((m) => monPanel(m, h('button', { class: 'btn sm', onclick: () => { close(); resolvePending(run, p.uid, m.uid); saveRun(); render(); if (run.pending.length) openPending(run); } }, `${species(m.sp).name}${josa(species(m.sp).name, '과', '와')} 바꾸기`)))),
    h('button', { class: 'btn', onclick: () => { close(); resolvePending(run, p.uid, null); saveRun(); render(); if (run.pending.length) openPending(run); } }, `${sp.name}${josa(sp.name, '을', '를')} 보내 준다`),
  ), { closable: false });
}

function openMenu(run: Run) {
  let close = () => {};
  const p = app.profile;
  close = modal(h('div', { class: 'col' },
    h('h2', null, '메뉴'),
    h('p', { class: 'small dim', style: 'margin:0' }, `시드 ${run.seed} · ${DIFF_INFO[run.difficulty].name}`),
    h('p', { class: 'small gold', style: 'margin:0' }, `⏳ 플레이타임 ${formatPlaytime(playtimeSeconds())}`),
    h('button', { class: 'btn', onclick: () => { p.muted = !p.muted; setMuted(p.muted); saveProfile(p); close(); openMenu(run); } }, p.muted ? '소리 켜기' : '소리 끄기'),
    h('button', { class: 'btn', onclick: () => { p.fast = !p.fast; setSpeed(p.fast ? 0.55 : 1); saveProfile(p); close(); openMenu(run); } }, p.fast ? '연출 보통으로' : '연출 빠르게'),
    h('button', { class: 'btn', onclick: () => { close(); showTypeChart(); } }, '상성표 보기'),
    h('button', { class: 'btn', onclick: () => { close(); void flushPlaytime(); go('title'); } }, '타이틀로 (자동 저장됨)'),
    h('button', { class: 'btn danger', onclick: () => { if (confirm('이번 모험을 포기할까요? 기록은 남습니다.')) { close(); run.phase = { t: 'over', victory: false }; run.battle = null; saveRun(); render(); } } }, '모험 포기'),
  ));
}

function showTypeChart() {
  const rows = Object.entries(ELEM_INFO).map(([k, v]) => h('tr', null,
    h('td', null, elemChip(k as never)),
    h('td', null, strongAgainst(k as never).map((e) => elemChip(e, true))),
    h('td', null, weakAgainst(k as never).map((e) => elemChip(e, true))),
    void v,
  ));
  modal(h('div', { class: 'col' }, h('h2', null, '속성 상성'), h('p', { class: 'small dim', style: 'margin:0' }, '공격 속성 기준. 강하면 1.6배, 약하면 0.6배. 같은 속성 기술은 1.2배.'),
    h('table', { class: 'rank' }, h('tr', null, h('th', null, '공격'), h('th', null, '강함 ×1.6'), h('th', null, '약함 ×0.6')), rows)));
}

// ───────── 도감, 기록, 업적, 도움말, 랭킹 ─────────

function renderDex() {
  const p = app.profile;
  const list = SPECIES.filter((s) => !s.boss);
  const grid = h('div', { class: 'dex-grid' });
  list.forEach((s, i) => {
    const caught = p.caught.includes(s.id);
    const seen = caught || p.seen.includes(s.id);
    grid.append(h('div', { class: 'panel dex-entry', onclick: () => seen && modal(h('div', { class: 'col', style: 'align-items:center;text-align:center' },
      spriteEl(s.id, 6), h('h2', null, s.name), h('div', { class: 'row' }, s.types.map((t) => elemChip(t))), h('p', null, caught ? s.dex : '아직 계약하지 못해 자세히 모른다.'),
      s.evo ? h('p', { class: 'small dim' }, `${species(s.evo.to).name}${ro(species(s.evo.to).name)} 진화 (${s.evo.floor}층 이상, 승리 ${s.evo.wins}회)`) : null)) },
      h('span', { class: 'no' }, `No.${String(i + 1).padStart(3, '0')}`),
      spriteEl(s.id, 3, { silhouette: !seen }),
      h('b', null, seen ? s.name : '???'),
      seen ? h('div', { class: 'row', style: 'gap:3px;justify-content:center' }, s.types.map((t) => elemChip(t, true))) : null,
      h('span', { class: `small ${caught ? 'gold' : 'mute'}` }, caught ? '계약함' : seen ? '만남' : ''),
    ));
  });
  root.append(h('div', { class: 'col' },
    h('div', { class: 'row' }, h('button', { class: 'btn sm', onclick: () => go('title') }, '← 뒤로'), h('h2', null, `도감 ${p.caught.filter((id) => list.some((s) => s.id === id)).length}/${list.length}`)),
    grid,
    h('h3', null, '보스'),
    h('div', { class: 'dex-grid' }, SPECIES.filter((s) => s.boss).map((s) => {
      const seen = p.seen.includes(s.id);
      return h('div', { class: 'panel dex-entry' }, spriteEl(s.id, 2, { silhouette: !seen }), h('b', null, seen ? s.name : '???'), seen ? h('p', { class: 'small dim', style: 'margin:0' }, s.dex) : null);
    })),
  ));
}

function renderRecords() {
  const p = app.profile;
  const rows = p.records.map((r, i) => h('tr', null,
    h('td', { class: 'num cell-rank' }, i + 1),
    h('td', { class: 'num gold cell-score', 'data-label': '점수' }, r.score.toLocaleString()),
    h('td', { 'data-label': '결과' }, r.victory ? '정복' : `${r.floor}층`),
    h('td', { 'data-label': '난이도' }, `${r.daily ? '오늘의 던전' : DIFF_INFO[r.difficulty].name}${r.ascension ? ` 승천${r.ascension}` : ''}`),
    h('td', { class: 'cell-party' }, h('div', { class: 'row', style: 'gap:2px' }, r.party.map((sp) => spriteEl(sp, 1)))),
    h('td', { class: 'small dim', 'data-label': '날짜' }, new Date(r.date).toLocaleDateString('ko-KR')),
  ));
  root.append(h('div', { class: 'col' },
    h('div', { class: 'row' }, h('button', { class: 'btn sm', onclick: () => go('title') }, '← 뒤로'), h('h2', null, '내 기록')),
    h('p', { class: 'dim', style: 'margin:0' }, `총 ${p.totalRuns}판 · 클리어 쉬움 ${p.clears.easy} / 보통 ${p.clears.normal} / 어려움 ${p.clears.hard}`),
    h('div', { class: 'panel' }, p.records.length ? h('table', { class: 'rank stack' }, h('tr', null, ['#', '점수', '결과', '난이도', '파티', '날짜'].map((t) => h('th', null, t))), rows) : h('p', { class: 'dim' }, '아직 기록이 없어요.')),
  ));
}

function renderAch() {
  const p = app.profile;
  root.append(h('div', { class: 'col' },
    h('div', { class: 'row' }, h('button', { class: 'btn sm', onclick: () => go('title') }, '← 뒤로'), h('h2', null, `업적 ${p.achievements.length}/${ACHIEVEMENTS.length}`)),
    h('div', { class: 'col' }, ACHIEVEMENTS.map((a) => {
      const got = p.achievements.includes(a.id);
      return h('div', { class: 'panel row', style: got ? '' : 'opacity:.5' }, h('span', { style: 'font-size:24px' }, got ? '🏆' : '🔒'), h('div', null, h('b', { class: got ? 'gold' : '' }, a.name), h('div', { class: 'small dim' }, a.desc)));
    })),
  ));
}

function renderHowto() {
  const sec = (t: string, ...lines: (string | Node)[]) => h('div', { class: 'panel col', style: 'gap:6px' }, h('h3', null, t), lines.map((l) => h('div', null, l)));
  root.append(h('div', { class: 'col' },
    h('div', { class: 'row' }, h('button', { class: 'btn sm', onclick: () => go('title') }, '← 뒤로'), h('h2', null, '도움말')),
    sec('목표', '10층 던전을 내려가 마지막 층의 보스를 쓰러뜨리세요. 파티가 모두 쓰러지면 끝입니다.'),
    sec('전투', '아군과 적이 스피드 순서로 한 번씩 행동합니다. 내 몬스터 차례가 오면 손패에서 카드 한 장을 냅니다.',
      '손패는 라운드마다 5장까지 채워지고, 덱이 비면 버린 카드를 섞어 다시 씁니다.',
      '카드 아래에 누가 쓸 수 있는지 적혀 있어요. 계열 전용, 속성 전용, 공용이 있습니다. 낼 카드가 없으면 기본 공격을 하세요.',
      '적 머리 위에 다음 행동이 보입니다. 위험한 공격은 보호막이나 회복으로 대비하세요.',
      '단축키: 숫자 1~5로 카드 선택, Esc로 취소.'),
    sec('계약', '계약서 카드로 야생 몬스터를 동료로 만들 수 있어요. HP가 낮을수록, 상태이상일수록 잘 됩니다. 보스와는 계약할 수 없습니다.',
      '동료가 되면 그 몬스터의 전용 카드가 덱에 들어옵니다. 파티는 3마리까지.'),
    sec('성장과 진화', '전투에서 이길 때마다 레벨이 올라 조금씩 강해집니다.',
      '정해진 층 이상에서 승리 횟수를 채우면 휴식방에서 진화할 수 있어요. 각성석이 있으면 조건 없이 진화합니다.'),
    sec('상성', h('button', { class: 'btn sm', onclick: showTypeChart }, '상성표 보기'), '강한 상성은 1.6배, 약한 상성은 0.6배. 몬스터와 같은 속성의 기술은 1.2배.'),
    sec('상태이상', '화상: 라운드마다 1/16 피해, 물리 공격 절반 · 독: 라운드마다 1/8 피해 · 마비: 스피드 절반, 25% 확률로 행동 못 함 · 잠듦: 1~2턴 행동 못 함'),
    sec('계정과 플레이타임', '로그인하면 모험 화면에 있는 동안의 플레이타임이 계정에 쌓입니다. 게스트는 이 기기에만 저장돼요.', '3분 넘게 조작이 없거나 다른 탭을 보고 있으면 시간이 멈춥니다.'),
    sec('만든 사람', '모든 몬스터, 기술, 도트 그림은 이 게임을 위해 새로 만들었습니다. 글꼴: 갈무리(Galmuri, SIL OFL).'),
  ));
}

// ───────── 모험가 게시판 ─────────

function renderBoard() {
  const s = currentSession();
  const me = s?.kind === 'user' ? s : null;
  const list = h('div', { class: 'col' });
  const more = h('button', { class: 'btn sm ghost', style: 'align-self:center' }, '더 보기');
  let posts: Post[] = [];
  let editing: string | null = null;

  const fmt = (iso: string) => new Date(iso).toLocaleString('ko-KR', { year: 'numeric', month: 'numeric', day: 'numeric', hour: '2-digit', minute: '2-digit' });

  function editor(init: { title: string; body: string }, label: string, onSave: (t: string, b: string) => Promise<void>, onCancel?: () => void) {
    const title = h('input', { class: 'txt', placeholder: `제목 (${TITLE_MAX}자까지)`, maxLength: TITLE_MAX, value: init.title }) as HTMLInputElement;
    const body = h('textarea', { class: 'txt', placeholder: '던전에서 있었던 일, 공략, 자랑... 자유롭게 남겨 주세요', maxLength: BODY_MAX }) as HTMLTextAreaElement;
    body.value = init.body;
    const count = h('span', { class: 'small mute' }, `${body.value.length}/${BODY_MAX}`);
    body.addEventListener('input', () => { count.textContent = `${body.value.length}/${BODY_MAX}`; });
    const save = h('button', { class: 'btn primary sm', type: 'submit' }, label) as HTMLButtonElement;
    return h('form', {
      class: 'col post-form',
      onsubmit: async (e: Event) => {
        e.preventDefault();
        const t = title.value.trim(), b = body.value.trim();
        if (!t || !b) { toast('제목과 내용을 모두 써 주세요'); return; }
        save.disabled = true;
        try { await onSave(t, b); } catch (err) { toast((err as Error).message); save.disabled = false; }
      },
    },
      title, body,
      h('div', { class: 'row' }, count, h('div', { class: 'grow' }), onCancel ? h('button', { class: 'btn sm ghost', type: 'button', onclick: onCancel }, '취소') : null, save),
    );
  }

  function postEl(p: Post) {
    const mine = me?.userId === p.user_id;
    if (editing === p.id) {
      return h('div', { class: 'panel post' }, editor(p, '수정 완료', async (t, b) => {
        const np = await updatePost(p.id, t, b);
        posts = posts.map((x) => (x.id === p.id ? np : x));
        editing = null; drawList(); toast('글을 고쳤어요');
      }, () => { editing = null; drawList(); }));
    }
    const edited = new Date(p.updated_at).getTime() - new Date(p.created_at).getTime() > 1000;
    return h('article', { class: `panel post${mine ? ' mine' : ''}` },
      h('div', { class: 'row', style: 'gap:6px;align-items:baseline' },
        h('h3', { class: 'grow' }, p.title),
        mine ? h('button', { class: 'btn sm ghost', onclick: () => { editing = p.id; drawList(); } }, '수정') : null,
        mine ? h('button', { class: 'btn sm danger', onclick: async () => {
          if (!confirm('이 글을 지울까요? 되돌릴 수 없어요.')) return;
          try { await deletePost(p.id); posts = posts.filter((x) => x.id !== p.id); drawList(); toast('글을 지웠어요'); } catch (err) { toast((err as Error).message); }
        } }, '삭제') : null,
      ),
      h('div', { class: 'small dim' }, h('b', { class: mine ? 'gold' : '' }, p.nickname), ` · ${fmt(p.created_at)}${edited ? ' (수정됨)' : ''}`),
      h('p', { class: 'post-body' }, p.body),
    );
  }

  function drawList() {
    clear(list);
    if (!posts.length) { list.append(h('div', { class: 'panel' }, h('p', { class: 'dim', style: 'margin:0' }, '아직 글이 없어요. 첫 글을 남겨 보세요!'))); return; }
    for (const p of posts) list.append(postEl(p));
  }

  async function load(reset: boolean) {
    more.disabled = true;
    try {
      const page = await listPosts(reset ? 0 : posts.length);
      posts = reset ? page : [...posts, ...page];
      drawList();
      more.classList.toggle('hidden', page.length < PAGE_SIZE);
    } catch (err) {
      clear(list);
      list.append(h('div', { class: 'panel' }, h('p', { class: 'dim', style: 'margin:0' }, `글을 불러오지 못했어요: ${(err as Error).message}`)));
      more.classList.add('hidden');
    }
    more.disabled = false;
  }
  more.addEventListener('click', () => void load(false));

  let compose: Node;
  if (!postsEnabled()) {
    compose = h('div', { class: 'panel' }, h('p', { class: 'dim', style: 'margin:0' }, '게시판 서버가 아직 연결되지 않았어요.'));
  } else if (!me) {
    compose = h('div', { class: 'panel row' },
      h('span', { class: 'grow dim' }, '글을 쓰려면 로그인이 필요해요. 읽기는 누구나 할 수 있어요.'),
      h('button', { class: 'btn sm primary', onclick: async () => { gateMode = 'signin'; await signOut(); go('title'); } }, '로그인하러 가기'),
    );
  } else {
    const box = h('div', { class: 'panel col' }, h('b', null, `✎ ${me.nickname}의 새 글`));
    const reset = () => { clear(box); box.append(h('b', null, `✎ ${me.nickname}의 새 글`), editor({ title: '', body: '' }, '등록', async (t, b) => {
      const np = await createPost(t, b);
      posts = [np, ...posts];
      drawList(); reset(); toast('글을 올렸어요!'); sfx.coin();
    })); };
    reset();
    compose = box;
  }

  root.append(h('div', { class: 'col board' },
    h('div', { class: 'row' }, h('button', { class: 'btn sm', onclick: () => go('title') }, '← 뒤로'), h('h2', null, '모험가 게시판')),
    compose,
    list,
    more,
  ));
  if (postsEnabled()) { list.append(h('p', { class: 'dim center' }, '불러오는 중...')); void load(true); } else more.classList.add('hidden');
}

async function renderRanking() {
  const box = h('div', { class: 'panel' }, h('p', { class: 'dim' }, '불러오는 중...'));
  let tab: 'all' | 'daily' = rankTab;
  const tabs = h('div', { class: 'seg' },
    h('button', { class: `btn sm${tab === 'all' ? ' on' : ''}`, onclick: () => { rankTab = 'all'; render(); } }, '전체 최고 점수'),
    h('button', { class: `btn sm${tab === 'daily' ? ' on' : ''}`, onclick: () => { rankTab = 'daily'; render(); } }, `오늘의 던전 (${dailySeed().replace('DAILY-', '')})`),
  );
  root.append(h('div', { class: 'col' },
    h('div', { class: 'row' }, h('button', { class: 'btn sm', onclick: () => go('title') }, '← 뒤로'), h('h2', null, '랭킹')),
    tabs, box,
  ));
  if (!rankingEnabled()) { clear(box); box.append(h('p', { class: 'dim' }, '온라인 랭킹이 아직 설정되지 않았어요.')); return; }
  let rows: BoardRow[];
  try { rows = await fetchBoard(tab === 'daily' ? dailySeed() : null); } catch (e) { clear(box); box.append(h('p', { class: 'dim' }, '랭킹을 불러오지 못했어요: ' + (e as Error).message)); return; }
  clear(box);
  if (!rows.length) { box.append(h('p', { class: 'dim' }, '아직 기록이 없어요. 첫 번째 주인공이 되어 보세요!')); return; }
  box.append(h('table', { class: 'rank stack' },
    h('tr', null, ['#', '닉네임', '점수', '결과', '난이도', '파티'].map((t) => h('th', null, t))),
    rows.map((r, i) => h('tr', { class: r.nickname === app.profile.nickname ? 'me' : '' },
      h('td', { class: 'num cell-rank' }, i + 1), h('td', { 'data-label': '닉네임' }, r.nickname), h('td', { class: 'num gold cell-score', 'data-label': '점수' }, r.score.toLocaleString()),
      h('td', { 'data-label': '결과' }, r.victory ? '정복' : `${r.floor}층`), h('td', { 'data-label': '난이도' }, `${DIFF_INFO[r.difficulty as Difficulty]?.name ?? r.difficulty}${r.ascension ? ` 승천${r.ascension}` : ''}`),
      h('td', { class: 'cell-party' }, h('div', { class: 'row', style: 'gap:2px' }, (r.party ?? []).filter((sp) => SPECIES.some((s) => s.id === sp)).map((sp) => spriteEl(sp, 1))))))));
}
let rankTab: 'all' | 'daily' = 'all';

// 점수 미리보기용 (콘솔 디버그)
(window as unknown as { __pd: unknown }).__pd = { app, score, defOf };

render();
// 가입 확인 메일 링크로 들어왔을 때 (주소 뒤 #access_token=...) 바로 로그인
const handleAuthLink = () => void consumeAuthRedirect().then((msg) => { if (msg) { toast(msg, 3500); go('title'); } });
handleAuthLink();
window.addEventListener('hashchange', handleAuthLink);
