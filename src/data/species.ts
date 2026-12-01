import type { Elem } from './types';

export interface Base { hp: number; atk: number; def: number; sat: number; sdf: number; spe: number }

export interface SpeciesDef {
  id: string;
  name: string;
  /** 진화 계열 이름 (계열 전용 카드에 쓰임) */
  line: string;
  stage: 1 | 2 | 3;
  types: Elem[];
  base: Base;
  /** 진화: 도달 층과 승리 횟수 조건 (각성석이면 조건 무시) */
  evo?: { to: string; floor: number; wins: number };
  /** 이 단계가 되면(또는 합류하면) 덱에 들어오는 카드 */
  learn: string[];
  /** 적으로 나올 때 쓰는 기술 */
  moves: string[];
  /** 계약(포획) 난이도: 높을수록 쉬움 */
  pact: number;
  /** 야생 등장 층 범위 (없으면 야생으로 안 나옴) */
  wild?: [number, number];
  boss?: boolean;
  dex: string;
}

const S = (d: SpeciesDef) => d;

export const SPECIES: SpeciesDef[] = [
  // ───── 스타터: 불꽃 ─────
  S({ id: 'kongbul', name: '콩불', line: 'kongbul', stage: 1, types: ['fire'],
      base: { hp: 50, atk: 55, def: 48, sat: 64, sdf: 50, spe: 66 }, evo: { to: 'hwareung', floor: 4, wins: 3 },
      learn: ['ember_tail', 'ash_breath'], moves: ['ember_tail', 'ash_breath'], pact: 0.5,
      dex: '꼬리 끝 불씨가 기분에 따라 커졌다 작아졌다 한다. 추우면 친구 품으로 파고든다.' }),
  S({ id: 'hwareung', name: '화르릉', line: 'kongbul', stage: 2, types: ['fire'],
      base: { hp: 60, atk: 70, def: 56, sat: 82, sdf: 62, spe: 82 }, evo: { to: 'yeomhwaho', floor: 8, wins: 7 },
      learn: ['flame_whirl', 'heat_up'], moves: ['ember_tail', 'flame_whirl', 'heat_up'], pact: 0.3,
      dex: '목둘레 불꽃 갈기가 다 자라면 바위도 녹일 만큼 뜨거워진다.' }),
  S({ id: 'yeomhwaho', name: '염화호', line: 'kongbul', stage: 3, types: ['fire', 'light'],
      base: { hp: 80, atk: 86, def: 74, sat: 112, sdf: 84, spe: 100 },
      learn: ['sun_tail', 'corona'], moves: ['sun_tail', 'corona', 'flame_whirl'], pact: 0.1,
      dex: '세 갈래 꼬리가 작은 태양처럼 빛난다. 밤에도 그 주변만은 낮처럼 밝다.' }),

  // ───── 스타터: 물 ─────
  S({ id: 'pongdang', name: '퐁당', line: 'pongdang', stage: 1, types: ['water'],
      base: { hp: 52, atk: 50, def: 54, sat: 56, sdf: 56, spe: 50 }, evo: { to: 'chalrang', floor: 4, wins: 3 },
      learn: ['bubble_shot', 'fin_slap'], moves: ['bubble_shot', 'fin_slap'], pact: 0.5,
      dex: '머리의 분홍 아가미로 물속 기분을 읽는다. 늘 웃는 얼굴이지만 화나면 물을 뿜는다.' }),
  S({ id: 'chalrang', name: '찰랑이', line: 'pongdang', stage: 2, types: ['water'],
      base: { hp: 70, atk: 66, def: 70, sat: 72, sdf: 72, spe: 62 }, evo: { to: 'padoryong', floor: 8, wins: 7 },
      learn: ['foam_veil', 'rapid_rush'], moves: ['bubble_shot', 'rapid_rush', 'foam_veil'], pact: 0.3,
      dex: '두 발로 서서 걷기 시작했다. 꼬리 지느러미로 물살을 만들어 동료를 지킨다.' }),
  S({ id: 'padoryong', name: '파도룡', line: 'pongdang', stage: 3, types: ['water', 'shadow'],
      base: { hp: 96, atk: 84, def: 88, sat: 98, sdf: 92, spe: 74 },
      learn: ['abyss_wave', 'dark_current', 'tide_heal'], moves: ['abyss_wave', 'dark_current', 'rapid_rush'], pact: 0.1,
      dex: '빛이 닿지 않는 바다 밑에서 태어난 용. 몸의 무늬가 파도처럼 일렁인다.' }),

  // ───── 스타터: 풀 ─────
  S({ id: 'ssiatbuk', name: '씨앗북', line: 'ssiatbuk', stage: 1, types: ['grass'],
      base: { hp: 58, atk: 52, def: 64, sat: 50, sdf: 56, spe: 38 }, evo: { to: 'deonggulbuk', floor: 4, wins: 3 },
      learn: ['seed_toss', 'shell_bash', 'iron_guard'], moves: ['seed_toss', 'shell_bash'], pact: 0.5,
      dex: '등딱지에 심긴 씨앗은 주인과 함께 자란다. 느리지만 한번 버티면 꿈쩍도 않는다.' }),
  S({ id: 'deonggulbuk', name: '덩굴북', line: 'ssiatbuk', stage: 2, types: ['grass'],
      base: { hp: 76, atk: 68, def: 82, sat: 62, sdf: 72, spe: 44 }, evo: { to: 'gomokbuk', floor: 8, wins: 7 },
      learn: ['vine_lash', 'photosynth'], moves: ['vine_lash', 'seed_toss', 'iron_guard'], pact: 0.3,
      dex: '등의 덤불에서 뻗은 덩굴을 손처럼 쓴다. 볕 좋은 날엔 하루 종일 잠만 잔다.' }),
  S({ id: 'gomokbuk', name: '고목거북', line: 'ssiatbuk', stage: 3, types: ['grass', 'earth'],
      base: { hp: 104, atk: 92, def: 106, sat: 70, sdf: 88, spe: 46 },
      learn: ['root_quake', 'forest_bless'], moves: ['root_quake', 'vine_lash', 'forest_bless'], pact: 0.1,
      dex: '등에 백 년 묵은 나무를 지고 다닌다. 작은 몬스터들이 그 나무에 둥지를 튼다.' }),

  // ───── 해금 스타터 겸 야생: 전기 ─────
  S({ id: 'jeongu', name: '전구벌레', line: 'jeongu', stage: 1, types: ['spark'],
      base: { hp: 50, atk: 42, def: 48, sat: 68, sdf: 54, spe: 70 }, evo: { to: 'beongae', floor: 4, wins: 3 },
      learn: ['bulb_flash', 'silk_string'], moves: ['bulb_flash', 'shock_needle', 'silk_string'], pact: 0.6, wild: [1, 5],
      dex: '꽁무니의 전구로 어두운 동굴을 밝힌다. 배가 고프면 불빛이 깜빡인다.' }),
  S({ id: 'beongae', name: '번개나방', line: 'jeongu', stage: 2, types: ['spark', 'gale'],
      base: { hp: 64, atk: 52, def: 58, sat: 98, sdf: 70, spe: 104 },
      learn: ['storm_wing', 'thunder_dust'], moves: ['thunder_dust', 'storm_wing', 'volt_net'], pact: 0.3, wild: [5, 10],
      dex: '날개를 비빌 때마다 작은 번개가 튄다. 폭풍우 치는 밤에 떼 지어 춤춘다.' }),

  // ───── 야생 ─────
  S({ id: 'teolmung', name: '털뭉치', line: 'teolmung', stage: 1, types: ['normal'],
      base: { hp: 60, atk: 48, def: 40, sat: 36, sdf: 40, spe: 52 }, evo: { to: 'teolbok', floor: 5, wins: 4 },
      learn: ['headbutt', 'roar'], moves: ['headbutt', 'roar', 'swift_strike'], pact: 0.8, wild: [1, 4],
      dex: '굴러다니는 털 뭉치. 가끔 안에서 간식 부스러기가 나온다.' }),
  S({ id: 'teolbok', name: '털복숭', line: 'teolmung', stage: 2, types: ['normal'],
      base: { hp: 98, atk: 82, def: 64, sat: 46, sdf: 60, spe: 64 },
      learn: ['mega_slam', 'focus'], moves: ['headbutt', 'mega_slam', 'focus'], pact: 0.35, wild: [4, 10],
      dex: '털이 너무 많아서 화가 났는지 웃는지 아무도 모른다.' }),
  S({ id: 'jogyak', name: '조약돌이', line: 'jogyak', stage: 1, types: ['earth'],
      base: { hp: 48, atk: 64, def: 78, sat: 30, sdf: 38, spe: 28 }, evo: { to: 'bawi', floor: 5, wins: 4 },
      learn: ['rock_throw', 'guard_stance'], moves: ['rock_throw', 'headbutt'], pact: 0.6, wild: [1, 5],
      dex: '냇가 조약돌인 척하다가 밟히면 화를 낸다.' }),
  S({ id: 'bawi', name: '바위장군', line: 'jogyak', stage: 2, types: ['earth'],
      base: { hp: 82, atk: 98, def: 112, sat: 40, sdf: 54, spe: 36 },
      learn: ['ground_rumble', 'quake_stomp'], moves: ['rock_throw', 'ground_rumble', 'quake_stomp'], pact: 0.25, wild: [5, 10],
      dex: '바위 투구를 쓴 근엄한 무사. 한번 정한 길은 바위가 막아도 뚫고 간다.' }),
  S({ id: 'somsae', name: '솜새', line: 'somsae', stage: 1, types: ['gale'],
      base: { hp: 42, atk: 50, def: 38, sat: 46, sdf: 40, spe: 74 }, evo: { to: 'hoeori', floor: 5, wins: 4 },
      learn: ['wing_slice', 'tailwind'], moves: ['wing_slice', 'swift_strike', 'gale_blast'], pact: 0.6, wild: [1, 5],
      dex: '솜사탕 같은 깃털 덕분에 바람만 불면 저절로 떠오른다.' }),
  S({ id: 'hoeori', name: '회오리매', line: 'somsae', stage: 2, types: ['gale'],
      base: { hp: 70, atk: 88, def: 60, sat: 70, sdf: 60, spe: 112 },
      learn: ['gale_blast', 'swift_strike'], moves: ['wing_slice', 'gale_blast', 'tailwind'], pact: 0.25, wild: [5, 10],
      dex: '꼬리깃으로 회오리를 일으켜 사냥감을 띄운다.' }),
  S({ id: 'geuneul', name: '그늘냥', line: 'geuneul', stage: 1, types: ['shadow'],
      base: { hp: 46, atk: 62, def: 42, sat: 50, sdf: 44, spe: 70 }, evo: { to: 'pyobeom', floor: 5, wins: 4 },
      learn: ['shadow_claw', 'curse_whisper'], moves: ['shadow_claw', 'curse_whisper', 'swift_strike'], pact: 0.55, wild: [2, 6],
      dex: '그림자에서 그림자로 옮겨 다닌다. 노란 눈만 보이면 이미 늦었다.' }),
  S({ id: 'pyobeom', name: '그림자표범', line: 'geuneul', stage: 2, types: ['shadow'],
      base: { hp: 72, atk: 104, def: 62, sat: 70, sdf: 62, spe: 100 },
      learn: ['night_fang', 'focus'], moves: ['shadow_claw', 'night_fang', 'curse_whisper'], pact: 0.25, wild: [6, 10],
      dex: '몸에서 보랏빛 불꽃이 피어오른다. 소리 없이 다가와 한 번에 끝낸다.' }),
  S({ id: 'bitbang', name: '빛방울', line: 'bitbang', stage: 1, types: ['light'],
      base: { hp: 50, atk: 30, def: 46, sat: 64, sdf: 66, spe: 54 }, evo: { to: 'saebyeok', floor: 6, wins: 5 },
      learn: ['light_spear', 'healing_ray'], moves: ['light_spear', 'healing_ray'], pact: 0.5, wild: [2, 7],
      dex: '아침 이슬에 햇빛이 맺혀 태어났다는 이야기가 있다.' }),
  S({ id: 'saebyeok', name: '새벽정령', line: 'bitbang', stage: 2, types: ['light'],
      base: { hp: 78, atk: 44, def: 70, sat: 100, sdf: 104, spe: 76 },
      learn: ['dawn_burst', 'healing_ray'], moves: ['light_spear', 'dawn_burst', 'healing_ray'], pact: 0.2, wild: [7, 10],
      dex: '머리 위 고리가 밝을수록 힘이 세다. 길 잃은 여행자를 출구로 이끈다.' }),
  S({ id: 'mulkeong', name: '물컹이', line: 'mulkeong', stage: 1, types: ['water'],
      base: { hp: 66, atk: 40, def: 50, sat: 50, sdf: 50, spe: 30 }, evo: { to: 'mulking', floor: 5, wins: 4 },
      learn: ['water_cannon', 'toxic_goo'], moves: ['toxic_goo', 'water_cannon'], pact: 0.7, wild: [1, 5],
      dex: '무엇이든 일단 삼켜 본다. 몸 안에 동전이 떠다니는 개체도 있다.' }),
  S({ id: 'mulking', name: '물컹대왕', line: 'mulkeong', stage: 2, types: ['water'],
      base: { hp: 118, atk: 56, def: 70, sat: 80, sdf: 74, spe: 34 },
      learn: ['deluge', 'toxic_goo'], moves: ['toxic_goo', 'deluge', 'focus'], pact: 0.25, wild: [5, 10],
      dex: '작은 물컹이 수십 마리가 뭉친 것. 머리의 왕관은 어디서 주웠는지 모른다.' }),
  S({ id: 'dokkaebi', name: '도깨비불', line: 'dokkaebi', stage: 1, types: ['fire', 'shadow'],
      base: { hp: 54, atk: 40, def: 50, sat: 82, sdf: 70, spe: 80 },
      learn: ['will_o', 'ember_rain'], moves: ['will_o', 'ember_rain', 'curse_whisper'], pact: 0.35, wild: [3, 9],
      dex: '밤길에서 따라오는 푸른 불. 쫓아가면 도망가고 멈추면 다가온다.' }),
  S({ id: 'posa', name: '포자버섯', line: 'posa', stage: 1, types: ['grass', 'shadow'],
      base: { hp: 70, atk: 56, def: 70, sat: 60, sdf: 72, spe: 30 },
      learn: ['venom_spore', 'drowsy_pollen'], moves: ['venom_spore', 'drowsy_pollen', 'thorn_vine'], pact: 0.4, wild: [3, 9],
      dex: '갓을 흔들면 졸음이 쏟아지는 포자가 퍼진다. 숲에서 하품이 나면 근처에 있다.' }),

  // ───── 야생: 불꽃 공격형 ─────
  S({ id: 'bultorong', name: '불도롱', line: 'bultorong', stage: 1, types: ['fire'],
      base: { hp: 48, atk: 66, def: 44, sat: 40, sdf: 40, spe: 62 }, evo: { to: 'yongamdorong', floor: 5, wins: 4 },
      learn: ['flame_bite', 'heat_dash'], moves: ['flame_bite', 'heat_dash', 'headbutt'], pact: 0.6, wild: [1, 5],
      dex: '꼬리 불꽃이 꺼지지 않게 늘 따뜻한 돌 위에서 잔다. 비 오는 날엔 굴 밖으로 나오지 않는다.' }),
  S({ id: 'yongamdorong', name: '용암도롱', line: 'bultorong', stage: 2, types: ['fire'],
      base: { hp: 72, atk: 104, def: 70, sat: 56, sdf: 58, spe: 84 },
      learn: ['lava_rush', 'magma_skin'], moves: ['flame_bite', 'lava_rush', 'magma_skin'], pact: 0.25, wild: [5, 10],
      dex: '등의 바위판 틈으로 용암이 흐른다. 지나간 자리의 돌은 한동안 붉게 달아 있다.' }),

  // ───── 야생: 풀 스피드형 ─────
  S({ id: 'dotoram', name: '도토람', line: 'dotoram', stage: 1, types: ['grass'],
      base: { hp: 44, atk: 50, def: 40, sat: 44, sdf: 42, spe: 80 }, evo: { to: 'tteokgal', floor: 5, wins: 4 },
      learn: ['acorn_flick', 'cheek_stash'], moves: ['acorn_flick', 'thorn_vine', 'swift_strike'], pact: 0.65, wild: [1, 5],
      dex: '머리에 쓴 도토리 껍데기는 첫 겨울을 무사히 난 증표다. 볼에 늘 무언가를 숨기고 있다.' }),
  S({ id: 'tteokgal', name: '떡갈다람', line: 'dotoram', stage: 2, types: ['grass'],
      base: { hp: 66, atk: 78, def: 58, sat: 62, sdf: 60, spe: 120 },
      learn: ['leaf_dance', 'oak_drop'], moves: ['acorn_flick', 'oak_drop', 'leaf_dance'], pact: 0.25, wild: [5, 10],
      dex: '꼬리가 떡갈나무 잎으로 바뀌었다. 숲을 뛰어다니며 씨앗을 묻어 숲을 넓힌다.' }),

  // ───── 야생: 대지·물 방어형 ─────
  S({ id: 'moraege', name: '모래게', line: 'moraege', stage: 1, types: ['earth', 'water'],
      base: { hp: 50, atk: 52, def: 86, sat: 30, sdf: 62, spe: 20 }, evo: { to: 'seongchae', floor: 6, wins: 4 },
      learn: ['mud_splash', 'shell_wall'], moves: ['mud_splash', 'shell_wall', 'rock_throw'], pact: 0.6, wild: [2, 6],
      dex: '모래밭에 구멍을 파고 집게만 내놓고 기다린다. 파도가 칠 때마다 집을 새로 짓는다.' }),
  S({ id: 'seongchae', name: '성채게', line: 'moraege', stage: 2, types: ['earth', 'water'],
      base: { hp: 76, atk: 74, def: 128, sat: 42, sdf: 96, spe: 28 },
      learn: ['fortress', 'crab_hammer'], moves: ['crab_hammer', 'fortress', 'mud_splash'], pact: 0.25, wild: [6, 10],
      dex: '등딱지 위에 돌을 쌓아 성을 지었다. 작은 몬스터들이 성벽 틈에 숨어 산다.' }),

  // ───── 야생(희귀): 늦게 크는 3단계 ─────
  S({ id: 'wonseok', name: '원석이', line: 'wonseok', stage: 1, types: ['earth'],
      base: { hp: 50, atk: 64, def: 62, sat: 44, sdf: 44, spe: 36 }, evo: { to: 'gyeoljeong', floor: 7, wins: 2 },
      learn: ['gem_toss', 'core_glow'], moves: ['gem_toss', 'core_glow', 'rock_throw'], pact: 0.35, wild: [6, 9],
      dex: '돌멩이처럼 보이지만 머리의 결정이 숨 쉬듯 깜빡인다. 깊은 층에서만 아주 드물게 보인다.' }),
  S({ id: 'gyeoljeong', name: '결정도마', line: 'wonseok', stage: 2, types: ['earth', 'light'],
      base: { hp: 66, atk: 88, def: 80, sat: 66, sdf: 64, spe: 60 }, evo: { to: 'sujeongryong', floor: 9, wins: 4 },
      learn: ['prism_beam', 'crystal_shard'], moves: ['gem_toss', 'prism_beam', 'crystal_shard'], pact: 0.15,
      dex: '등에서 자라난 결정이 빛을 모은다. 결정이 다 자라기 전까지는 성격이 까다롭다.' }),
  S({ id: 'sujeongryong', name: '수정룡', line: 'wonseok', stage: 3, types: ['earth', 'light'],
      base: { hp: 88, atk: 118, def: 100, sat: 92, sdf: 90, spe: 82 },
      learn: ['gem_cataclysm', 'diamond_storm'], moves: ['gem_cataclysm', 'diamond_storm', 'prism_beam'], pact: 0.05,
      dex: '결정 날개에 빛이 닿으면 던전 벽이 무지갯빛으로 물든다. 백 년에 한 번 다 자란다는 이야기가 있다.' }),

  // ───── 보스 ─────
  S({ id: 'hwasan', name: '화산군주', line: 'hwasan', stage: 3, types: ['fire', 'earth'], boss: true,
      base: { hp: 150, atk: 100, def: 104, sat: 96, sdf: 86, spe: 52 },
      learn: [], moves: ['magma_quake', 'quake_stomp', 'blaze_burst', 'boss_roar'], pact: 0,
      dex: '던전 깊은 곳 용암 호수의 주인. 숨 쉴 때마다 땅이 흔들린다.' }),
  S({ id: 'simyeon', name: '심연여왕', line: 'simyeon', stage: 3, types: ['water', 'shadow'], boss: true,
      base: { hp: 140, atk: 92, def: 90, sat: 104, sdf: 100, spe: 70 },
      learn: [], moves: ['deluge', 'abyss_grip', 'curse_whisper', 'boss_roar'], pact: 0,
      dex: '지하 바다를 다스리는 해파리 여왕. 촉수에 닿은 빛은 다시 나오지 못한다.' }),
  S({ id: 'pokpung', name: '폭풍제왕', line: 'pokpung', stage: 3, types: ['gale', 'spark'], boss: true,
      base: { hp: 130, atk: 96, def: 80, sat: 108, sdf: 82, spe: 108 },
      learn: [], moves: ['tempest', 'storm_wing', 'wing_slice', 'boss_roar'], pact: 0,
      dex: '날개를 펼치면 던전 안에 먹구름이 낀다. 천둥소리가 곧 그의 울음이다.' }),
];

export const SPECIES_MAP: Record<string, SpeciesDef> = Object.fromEntries(SPECIES.map((s) => [s.id, s]));

export function species(id: string): SpeciesDef {
  const s = SPECIES_MAP[id];
  if (!s) throw new Error(`unknown species ${id}`);
  return s;
}

export const STARTERS = ['kongbul', 'pongdang', 'ssiatbuk', 'jeongu'];
export const BOSSES = ['hwasan', 'simyeon', 'pokpung'];
