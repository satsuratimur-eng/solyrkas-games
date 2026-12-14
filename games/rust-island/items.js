// Rust Island 3D — Complete Item Registry, Armor System, Loot Tables & Crisp SVG Item Illustrations

export const SURVIVOR_SKINS = [
  { id: 'rust_survivor',  name: 'Выживший', url: './models/rust_survivor.glb'  },
  { id: 'rust_raider',    name: 'Рейдер',   url: './models/rust_raider.glb'    },
  { id: 'rust_scavenger', name: 'Бродяга',  url: './models/rust_scavenger.glb' }
];

export const ARMOR_SLOT_DEFS = [
  { key: 'head',  label: 'Шлем',     hint: 'Голова' },
  { key: 'shirt', label: 'Рубашка',  hint: 'Одежда' },
  { key: 'chest', label: 'Броня',    hint: 'Торс' },
  { key: 'legs',  label: 'Штаны',    hint: 'Ноги' },
  { key: 'feet',  label: 'Обувь',    hint: 'Берцы' },
  { key: 'hands', label: 'Перчатки', hint: 'Руки' },
  { key: 'suit',  label: 'Костюм',   hint: 'Антирад' }
];

export const CAR_ENGINE_SLOTS = [
  { key: 'car_carb',   label: 'Карбюратор' },
  { key: 'car_crank',  label: 'Коленвал' },
  { key: 'car_piston', label: 'Поршни' },
  { key: 'car_spark',  label: 'Свечи' },
  { key: 'car_valve',  label: 'Клапаны' }
];

export const ITEMS = {
  // ==================== RESOURCES, RAW ORES, FUEL, CHARCOAL, GUNPOWDER & AMMO ====================
  wood:       { id: 'wood',       name: 'Дерево',        cat: 'res',  stack: 1000, desc: 'Основной ресурс для строительства, крафта и топки печи (при сгорании даёт Уголь!).' },
  stone:      { id: 'stone',      name: 'Камень',        cat: 'res',  stack: 1000, desc: 'Для каменных стен, печей и инструментов.' },
  metal_ore:  { id: 'metal_ore',  name: 'Железная руда', cat: 'res',  stack: 1000, desc: 'Сырая руда с железных камней! Переплавьте в Печи с деревом → Металл.' },
  sulfur_ore: { id: 'sulfur_ore', name: 'Серная руда',   cat: 'res',  stack: 1000, desc: 'Сырая руда с серных камней! Переплавьте в Печи с деревом → Сера.' },
  hqm_ore:    { id: 'hqm_ore',    name: 'МВК-руда',      cat: 'res',  stack: 500,  desc: 'Редкая руда с железных/МВК камней! Переплавьте в Печи → МВК.' },
  metal:      { id: 'metal',      name: 'Металл',        cat: 'res',  stack: 1000, desc: 'Переплавленные фрагменты металла (из Печи) для оружия, брони, патронов и железных дверей.' },
  sulfur:     { id: 'sulfur',     name: 'Сера',          cat: 'res',  stack: 1000, desc: 'Переплавленная сера (из Печи). Нужна с Углём для крафта Пороха!' },
  charcoal:   { id: 'charcoal',   name: 'Уголь',         cat: 'res',  stack: 1000, desc: 'Образуется при сгорании Дерева в Печи или Костре. Нужен с Серой для крафта Пороха!' },
  lowgrade:   { id: 'lowgrade',   name: 'Топливо (ТНК)', cat: 'res',  stack: 500,  desc: 'Топливо низкого качества из красных топливных бочек на дорогах и РТ. Нужно для крафта Печи!' },
  cloth:      { id: 'cloth',      name: 'Ткань',         cat: 'res',  stack: 500,  desc: 'Добывается из конопли. Для бинтов, спальников и одежды.' },
  leather:    { id: 'leather',    name: 'Кожа',          cat: 'res',  stack: 500,  desc: 'Добывается при разделке туш кабанов и медведей камнем или топором! Для кожаной брони и торговли.' },
  scrap:      { id: 'scrap',      name: 'Скрап',         cat: 'res',  stack: 1000, desc: 'Металлолом из бочек, РТшек и учёных для изучения чертежей и покупок.' },
  hqm:        { id: 'hqm',        name: 'МВК',           cat: 'res',  stack: 500,  desc: 'Переплавленный металл высокого качества (из Печи): для МВК-стен/дверей (2200 HP), верстаков 2-3 ур. и топ-снаряжения.' },
  gears:      { id: 'gears',      name: 'Шестерни',          cat: 'res',  stack: 50,   desc: 'Редкий компонент из ящиков РТ, бочек и учёных. Нужен для верстаков, C4, замков, МВК-дверей и брони.' },
  spring:     { id: 'spring',     name: 'Пружины',           cat: 'res',  stack: 50,   desc: 'Оружейные пружины из ящиков РТ и учёных. Обязательны для крафта огнестрела и топ-брони!' },
  tech_trash: { id: 'tech_trash', name: 'Старые микросхемы', cat: 'res',  stack: 20,   desc: '💾 Редкая электроника из военных/элитных ящиков, учёных, аирдропа и вертолёта! Нужна для крафта Аккумуляторов, Солнечных панелей и Автотурелей.' },
  card_green: { id: 'card_green', name: 'Зелёная карта', cat: 'res',  stack: 5,    desc: '🟩 Карта доступа Ур.1! Лежит на столах Заправки, Супермаркета и Маяка. Открывает 🟩 Зелёные комнаты на Спутниках и Аэродроме!' },
  card_blue:  { id: 'card_blue',  name: 'Синяя карта',   cat: 'res',  stack: 5,    desc: '🟦 Карта доступа Ур.2! Находится в Зелёных комнатах Спутников/Аэродрома. Открывает 🟦 Синюю комнату на Аэродроме!' },
  card_red:   { id: 'card_red',   name: 'Красная карта', cat: 'res',  stack: 5,    desc: '🟥 Элитная карта доступа Ур.3! Лежит в Синей комнате Аэродрома. Открывает 🟥 Красное хранилище Сферы с топ-военным оружием!' },
  gunpowder:         { id: 'gunpowder',         name: 'Порох',                   cat: 'ammo', stack: 1000, wbTier: 0, bpCost: 0,   craftQty: 10, cost: { charcoal: 15, sulfur: 10 }, desc: 'Крафтится из Угля (из печи/костра) + переплавленной Серы! Нужен для всех калибров патронов и C4.' },
  // 9MM PISTOL AMMO + SPECIAL VARIANTS (HV / INCENDIARY / EXPLOSIVE)
  ammo_pistol:       { id: 'ammo_pistol',       name: 'Патроны 9мм',             cat: 'ammo', stack: 250,  wbTier: 1, bpCost: 40,  craftQty: 24, ammoBase: 'ammo_pistol',   ammoMod: 'std', dmgMult: 1.0,  rangeMult: 1.0,  spreadMult: 1.0,  cost: { metal: 30, gunpowder: 20 }, desc: '🔫 Пистолетные патроны 9мм (Верстак Ур.1, ×24). Для Револьвера, Custom SMG и MP5A4. [R] — смена типа патронов.' },
  ammo_pistol_hv:    { id: 'ammo_pistol_hv',    name: '9мм Скоростные (HV)',     cat: 'ammo', stack: 250,  wbTier: 2, bpCost: 90,  craftQty: 20, ammoBase: 'ammo_pistol',   ammoMod: 'hv',  dmgMult: 1.10, rangeMult: 1.45, spreadMult: 0.62, cost: { metal: 35, gunpowder: 35 }, desc: '⚡ Скоростные 9мм (HV): +45% дальности, выше точность и пробивной урон! [R] — переключить тип патронов.' },
  ammo_pistol_inc:   { id: 'ammo_pistol_inc',   name: '9мм Зажигательные',       cat: 'ammo', stack: 250,  wbTier: 2, bpCost: 110, craftQty: 18, ammoBase: 'ammo_pistol',   ammoMod: 'inc', dmgMult: 1.20, rangeMult: 0.95, spreadMult: 1.05, burn: true, raidDmg: 10, cost: { metal: 30, gunpowder: 30, sulfur: 15, lowgrade: 8 }, desc: '🔥 Зажигательные 9мм: +20% урона, поджигают врагов и сжигают деревянные двери/стены!' },
  ammo_pistol_exp:   { id: 'ammo_pistol_exp',   name: '9мм Разрывные',           cat: 'ammo', stack: 250,  wbTier: 2, bpCost: 165, craftQty: 14, ammoBase: 'ammo_pistol',   ammoMod: 'exp', dmgMult: 1.32, rangeMult: 0.92, spreadMult: 1.08, explosive: true, raidDmg: 16, cost: { metal: 35, gunpowder: 45, sulfur: 25 }, desc: '💥 Разрывные 9мм: взрываются при попадании, наносят сплеш-урон и пробивают двери/окна при рейде!' },
  // 12 GAUGE BUCKSHOT + SPECIAL VARIANTS (HV SLUG / INCENDIARY / EXPLOSIVE)
  ammo_buckshot:     { id: 'ammo_buckshot',     name: 'Дробь 12 кал.',           cat: 'ammo', stack: 128,  wbTier: 1, bpCost: 50,  craftQty: 14, ammoBase: 'ammo_buckshot', ammoMod: 'std', dmgMult: 1.0,  rangeMult: 1.0,  spreadMult: 1.0,  cost: { metal: 35, gunpowder: 25 }, desc: '💥 Картечь 12 калибра (Верстак Ур.1, ×14). Для Помпового дробовика. [R] — смена типа патронов.' },
  ammo_buckshot_hv:  { id: 'ammo_buckshot_hv',  name: '12к Скоростные (HV)',     cat: 'ammo', stack: 128,  wbTier: 2, bpCost: 100, craftQty: 12, ammoBase: 'ammo_buckshot', ammoMod: 'hv',  dmgMult: 1.18, rangeMult: 1.85, spreadMult: 0.42, cost: { metal: 40, gunpowder: 40 }, desc: '⚡ Скоростная дробь/пуля 12к (HV): +85% дальности и супер-кучность!' },
  ammo_buckshot_inc: { id: 'ammo_buckshot_inc', name: '12к Зажигательные',       cat: 'ammo', stack: 128,  wbTier: 2, bpCost: 125, craftQty: 10, ammoBase: 'ammo_buckshot', ammoMod: 'inc', dmgMult: 1.22, rangeMult: 0.95, spreadMult: 1.06, burn: true, raidDmg: 18, cost: { metal: 35, gunpowder: 35, sulfur: 20, lowgrade: 12 }, desc: '🔥 Зажигательная дробь 12к: огненный залп, поджигает цели и быстро выжигает дерево!' },
  ammo_buckshot_exp: { id: 'ammo_buckshot_exp', name: '12к Разрывные',           cat: 'ammo', stack: 128,  wbTier: 3, bpCost: 225, craftQty: 8,  ammoBase: 'ammo_buckshot', ammoMod: 'exp', dmgMult: 1.36, rangeMult: 0.92, spreadMult: 1.08, explosive: true, raidDmg: 26, cost: { metal: 40, gunpowder: 55, sulfur: 35 }, desc: '💥 Разрывная дробь 12к: мощный взрыв при попадании и серьёзный рейд-урон по дверям и стенам!' },
  // 5.56MM RIFLE AMMO + SPECIAL VARIANTS (HV / INCENDIARY / EXPLOSIVE)
  ammo_rifle:        { id: 'ammo_rifle',        name: 'Патроны 5.56мм',          cat: 'ammo', stack: 250,  wbTier: 2, bpCost: 100, craftQty: 24, ammoBase: 'ammo_rifle',    ammoMod: 'std', dmgMult: 1.0,  rangeMult: 1.0,  spreadMult: 1.0,  cost: { metal: 45, gunpowder: 35 }, desc: '🎯 Винтовочные патроны 5.56мм (Верстак Ур.2, ×24). Для АК-47, Болтовки, LR-300, M249, L96. [R] — смена типа.' },
  ammo_rifle_hv:     { id: 'ammo_rifle_hv',     name: '5.56мм Скоростные (HV)',  cat: 'ammo', stack: 250,  wbTier: 2, bpCost: 140, craftQty: 20, ammoBase: 'ammo_rifle',    ammoMod: 'hv',  dmgMult: 1.14, rangeMult: 1.48, spreadMult: 0.55, cost: { metal: 50, gunpowder: 55 }, desc: '⚡ Скоростные 5.56мм (HV): снайперская точность, +48% дальности и +14% урона!' },
  ammo_rifle_inc:    { id: 'ammo_rifle_inc',    name: '5.56мм Зажигательные',    cat: 'ammo', stack: 250,  wbTier: 2, bpCost: 160, craftQty: 18, ammoBase: 'ammo_rifle',    ammoMod: 'inc', dmgMult: 1.24, rangeMult: 0.96, spreadMult: 1.04, burn: true, raidDmg: 16, cost: { metal: 45, gunpowder: 45, sulfur: 20, lowgrade: 12 }, desc: '🔥 Зажигательные 5.56мм: +24% урона, вспышка пламени и дополнительный урон по дереву!' },
  ammo_rifle_exp:    { id: 'ammo_rifle_exp',    name: '5.56мм Разрывные',        cat: 'ammo', stack: 250,  wbTier: 3, bpCost: 300, craftQty: 12, ammoBase: 'ammo_rifle',    ammoMod: 'exp', dmgMult: 1.38, rangeMult: 0.94, spreadMult: 1.06, explosive: true, raidDmg: 32, cost: { metal: 50, gunpowder: 65, sulfur: 45 }, desc: '💥 Разрывные 5.56мм (легенда рейдов Rust!): взрываются при попадании, сносят двери, окна и стены!' },
  // ROCKETS FOR ROCKET LAUNCHER (STANDARD / HV / INCENDIARY)
  ammo_rocket:       { id: 'ammo_rocket',       name: 'Боевая ракета',           cat: 'ammo', stack: 12,   wbTier: 3, bpCost: 250, craftQty: 2,  ammoBase: 'ammo_rocket',   ammoMod: 'std', dmgMult: 1.0,  rangeMult: 1.0,  explosive: true, raidDmg: 520, splashR: 5.8, speed: 46, cost: { metal: 120, gunpowder: 180, lowgrade: 30, gears: 1 }, desc: '🚀 Боевая ракета для Ракетницы (520 сплеш-урона в радиусе 5.8м! Сносит сразу несколько стен и дверей).' },
  ammo_rocket_hv:    { id: 'ammo_rocket_hv',    name: 'Скоростная ракета HV',    cat: 'ammo', stack: 12,   wbTier: 2, bpCost: 150, craftQty: 2,  ammoBase: 'ammo_rocket',   ammoMod: 'hv',  dmgMult: 1.25, rangeMult: 1.6,  explosive: true, raidDmg: 260, splashR: 4.5, speed: 78, cost: { metal: 80, gunpowder: 110 }, desc: '⚡ Скоростная ракета HV: летит почти по прямой в 1.7× быстрее! Идеальна против турелей и врагов.' },
  ammo_rocket_inc:   { id: 'ammo_rocket_inc',   name: 'Зажигательная ракета',    cat: 'ammo', stack: 12,   wbTier: 3, bpCost: 225, craftQty: 2,  ammoBase: 'ammo_rocket',   ammoMod: 'inc', dmgMult: 1.15, rangeMult: 0.95, explosive: true, burn: true, raidDmg: 360, splashR: 6.2, speed: 42, cost: { metal: 90, gunpowder: 130, lowgrade: 60 }, desc: '🔥 Зажигательная ракета: огромный огненный взрыв (6.2м) и разрушительный урон по дереву!' },

  // ==================== TOOLS & BUILDING (3.5x-4x HARVEST RATES + CHAINSAW & JACKHAMMER + DURABILITY!) ====================
  rock:       { id: 'rock',       name: 'Камень-орудие', cat: 'tool',  stack: 1, maxDur: 80,  dmg: 14, rate: 0.62, range: 3.6, gatherW: 56,  gatherS: 50,  melee: true, pickDmg: 7,  desc: 'Стартовый камень для добычи дерева, руды и разделки туш (увеличенная добыча ×3.5!). Бейте по красным крестикам и искрам!' },
  torch:      { id: 'torch',      name: 'Факел',         cat: 'tool',  stack: 1, maxDur: 90,  dmg: 10, rate: 0.62, range: 3.2, melee: true, light: true, cost: { wood: 30, cloth: 5 }, desc: 'Освещает темноту ночью и в пещерах.' },
  hatchet:    { id: 'hatchet',    name: 'Топор',         cat: 'tool',  stack: 1, maxDur: 160, dmg: 26, rate: 0.48, range: 3.8, gatherW: 185, gatherS: 70,  melee: true, pickDmg: 14, desc: 'Мощный топор: добыча дерева (×3.5!), разделка туш и выдалбливание деревянных стен с мягкой стороны.' },
  pickaxe:    { id: 'pickaxe',    name: 'Кирка',         cat: 'tool',  stack: 1, maxDur: 180, dmg: 24, rate: 0.54, range: 3.8, gatherW: 65,  gatherS: 185, melee: true, pickDmg: 20, desc: 'Прочная кирка: добыча камня/руд (×3.5!) и классическое выдалбливание каменных стен с мягкой стороны!' },
  chainsaw:   { id: 'chainsaw',   name: 'Бензопила',     cat: 'tool',  stack: 1, maxDur: 320, wbTier: 2, bpCost: 150, dmg: 22, rate: 0.16, range: 3.9, gatherW: 110, gatherS: 22, melee: true, auto: true, isChainsaw: true, pickDmg: 12, cost: { metal: 280, hqm: 10, gears: 3, lowgrade: 25 }, desc: '🪚 Мощная бензопила Rust (зажмите ЛКМ)! Спиливает деревья за 1.5 сек и быстро пилит деревянные стены с мягкой стороны!' },
  jackhammer: { id: 'jackhammer', name: 'Бур',           cat: 'tool',  stack: 1, maxDur: 340, wbTier: 2, bpCost: 175, dmg: 20, rate: 0.16, range: 3.9, gatherW: 22,  gatherS: 115, melee: true, auto: true, isJackhammer: true, pickDmg: 24, cost: { metal: 340, hqm: 15, gears: 4, spring: 2 }, desc: '⛏️ Пневматический бур Rust (зажмите ЛКМ)! Разбивает руды за секунды и быстрее всех выдалбливает каменные стены с мягкой стороны!' },
  plan:    { id: 'plan',    name: 'План постройки',cat: 'build', stack: 1, cost: { wood: 40 }, desc: 'Строительство базы по сетке 3.2м (ПКМ/R — деталь, Q — поворот).' },
  hammer:   { id: 'hammer',   name: 'Киянка',        cat: 'build', stack: 1, maxDur: 220, cost: { wood: 80 }, desc: 'Зажмите ПКМ/ЛКМ на стене — колесо выбора материала (Дерево/Камень/Металл/МВК), ремонт и снос!' },
  codelock:   { id: 'codelock',   name: 'Кодовый замок',    cat: 'build', stack: 5, wbTier: 0, bpCost: 0,   cost: { metal: 100, gears: 1 }, desc: 'Нажмите ЛКМ на установленную дверь/сундук/шкаф, чтобы задать 4-значный PIN-код!' },
  door_wood:   { id: 'door_wood',   name: 'Деревянная дверь', cat: 'door', stack: 2, wbTier: 0, bpCost: 0,   doorTier: 1, doorHp: 200,  cost: { wood: 300 }, desc: 'Отдельная дверь (200 HP). Наведите на пустой Дверной проём и нажмите ЛКМ для установки!' },
  door_metal:  { id: 'door_metal',  name: 'Железная дверь',   cat: 'door', stack: 2, wbTier: 1, bpCost: 0,   doorTier: 2, doorHp: 600,  cost: { metal: 150 }, desc: 'Листовая железная дверь (600 HP, Верстак Ур.1). Ставится в Дверной проём (ЛКМ)!' },
  door_garage: { id: 'door_garage', name: 'Гаражная дверь',   cat: 'door', stack: 2, wbTier: 2, bpCost: 125, doorTier: 4, doorHp: 900,  cost: { metal: 300, gears: 3 }, desc: '🚪 Секционная стальная гаражная дверь Rust (900 HP, Верстак Ур.2 + 3 Шестерни)! На [E] поднимается вверх под потолок!' },
  door_hqm:    { id: 'door_hqm',    name: 'МВК дверь',        cat: 'door', stack: 2, wbTier: 3, bpCost: 250, doorTier: 3, doorHp: 2200, cost: { hqm: 20, gears: 5 }, desc: 'Бронированная бункерная МВК-дверь со смотровым люком (2200 HP, Верстак Ур.3)!' },
  win_wood:   { id: 'win_wood',   name: 'Деревянное окно',  cat: 'window_item', stack: 4, wbTier: 0, bpCost: 0,   winTier: 1, winHp: 250,  cost: { wood: 150 }, desc: 'Деревянные оконные решётки (250 HP). Наведите на Оконный проём и нажмите ЛКМ!' },
  win_metal:  { id: 'win_metal',  name: 'Железное окно',    cat: 'window_item', stack: 4, wbTier: 1, bpCost: 0,   winTier: 2, winHp: 600,  cost: { metal: 120 }, desc: 'Сварные железные решётки в окно (600 HP, Верстак Ур.1). Ставится в Оконный проём (ЛКМ)!' },
  win_glass:  { id: 'win_glass',  name: 'Бронестекло',      cat: 'window_item', stack: 4, wbTier: 2, bpCost: 125, winTier: 3, winHp: 900,  cost: { metal: 150, hqm: 10 }, desc: 'Укреплённое прозрачное пулестойкое окно (900 HP, Верстак Ур.2). Ставится в Оконный проём!' },
  win_hqm:    { id: 'win_hqm',    name: 'МВК окно-бойница', cat: 'window_item', stack: 4, wbTier: 3, bpCost: 225, winTier: 4, winHp: 2000, cost: { hqm: 20, gears: 4 }, desc: 'Тяжёлая бронированная МВК-рама с решёткой и бронестеклом (2000 HP, Верстак Ур.3)!' },

  // ==================== BASE DEPLOYABLES ====================
  tc:       { id: 'tc',       name: 'Шкаф (TC)',    cat: 'deploy', stack: 1, placeKind: 'tc',       cost: { wood: 280 }, desc: 'Защищает базу в радиусе 26м от гниения! Положите внутрь [E] дерево/камень/металл/МВК.' },
  bag:      { id: 'bag',      name: 'Спальник',     cat: 'deploy', stack: 2, placeKind: 'bag',      cost: { cloth: 60 }, desc: 'Точка возрождения после смерти (голубая метка на карте).' },
  campfire: { id: 'campfire', name: 'Костёр',       cat: 'deploy', stack: 2, placeKind: 'campfire', cost: { wood: 100 }, desc: 'Свет ночью, лечение рядом и пережигание Дерева в Уголь (открывается на E).' },
  furnace:  { id: 'furnace',  name: 'Печь',         cat: 'deploy', stack: 2, placeKind: 'furnace',  cost: { stone: 200, wood: 100, lowgrade: 50 }, desc: 'Нужны Камень + Дерево + 50 Топлива (из красных бочек)! Плавит руду железа/серы/МВК и даёт Уголь.' },
  crate:    { id: 'crate',    name: 'Сундук (18 сл.)', cat: 'deploy', stack: 2, placeKind: 'box',   cost: { wood: 150 }, desc: 'Вместительный деревянный ящик на 18 слотов для хранения лута!' },
  wb1:      { id: 'wb1',      name: 'Верстак Ур. 1',   cat: 'deploy', stack: 1, placeKind: 'wb1',   wbTier: 0, bpCost: 0, cost: { wood: 300, stone: 100, scrap: 50 }, desc: 'Открывает изучение и крафт предметов 1-го уровня (E — дерево изучения).' },
  wb2:      { id: 'wb2',      name: 'Верстак Ур. 2',   cat: 'deploy', stack: 1, placeKind: 'wb2',   wbTier: 1, bpCost: 0, cost: { metal: 250, hqm: 20, gears: 4, scrap: 200 }, desc: 'Открывает изучение и крафт 2-го уровня (нужны МВК и Шестерни!).' },
  wb3:          { id: 'wb3',          name: 'Верстак Ур. 3',       cat: 'deploy', stack: 1, placeKind: 'wb3',          wbTier: 2, bpCost: 0,   cost: { metal: 450, hqm: 55, gears: 10, spring: 4, scrap: 450 }, desc: 'Топовый верстак 3-го уровня: АК-47, Болтовка, C4 и Металл-броня (нужны МВК, Шестерни и Пружины)!' },
  repair_bench: { id: 'repair_bench', name: 'Ремонтный верстак',   cat: 'deploy', stack: 1, placeKind: 'repair_bench', wbTier: 0, bpCost: 0,   cost: { wood: 200, metal: 125 }, desc: '🔧 Ремонтный верстак Rust! Откройте на [E] чтобы чинить изношенные и сломанные инструменты и оружие за ресурсы!' },
  ext_wall_wood:  { id: 'ext_wall_wood',  name: 'Деревянный забор',  cat: 'build', stack: 4, placeKind: 'ext_wall_wood',  placeHp: 500,  wbTier: 0, bpCost: 0,   cost: { wood: 900 }, desc: '🪵 Высокий внешний деревянный забор (6×3.8м, 500 HP) с колючей проволокой! Ограждает двор базы от рейдеров и зверей.' },
  ext_gate_wood:  { id: 'ext_gate_wood',  name: 'Деревянные ворота', cat: 'build', stack: 2, placeKind: 'ext_gate_wood',  placeHp: 500,  wbTier: 0, bpCost: 0,   cost: { wood: 1100, gears: 2 }, desc: '🚧 Высокие двойные деревянные ворота (6м, 500 HP)! Открываются на [E] — свободно проезжает даже машина! Поддерживают Кодовый замок.' },
  ext_wall_stone: { id: 'ext_wall_stone', name: 'Каменный забор',    cat: 'build', stack: 4, placeKind: 'ext_wall_stone', placeHp: 1200, wbTier: 2, bpCost: 150, cost: { stone: 1200 }, desc: '🧱 Высокий внешний каменный забор Rust (6×4.2м, 1200 HP) с колючей проволокой сверху! Мощная защита периметра базы.' },
  ext_gate_stone: { id: 'ext_gate_stone', name: 'Каменные ворота',   cat: 'build', stack: 2, placeKind: 'ext_gate_stone', placeHp: 1200, wbTier: 2, bpCost: 175, cost: { stone: 1500, gears: 4 }, desc: '🏰 Высокие бронированные двойные каменные ворота (6м, 1200 HP)! На [E] распахиваются для игроков и машин! Поддерживают Кодовый замок.' },
  eng_wb:   { id: 'eng_wb',   name: 'Инженерный верстак', cat: 'elec', stack: 1, placeKind: 'eng_wb', wbTier: 0, bpCost: 0, cost: { wood: 250, metal: 150, hqm: 10, scrap: 75 }, desc: '⚡ Специальный верстак электрика! Нажмите [E] для изучения Ветряков, Солнечных панелей, Аккумуляторов, Турелей, Проводов и Ламп за Скрап.' },

  // ==================== ELECTRICITY (ALL RESEARCHED & CRAFTED ON ENGINEERING WORKBENCH!) ====================
  wire_tool:     { id: 'wire_tool',     name: 'Провода (Wire Tool)', cat: 'elec', stack: 1, engBench: true, bpCost: 25,  cost: { metal: 50, hqm: 2 }, desc: '⚡ Инструмент электрика! ЛКМ по ВЫХОДУ (Ветряк/Солн. панель/Батарея) → ЛКМ по ВХОДУ (Батарея/Выключатель/Лампа/Турель) тянет 3D-провод. ПКМ — срезать провода.' },
  windmill:      { id: 'windmill',      name: 'Ветряк',              cat: 'elec', stack: 2, placeKind: 'windmill',      engBench: true, bpCost: 125, cost: { wood: 500, metal: 250, hqm: 15, gears: 4 }, desc: '⚡ Ветрогенератор (55–115 rW в зависимости от высоты и ветра)! Ставьте выше на базе и тяните провод к Аккумулятору.' },
  solar_panel:   { id: 'solar_panel',   name: 'Солнечная панель',    cat: 'elec', stack: 3, placeKind: 'solar_panel',   engBench: true, bpCost: 75,  cost: { metal: 150, hqm: 5, tech_trash: 1 }, desc: '☀️ Солнечная батарея (до 20 rW днём)! Требует Старые микросхемы. Подключайте к Аккумулятору проводом, чтобы питать базу и ночью!' },
  battery:       { id: 'battery',       name: 'Аккумулятор',         cat: 'elec', stack: 2, placeKind: 'battery',       engBench: true, bpCost: 75,  cost: { metal: 200, hqm: 10, gears: 2, tech_trash: 1 }, desc: '🔋 Большой аккумулятор (до 100 rW выход, 4000 rWm ёмкость, КПД 80%). Требует Старые микросхемы. Заряжается от Ветряка или Солнечной панели!' },
  splitter:      { id: 'splitter',      name: 'Разветвитель',        cat: 'elec', stack: 4, placeKind: 'splitter',      engBench: true, bpCost: 40,  cost: { metal: 80, hqm: 2 }, desc: '🔀 Делит 1 входной провод поровну до 3 выходов для питания нескольких веток базы.' },
  elec_switch:   { id: 'elec_switch',   name: 'Выключатель',         cat: 'elec', stack: 4, placeKind: 'elec_switch',   engBench: true, bpCost: 30,  cost: { metal: 60 }, desc: '🔘 Рубильник цепи: [E] включает/выключает подачу тока к лампам (экономит заряд аккумулятора!).' },
  ceiling_light: { id: 'ceiling_light', name: 'Лампа',               cat: 'elec', stack: 6, placeKind: 'ceiling_light', engBench: true, bpCost: 35,  cost: { metal: 60, lowgrade: 10 }, desc: '💡 Электрическая лампа (2 rW) со сквозным выходом! Ярко освещает базу; лампы можно соединять цепочкой друг за другом.' },
  auto_turret:   { id: 'auto_turret',   name: 'Автотурель',          cat: 'elec', stack: 2, placeKind: 'auto_turret',   engBench: true, bpCost: 175, cost: { metal: 350, hqm: 20, gears: 4, spring: 2, tech_trash: 2 }, desc: '🤖 Автоматическая турель (требует 10 rW по проводу и 2 Старые микросхемы)! Откройте на [E] и вставьте ЛЮБОЕ огнестрельное оружие + патроны!' },

  // ==================== RUST FARMING SYSTEM (CORN, MILLET, PUMPKINS, PLANTERS, PUMPS, PURIFIERS, SPRINKLERS & HOSE TOOL!) ====================
  hose_tool:      { id: 'hose_tool',      name: 'Шланг (Hose Tool)',   cat: 'farm', stack: 1, wbTier: 0, bpCost: 0, cost: { cloth: 35, metal: 30 },                  desc: '💧 Инструмент водопровода! ЛКМ по ВЫХОДУ (Насос / Опреснитель) → ЛКМ по ВХОДУ (Опреснитель / Разбрызгиватель) тянет 3D-шланг. ПКМ — срезать шланги.' },
  planter_tarp:   { id: 'planter_tarp',   name: 'Грядка из брезента',  cat: 'farm', stack: 4, placeKind: 'planter_tarp',   wbTier: 0, bpCost: 0,  cost: { wood: 220, cloth: 45 },                  desc: '🌱 Брезентовая грядка на 4 растения! Возьмите семена Кукурузы/Пшена/Тыквы и посадите [ЛКМ/E]. Поставьте рядом Разбрызгиватель для ×4 роста!' },
  water_pump:     { id: 'water_pump',     name: 'Водяной насос',       cat: 'farm', stack: 2, placeKind: 'water_pump',     wbTier: 1, bpCost: 50, cost: { metal: 160, gears: 2, hqm: 5 },          desc: '💧 Насос качает воду (+30 мл/с)! Соедините Шлангом (Hose Tool) с Опреснителем воды!' },
  water_purifier: { id: 'water_purifier', name: 'Опреснитель воды',    cat: 'farm', stack: 2, placeKind: 'water_purifier', wbTier: 1, bpCost: 50, cost: { metal: 130, wood: 100, cloth: 20 },      desc: '🧪 Опреснитель превращает воду из Насоса в пресную! Соедините Шлангом (Hose Tool): Насос → Опреснитель → Разбрызгиватель. На [E] можно попить (+60 💧)!' },
  sprinkler:      { id: 'sprinkler',      name: 'Разбрызгиватель',     cat: 'farm', stack: 4, placeKind: 'sprinkler',      wbTier: 1, bpCost: 40, cost: { metal: 90, hqm: 4, gears: 1 },           desc: '💦 Автополив! Подключите Шлангом (Hose Tool) от Опреснителя — поливает все брезентовые грядки в радиусе 11м до 100% влажности!' },
  corn:           { id: 'corn',           name: 'Кукуруза',            cat: 'farm', stack: 20, usable: 'corn',    desc: '🌽 Спелый початок кукурузы (находится в лесу и растёт на грядках): +26 сытости, +14 воды и +8 HP! Можно продать в Аванпосте.' },
  millet:         { id: 'millet',         name: 'Пшено',               cat: 'farm', stack: 30, usable: 'millet',  desc: '🌾 Золотое пшено (находится в лесу и растёт на грядках): +22 сытости и +6 HP! Выгодно продаётся за Скрап в Аванпосте.' },
  pumpkin:        { id: 'pumpkin',        name: 'Тыква',               cat: 'farm', stack: 20, usable: 'pumpkin', desc: '🎃 Большая спелая тыква (находится в лесу и растёт на грядках): +42 сытости, +22 воды и +15 HP!' },
  seed_corn:      { id: 'seed_corn',      name: 'Семена кукурузы',     cat: 'farm', stack: 30, plantCrop: 'corn',    desc: '🌱 Семена кукурузы! Наведите на Грядку из брезента и нажмите ЛКМ или [E] для посадки.' },
  seed_millet:    { id: 'seed_millet',    name: 'Семена пшена',        cat: 'farm', stack: 30, plantCrop: 'millet',  desc: '🌱 Семена пшена! Наведите на Грядку из брезента и нажмите ЛКМ или [E] для посадки.' },
  seed_pumpkin:   { id: 'seed_pumpkin',   name: 'Семена тыквы',        cat: 'farm', stack: 30, plantCrop: 'pumpkin', desc: '🌱 Семена тыквы! Наведите на Грядку из брезента и нажмите ЛКМ или [E] для посадки.' },

  // ==================== WEAPONS & RAIDING (9 UNIQUE 3D MODELS + MAGAZINES/RELOAD + DURABILITY + 3 AMMO CALIBERS!) ====================
  bow:      { id: 'bow',      name: 'Охотничий лук', cat: 'weapon', stack: 1, maxDur: 140, wbTier: 0, bpCost: 0,   dmg: 44, rate: 0.82, range: 90,  mag: 1,  auto: false, spread: 0.012, cost: { wood: 200, cloth: 45 }, desc: 'Тихий и смертоносный лук (не тратит патроны).' },
  revolver: { id: 'revolver', name: 'Револьвер',     cat: 'weapon', stack: 1, maxDur: 180, wbTier: 1, bpCost: 75,  dmg: 38, rate: 0.28, range: 95,  mag: 8,  reloadT: 2.1, ammoType: 'ammo_pistol',   auto: false, spread: 0.020, glb: 'gun_revolver', vmRotY: Math.PI / 2, vmScale: 0.44, sfx: 'deagle', cost: { metal: 130, cloth: 30, spring: 1, scrap: 25 }, desc: 'Надёжный 8-зарядный револьвер • Калибр: 9мм • [R] Перезарядка • [T] Тип патронов.' },
  shotgun:  { id: 'shotgun',  name: 'Дробовик',      cat: 'weapon', stack: 1, maxDur: 200, wbTier: 1, bpCost: 125, dmg: 19, pellets: 7, rate: 0.80, range: 50, mag: 6, reloadT: 2.6, ammoType: 'ammo_buckshot', auto: false, spread: 0.056, glb: 'gun_shotgun', vmRotY: Math.PI, vmScale: 0.86, sfx: 'nova', cost: { metal: 220, hqm: 8, gears: 2, spring: 2, scrap: 60 }, desc: 'Помповый дробовик (6 патр., 7 дробин) • Калибр: 12к • [R] Перезарядка • [T] Тип.' },
  smg:      { id: 'smg',      name: 'Custom SMG',    cat: 'weapon', stack: 1, maxDur: 240, wbTier: 2, bpCost: 150, dmg: 25, rate: 0.092, range: 98, mag: 24, reloadT: 2.2, ammoType: 'ammo_pistol',   auto: true,  spread: 0.030, glb: 'gun_smg', vmRotY: Math.PI, vmScale: 0.62, sfx: 'mp9', cost: { metal: 260, hqm: 16, gears: 2, spring: 2, scrap: 95 }, desc: 'Скорострельный ПП (магазин 24 патр.) • Калибр: 9мм • [R] Перезарядка • [T] Тип.' },
  ak47:     { id: 'ak47',     name: 'Автомат АК-47', cat: 'weapon', stack: 1, maxDur: 280, wbTier: 3, bpCost: 350, dmg: 39, rate: 0.112, range: 145, mag: 30, reloadT: 2.5, ammoType: 'ammo_rifle',   auto: true,  spread: 0.019, glb: 'gun_ak47', vmRotY: Math.PI, vmScale: 0.84, sfx: 'ak47', cost: { metal: 420, wood: 140, hqm: 50, gears: 3, spring: 4, scrap: 180 }, desc: 'Штурмовой автомат Rust (магазин 30 патр.) • Калибр: 5.56мм • [R] Перезарядка • [T] Тип!' },
  bolt:            { id: 'bolt',            name: 'Болтовка',        cat: 'weapon', stack: 1, maxDur: 220, wbTier: 3, bpCost: 350, dmg: 90,  rate: 1.22, range: 220, mag: 4,  reloadT: 2.8, ammoType: 'ammo_rifle',  auto: false, spread: 0.004, scoped: true, glb: 'gun_bolt', vmRotY: Math.PI / 2, vmScale: 0.94, sfx: 'awp', cost: { metal: 450, hqm: 35, spring: 3, scrap: 180 }, desc: 'Снайперская винтовка Bolt Action (4 патр.) • Калибр: 5.56мм • [R] Перезарядка.' },
  rocket_launcher: { id: 'rocket_launcher', name: 'Ракетница (RPG)', cat: 'weapon', stack: 1, maxDur: 120, wbTier: 3, bpCost: 400, dmg: 150, rate: 1.60, range: 150, mag: 1,  reloadT: 3.3, ammoType: 'ammo_rocket', auto: false, spread: 0.008, isRocket: true, cost: { metal: 500, hqm: 40, gears: 6, spring: 3 }, desc: '🚀 Мощная рейд-ракетница (1 ракета в стволе, [R] перезарядка, [T] тип ракеты)!' },
  dynamite:        { id: 'dynamite',        name: 'Связка динамита', cat: 'weapon', stack: 8, wbTier: 1, bpCost: 125, dmg: 135, rate: 0.95, range: 18,  raidDmg: 280, splashR: 4.4, fuseTime: 3.5, throwable: 'dynamite', melee: true, consumable: true, cost: { gunpowder: 75, cloth: 20, metal: 40 }, desc: '🧨 Бросковая связка динамита (Верстак Ур.1)! Прилипает к стене/двери, горит 3.5с и взрывается (280 рейд-урона по области)!' },
  c4raid:          { id: 'c4raid',          name: 'Заряд C4',        cat: 'weapon', stack: 5, wbTier: 3, bpCost: 450, dmg: 320, rate: 1.10, range: 10,  raidDmg: 1150, splashR: 6.5, fuseTime: 4.0, throwable: 'c4raid', melee: true, consumable: true, cost: { gunpowder: 120, hqm: 15, gears: 3, cloth: 30 }, desc: '💣 Мощнейший заряд C4 с таймером 4с! Прилипает к стене/двери и разносит постройки в радиусе 6.5м (1150 рейд-урона)!' },

  // RARE UNCRAFTABLE MILITARY-GRADE WEAPONS — DROP EXCLUSIVELY ON THE OFFSHORE OIL RIG!
  m4:            { id: 'm4',            name: 'LR-300 (Военная)',  cat: 'weapon', stack: 1, maxDur: 320, uncraftable: true, dmg: 37, rate: 0.092, range: 155, mag: 30,  reloadT: 2.3, ammoType: 'ammo_rifle',  auto: true,  spread: 0.011, glb: 'gun_m4',   vmRotY: Math.PI,     vmScale: 0.82, sfx: 'm4a1s', desc: '🎖️ ВОЕННОЕ ОРУЖИЕ (магазин 30 патр., 5.56мм) • [R] Перезарядка • Выбивается ТОЛЬКО на Нефтянке!' },
  mp5_mil:       { id: 'mp5_mil',       name: 'MP5A4 (Военный)',   cat: 'weapon', stack: 1, maxDur: 300, uncraftable: true, dmg: 29, rate: 0.082, range: 115, mag: 30,  reloadT: 2.1, ammoType: 'ammo_pistol', auto: true,  spread: 0.016, glb: 'gun_mp5',  vmRotY: -Math.PI / 2, vmScale: 0.64, sfx: 'mp9',   desc: '🎖️ ВОЕННОЕ ОРУЖИЕ (магазин 30 патр., 9мм) • [R] Перезарядка • Выбивается ТОЛЬКО на Нефтянке!' },
  m249:          { id: 'm249',          name: 'Пулемёт M249',      cat: 'weapon', stack: 1, maxDur: 420, uncraftable: true, dmg: 45, rate: 0.095, range: 170, mag: 100, reloadT: 4.2, ammoType: 'ammo_rifle',  auto: true,  spread: 0.022, glb: 'gun_m249', vmRotY: -Math.PI / 2, vmScale: 0.90, sfx: 'ak47',  desc: '🎖️ ВОЕННЫЙ ПУЛЕМЁТ (лента 100 патр., 5.56мм) • [R] Перезарядка • Выбивается ТОЛЬКО на Нефтянке!' },
  l96:           { id: 'l96',           name: 'Снайперка L96',     cat: 'weapon', stack: 1, maxDur: 260, uncraftable: true, dmg: 115, rate: 1.32, range: 270, mag: 5,   reloadT: 2.9, ammoType: 'ammo_rifle',  auto: false, spread: 0.002, scoped: true, glb: 'gun_l96', vmRotY: Math.PI, vmScale: 0.96, sfx: 'awp', desc: '🎖️ ВОЕННАЯ СНАЙПЕРКА (5 патр., 5.56мм) • [R] Перезарядка • Выбивается ТОЛЬКО на Нефтянке!' },
  mil_rifle_kit: { id: 'mil_rifle_kit', name: 'Набор воен. винтовки', cat: 'med', stack: 2, uncraftable: true, usable: 'mil_kit', desc: '🎖️ ВОЕННЫЙ КЕЙС С НЕФТЯНКИ! «Использовать» — выпадет военная пушка (LR-300/MP5/M249/L96) + 60 патронов нужного калибра + 15 МВК!' },

  // ==================== WEARABLE ARMOR & CLOTHING (MВК + COMPONENTS FOR HIGH TIER!) ====================
  burlap_headwrap: { id: 'burlap_headwrap', name: 'Тканевая повязка',   cat: 'armor', stack: 1, wbTier: 0, bpCost: 0,   slot: 'head',  prot: { bullet: 10, melee: 12, rad: 8 },  cost: { cloth: 20 }, desc: 'Лёгкая защита головы от ветра и радиации.' },
  wood_helmet:     { id: 'wood_helmet',     name: 'Деревянный шлем',    cat: 'armor', stack: 1, wbTier: 0, bpCost: 0,   slot: 'head',  prot: { bullet: 18, melee: 22, rad: 6 },  cost: { wood: 140, cloth: 15 }, desc: 'Самодельный шлем из плотного дерева.' },
  coffee_helmet:   { id: 'coffee_helmet',   name: 'Кофейный шлем',      cat: 'armor', stack: 1, wbTier: 1, bpCost: 75,  slot: 'head',  prot: { bullet: 34, melee: 32, rad: 12 }, cost: { metal: 120, cloth: 25, gears: 1, scrap: 35 }, desc: 'Классический шлем Coffee Can из стали (Верстак Ур.1 + Шестерня).' },
  metal_facemask:  { id: 'metal_facemask',  name: 'Железная маска',     cat: 'armor', stack: 1, wbTier: 3, bpCost: 275, slot: 'head',  prot: { bullet: 48, melee: 45, rad: 16 }, cost: { metal: 240, hqm: 22, spring: 2, cloth: 40, scrap: 100 }, desc: 'Топовая металлическая маска Rust (Верстак Ур.3 + 22 МВК + 2 Пружины).' },

  burlap_shirt:    { id: 'burlap_shirt',    name: 'Тканевая куртка',    cat: 'armor', stack: 1, wbTier: 0, bpCost: 0,   slot: 'shirt', prot: { bullet: 10, melee: 12, rad: 10 }, cost: { cloth: 30 }, desc: 'Стартовая одежда из мешковины (носится под бронежилетом!).' },
  leather_poncho:  { id: 'leather_poncho',  name: 'Кожаное пончо',      cat: 'armor', stack: 1, wbTier: 0, bpCost: 0,   slot: 'chest', prot: { bullet: 18, melee: 28, rad: 12 }, cost: { leather: 25, cloth: 15 }, desc: 'Прочная накидка из кожи кабана/медведя — отличная стартовая защита от зверей и пуль!' },
  wood_chest:      { id: 'wood_chest',      name: 'Деревянная кираса',  cat: 'armor', stack: 1, wbTier: 0, bpCost: 0,   slot: 'chest', prot: { bullet: 22, melee: 26, rad: 8 },  cost: { wood: 220, cloth: 25 }, desc: 'Защита груди из деревянных пластин.' },
  roadsign_jacket: { id: 'roadsign_jacket', name: 'Броня из знаков',    cat: 'armor', stack: 1, wbTier: 2, bpCost: 125, slot: 'chest', prot: { bullet: 36, melee: 36, rad: 15 }, cost: { metal: 160, hqm: 8, gears: 2, cloth: 40, scrap: 55 }, desc: 'Бронежилет из дорожных знаков (Верстак Ур.2 + МВК + Шестерни).' },
  metal_chest:     { id: 'metal_chest',     name: 'Металл. нагрудник',  cat: 'armor', stack: 1, wbTier: 3, bpCost: 325, slot: 'chest', prot: { bullet: 52, melee: 48, rad: 18 }, cost: { metal: 320, hqm: 32, gears: 2, spring: 3, cloth: 50, scrap: 125 }, desc: 'Тяжёлый стальной нагрудник (Верстак Ур.3 + 32 МВК + Шестерни + Пружины)!' },

  burlap_pants:    { id: 'burlap_pants',    name: 'Тканевые штаны',     cat: 'armor', stack: 1, wbTier: 0, bpCost: 0,   slot: 'legs',  prot: { bullet: 8,  melee: 10, rad: 8 },  cost: { cloth: 25 }, desc: 'Простые штаны выжившего.' },
  roadsign_kilt:   { id: 'roadsign_kilt',   name: 'Килт из знаков',     cat: 'armor', stack: 1, wbTier: 2, bpCost: 100, slot: 'legs',  prot: { bullet: 24, melee: 28, rad: 12 }, cost: { metal: 130, hqm: 6, gears: 1, cloth: 35, scrap: 40 }, desc: 'Защитный килт из дорожных знаков (Верстак Ур.2 + МВК).' },

  boots:           { id: 'boots',           name: 'Кожаные ботинки',    cat: 'armor', stack: 1, wbTier: 1, bpCost: 60,  slot: 'feet',  prot: { bullet: 12, melee: 16, rad: 10 }, cost: { cloth: 45, metal: 30 }, desc: 'Прочные ботинки (Верстак Ур.1).' },
  tact_gloves:     { id: 'tact_gloves',     name: 'Такт. перчатки',     cat: 'armor', stack: 1, wbTier: 1, bpCost: 60,  slot: 'hands', prot: { bullet: 10, melee: 14, rad: 8 },  cost: { cloth: 40, metal: 40, scrap: 20 }, desc: 'Армейские перчатки — видны от 1-го лица (Верстак Ур.1)!' },
  hazmat:          { id: 'hazmat',          name: 'Антирад-костюм',     cat: 'armor', stack: 1, wbTier: 2, bpCost: 175, slot: 'suit',  prot: { bullet: 30, melee: 28, rad: 95 }, cost: { cloth: 90, hqm: 12, gears: 2, metal: 120, scrap: 85 }, desc: 'Костюм химзащиты Hazmat: 95% защита от радиации (Верстак Ур.2 + МВК + Шестерни)!' },

  // RARE UNCRAFTABLE MILITARY TACTICAL ARMOR SET — DROPS EXCLUSIVELY ON OIL RIG & AIRDROP!
  kevlar_helmet:   { id: 'kevlar_helmet',   name: 'Тактический шлем',         cat: 'armor', stack: 1, uncraftable: true, slot: 'head',  prot: { bullet: 56, melee: 52, rad: 20 }, desc: '🎖️ ВОЕННАЯ БРОНЯ (НЕ КРАФТИТСЯ)! Армейский тактический шлем с ПНВ-креплением и очками. ТОЛЬКО Нефтянка и Аирдроп!' },
  kevlar_vest:     { id: 'kevlar_vest',     name: 'Тактический бронежилет',   cat: 'armor', stack: 1, uncraftable: true, slot: 'chest', prot: { bullet: 60, melee: 55, rad: 22 }, desc: '🎖️ ВОЕННАЯ БРОНЯ (НЕ КРАФТИТСЯ)! Армейский тактический плитник с подсумками MOLLE и рацией. ТОЛЬКО Нефтянка и Аирдроп!' },
  mil_shirt:       { id: 'mil_shirt',       name: 'Пустынная кам. рубашка',   cat: 'armor', stack: 1, uncraftable: true, slot: 'shirt', prot: { bullet: 18, melee: 20, rad: 14 }, desc: '🎖️ ВОЕННАЯ ФОРМА (НЕ КРАФТИТСЯ)! Пустынная камуфляжная боевая рубашка (носится под бронежилетом, видна от 1-го лица!). ТОЛЬКО Нефтянка и Аирдроп!' },
  kevlar_pants:    { id: 'kevlar_pants',    name: 'Пустынные кам. штаны',     cat: 'armor', stack: 1, uncraftable: true, slot: 'legs',  prot: { bullet: 34, melee: 34, rad: 16 }, desc: '🎖️ ВОЕННАЯ ФОРМА (НЕ КРАФТИТСЯ)! Пустынные камуфляжные тактические штаны с наколенниками. ТОЛЬКО Нефтянка и Аирдроп!' },
  kevlar_boots:    { id: 'kevlar_boots',    name: 'Армейские берцы',          cat: 'armor', stack: 1, uncraftable: true, slot: 'feet',  prot: { bullet: 18, melee: 22, rad: 12 }, desc: '🎖️ ВОЕННАЯ БРОНЯ (НЕ КРАФТИТСЯ)! Усиленные пустынные тактические берцы. ТОЛЬКО Нефтянка и Аирдроп!' },
  kevlar_gloves:   { id: 'kevlar_gloves',   name: 'Военные перчатки',         cat: 'armor', stack: 1, uncraftable: true, slot: 'hands', prot: { bullet: 15, melee: 18, rad: 10 }, desc: '🎖️ ВОЕННАЯ БРОНЯ (НЕ КРАФТИТСЯ)! Тактические армейские перчатки (видны от 1-го лица). ТОЛЬКО Нефтянка и Аирдроп!' },

  // ==================== MEDICAL & FOOD ====================
  bandage:      { id: 'bandage',      name: 'Бинт',           cat: 'med', stack: 10, wbTier: 0, bpCost: 0,  usable: 'heal30',      cost: { cloth: 15 }, desc: 'Восстанавливает +30 HP (ПКМ в инвентаре или ЛКМ в руке).' },
  syringe:      { id: 'syringe',      name: 'Мед. шприц',     cat: 'med', stack: 6,  wbTier: 1, bpCost: 75, usable: 'heal65',      cost: { cloth: 30, metal: 20 }, desc: '+65 HP и мгновенно выводит всю радиацию (Верстак Ур.1)!' },
  food_can:     { id: 'food_can',     name: 'Тушёнка',        cat: 'med', stack: 10, usable: 'food',        cost: { wood: 25, cloth: 10 }, desc: '+45 сытости и +10 здоровья.' },
  raw_meat:     { id: 'raw_meat',     name: 'Сырое мясо',     cat: 'med', stack: 20, usable: 'raw_meat',    desc: '🥩 Сырое мясо кабана или медведя! Пожарьте на Костре или в Печи → Жареное мясо (+55 сытости, +25 HP). Сырым есть опасно!' },
  cooked_meat:  { id: 'cooked_meat',  name: 'Жареное мясо',   cat: 'med', stack: 20, usable: 'cooked_meat', desc: '🍖 Сочный прожаренный стейк с костра! Восстанавливает +55 сытости и +25 HP.' },
  water_bottle: { id: 'water_bottle', name: 'Фляга воды',     cat: 'med', stack: 10, usable: 'water',       cost: { wood: 20 }, desc: '+55 жажды и -15 радиации.' },

  // ==================== RUST MODULAR CAR ENGINE PARTS (5 TYPES x 3 QUALITY TIERS!) ====================
  car_carb_1:   { id: 'car_carb_1',   name: 'Карбюратор (Ур.1)',  cat: 'car', stack: 4, carPart: 'car_carb',   carTier: 1, wbTier: 1, bpCost: 35,  cost: { metal: 75, gears: 1 },          desc: '🔧 Деталь двигателя низкого качества (Ур.1 • Верстак Ур.1). Вставьте в капот машины [R]!' },
  car_carb_2:   { id: 'car_carb_2',   name: 'Карбюратор (Ур.2)',  cat: 'car', stack: 4, carPart: 'car_carb',   carTier: 2, wbTier: 2, bpCost: 75,  cost: { metal: 120, hqm: 6, gears: 2 },  desc: '🔵 Деталь двигателя среднего качества (Ур.2 • Верстак Ур.2): +45% мощности и скорости авто!' },
  car_carb_3:   { id: 'car_carb_3',   name: 'Карбюратор (Ур.3)',  cat: 'car', stack: 4, carPart: 'car_carb',   carTier: 3, wbTier: 3, bpCost: 140, cost: { metal: 160, hqm: 16, gears: 3 }, desc: '🌟 Деталь двигателя высшего качества (Ур.3 • Верстак Ур.3): максимум скорости (до 110 км/ч) и экономии ТНК!' },
  car_crank_1:  { id: 'car_crank_1',  name: 'Коленвал (Ур.1)',    cat: 'car', stack: 4, carPart: 'car_crank',  carTier: 1, wbTier: 1, bpCost: 35,  cost: { metal: 85, gears: 1 },          desc: '🔧 Коленвал низкого качества (Ур.1 • Верстак Ур.1). Вставьте в капот машины [R]!' },
  car_crank_2:  { id: 'car_crank_2',  name: 'Коленвал (Ур.2)',    cat: 'car', stack: 4, carPart: 'car_crank',  carTier: 2, wbTier: 2, bpCost: 75,  cost: { metal: 130, hqm: 6, gears: 2 },  desc: '🔵 Коленвал среднего качества (Ур.2 • Верстак Ур.2): мощная тяга в гору и разгон!' },
  car_crank_3:  { id: 'car_crank_3',  name: 'Коленвал (Ур.3)',    cat: 'car', stack: 4, carPart: 'car_crank',  carTier: 3, wbTier: 3, bpCost: 140, cost: { metal: 170, hqm: 16, gears: 3 }, desc: '🌟 Коленвал высшего качества (Ур.3 • Верстак Ур.3): топовый крутящий момент!' },
  car_piston_1: { id: 'car_piston_1', name: 'Поршни (Ур.1)',      cat: 'car', stack: 4, carPart: 'car_piston', carTier: 1, wbTier: 1, bpCost: 35,  cost: { metal: 70, spring: 1 },         desc: '🔧 Поршни низкого качества (Ур.1 • Верстак Ур.1). Вставьте в капот машины [R]!' },
  car_piston_2: { id: 'car_piston_2', name: 'Поршни (Ур.2)',      cat: 'car', stack: 4, carPart: 'car_piston', carTier: 2, wbTier: 2, bpCost: 75,  cost: { metal: 115, hqm: 6, spring: 1 }, desc: '🔵 Поршни среднего качества (Ур.2 • Верстак Ур.2): быстрый набор скорости!' },
  car_piston_3: { id: 'car_piston_3', name: 'Поршни (Ур.3)',      cat: 'car', stack: 4, carPart: 'car_piston', carTier: 3, wbTier: 3, bpCost: 140, cost: { metal: 155, hqm: 15, spring: 2 },desc: '🌟 Поршни высшего качества (Ур.3 • Верстак Ур.3): максимальная отдача двигателя!' },
  car_spark_1:  { id: 'car_spark_1',  name: 'Свечи (Ур.1)',       cat: 'car', stack: 4, carPart: 'car_spark',  carTier: 1, wbTier: 1, bpCost: 30,  cost: { metal: 55 },                    desc: '🔧 Свечи зажигания низкого качества (Ур.1 • Верстак Ур.1). Вставьте в капот [R]!' },
  car_spark_2:  { id: 'car_spark_2',  name: 'Свечи (Ур.2)',       cat: 'car', stack: 4, carPart: 'car_spark',  carTier: 2, wbTier: 2, bpCost: 65,  cost: { metal: 95, hqm: 5 },             desc: '🔵 Свечи зажигания среднего качества (Ур.2 • Верстак Ур.2): экономия Топлива ТНК!' },
  car_spark_3:  { id: 'car_spark_3',  name: 'Свечи (Ур.3)',       cat: 'car', stack: 4, carPart: 'car_spark',  carTier: 3, wbTier: 3, bpCost: 125, cost: { metal: 130, hqm: 12 },           desc: '🌟 Свечи зажигания высшего качества (Ур.3 • Верстак Ур.3): минимальный расход топлива!' },
  car_valve_1:  { id: 'car_valve_1',  name: 'Клапаны (Ур.1)',     cat: 'car', stack: 4, carPart: 'car_valve',  carTier: 1, wbTier: 1, bpCost: 30,  cost: { metal: 65, spring: 1 },         desc: '🔧 Клапаны низкого качества (Ур.1 • Верстак Ур.1). Вставьте в капот машины [R]!' },
  car_valve_2:  { id: 'car_valve_2',  name: 'Клапаны (Ур.2)',     cat: 'car', stack: 4, carPart: 'car_valve',  carTier: 2, wbTier: 2, bpCost: 70,  cost: { metal: 110, hqm: 5, spring: 1 }, desc: '🔵 Клапаны среднего качества (Ур.2 • Верстак Ур.2): плавный ход и ускорение!' },
  car_valve_3:  { id: 'car_valve_3',  name: 'Клапаны (Ур.3)',     cat: 'car', stack: 4, carPart: 'car_valve',  carTier: 3, wbTier: 3, bpCost: 135, cost: { metal: 150, hqm: 14, spring: 2 },desc: '🌟 Клапаны высшего качества (Ур.3 • Верстак Ур.3): элитная производительность авто!' }
};

export const CRAFT_TABS = [
  { id: 'all',    name: 'Все' },
  { id: 'tool',   name: 'Инструм.' },
  { id: 'build',  name: 'База' },
  { id: 'farm',   name: '🌾 Ферма' },
  { id: 'elec',   name: '⚡ Электрика' },
  { id: 'car',    name: '🚗 Авто' },
  { id: 'weapon', name: 'Оружие' },
  { id: 'armor',  name: 'Броня' },
  { id: 'med',    name: 'Мед/Патр.' }
];

export const CRAFT_LIST = [
  'hatchet', 'pickaxe', 'chainsaw', 'jackhammer', 'torch', 'plan', 'hammer',
  'ext_wall_wood', 'ext_gate_wood', 'ext_wall_stone', 'ext_gate_stone',
  'door_wood', 'door_metal', 'door_garage', 'door_hqm',
  'win_wood', 'win_metal', 'win_glass', 'win_hqm',
  'codelock',
  'tc', 'bag', 'campfire', 'furnace', 'crate', 'repair_bench', 'wb1', 'wb2', 'wb3',
  'hose_tool', 'planter_tarp', 'water_pump', 'water_purifier', 'sprinkler',
  'eng_wb', 'wire_tool', 'windmill', 'solar_panel', 'battery', 'splitter', 'elec_switch', 'ceiling_light', 'auto_turret',
  'car_carb_1', 'car_crank_1', 'car_piston_1', 'car_spark_1', 'car_valve_1',
  'car_carb_2', 'car_crank_2', 'car_piston_2', 'car_spark_2', 'car_valve_2',
  'car_carb_3', 'car_crank_3', 'car_piston_3', 'car_spark_3', 'car_valve_3',
  'gunpowder',
  'ammo_pistol', 'ammo_pistol_hv', 'ammo_pistol_inc', 'ammo_pistol_exp',
  'ammo_buckshot', 'ammo_buckshot_hv', 'ammo_buckshot_inc', 'ammo_buckshot_exp',
  'ammo_rifle', 'ammo_rifle_hv', 'ammo_rifle_inc', 'ammo_rifle_exp',
  'ammo_rocket', 'ammo_rocket_hv', 'ammo_rocket_inc',
  'bow', 'revolver', 'shotgun', 'smg', 'ak47', 'bolt', 'rocket_launcher', 'dynamite', 'c4raid',
  'burlap_headwrap', 'wood_helmet', 'coffee_helmet', 'metal_facemask',
  'burlap_shirt', 'leather_poncho', 'wood_chest', 'roadsign_jacket', 'metal_chest',
  'burlap_pants', 'roadsign_kilt', 'boots', 'tact_gloves', 'hazmat',
  'bandage', 'syringe', 'food_can', 'water_bottle'
];

export const DOOR_DEFS = {
  1: { id: 'door_wood',   name: 'Деревянная дверь', hp: 200,  tex: 'wood',      resKey: 'wood'  },
  2: { id: 'door_metal',  name: 'Железная дверь',   hp: 600,  tex: 'metal',     resKey: 'metal' },
  3: { id: 'door_hqm',    name: 'МВК дверь',        hp: 2200, tex: 'hqm_armor', resKey: 'hqm'   },
  4: { id: 'door_garage', name: 'Гаражная дверь',   hp: 900,  tex: 'metal',     resKey: 'metal', isGarage: true }
};

export const WINDOW_DEFS = {
  1: { id: 'win_wood',  name: 'Деревянное окно',  hp: 250,  resKey: 'wood'  },
  2: { id: 'win_metal', name: 'Железное окно',    hp: 600,  resKey: 'metal' },
  3: { id: 'win_glass', name: 'Бронестекло',      hp: 900,  resKey: 'hqm'   },
  4: { id: 'win_hqm',   name: 'МВК окно-бойница', hp: 2000, resKey: 'hqm'   }
};

// AUTHENTIC RUST REPAIR BENCH COST (scales proportionally with missing durability; military items repair with HQM + Metal!)
export function getRepairCost(itemId, missingFrac = 1.0) {
  const it = ITEMS[itemId];
  if (!it || !it.maxDur) return null;
  const f = Math.max(0.18, Math.min(1.0, missingFrac)) * 0.45;
  if (it.id === 'rock') return { stone: Math.max(10, Math.round(30 * f)) };
  if (it.uncraftable) {
    return { metal: Math.max(30, Math.round(160 * f)), hqm: Math.max(4, Math.round(24 * f)) };
  }
  const base = it.cost;
  if (!base) return { metal: Math.max(20, Math.round(80 * f)) };
  const out = {};
  for (const [k, v] of Object.entries(base)) {
    if (k === 'scrap' || k === 'gears' || k === 'spring' || k === 'tech_trash' || k === 'lowgrade') continue;
    const amt = Math.max(2, Math.round(v * f));
    out[k] = amt;
  }
  if (!Object.keys(out).length) out.metal = Math.max(15, Math.round(60 * f));
  return out;
}

// AUTHENTIC RUST RECYCLER YIELDS (breaks components, weapons, armor, doors & items into Scrap / HQM / Metal / Cloth!)
export function getRecycleYield(itemId) {
  const special = {
    gears:         { scrap: 10, metal: 15 },
    spring:        { scrap: 12, hqm: 3 },
    tech_trash:    { scrap: 20, hqm: 2 },
    card_green:    { scrap: 15 },
    card_blue:     { scrap: 35, metal: 15 },
    card_red:      { scrap: 75, hqm: 5 },
    m4:            { hqm: 24, spring: 2, gears: 2, scrap: 55 },
    mp5_mil:       { hqm: 18, spring: 2, gears: 1, scrap: 45 },
    m249:          { hqm: 40, spring: 4, gears: 3, scrap: 90 },
    l96:           { hqm: 32, spring: 3, gears: 2, scrap: 75 },
    mil_rifle_kit: { hqm: 25, gears: 3, spring: 3, scrap: 80 },
    kevlar_helmet: { hqm: 18, cloth: 30, scrap: 45 },
    kevlar_vest:   { hqm: 24, cloth: 40, gears: 2, scrap: 60 },
    mil_shirt:     { cloth: 45, leather: 10, scrap: 30 },
    kevlar_pants:  { hqm: 14, cloth: 30, scrap: 35 },
    kevlar_boots:  { hqm: 10, leather: 12, scrap: 25 },
    kevlar_gloves: { hqm: 8,  leather: 10, scrap: 22 },
    leather:       { cloth: 1 },
    food_can:      { metal: 8 },
    water_bottle:  { cloth: 6 },
    ammo_pistol:       { metal: 1, gunpowder: 1 },
    ammo_pistol_hv:    { metal: 1, gunpowder: 1 },
    ammo_pistol_inc:   { metal: 1, gunpowder: 1, sulfur: 1 },
    ammo_pistol_exp:   { metal: 1, gunpowder: 2, sulfur: 1 },
    ammo_buckshot:     { metal: 2, gunpowder: 1 },
    ammo_buckshot_hv:  { metal: 2, gunpowder: 2 },
    ammo_buckshot_inc: { metal: 2, gunpowder: 2, sulfur: 1 },
    ammo_buckshot_exp: { metal: 2, gunpowder: 3, sulfur: 2 },
    ammo_rifle:        { metal: 2, gunpowder: 1 },
    ammo_rifle_hv:     { metal: 2, gunpowder: 2 },
    ammo_rifle_inc:    { metal: 2, gunpowder: 2, sulfur: 1 },
    ammo_rifle_exp:    { metal: 2, gunpowder: 3, sulfur: 2 },
    ammo_rocket:       { metal: 40, gunpowder: 60, lowgrade: 10 },
    ammo_rocket_hv:    { metal: 25, gunpowder: 40 },
    ammo_rocket_inc:   { metal: 30, gunpowder: 45, lowgrade: 20 }
  };
  if (special[itemId]) return special[itemId];
  const it = ITEMS[itemId];
  if (!it || !it.cost) return null;
  const out = {};
  const div = it.craftQty && it.craftQty > 1 ? it.craftQty : 1;
  for (const [k, v] of Object.entries(it.cost)) {
    const amt = Math.max(1, Math.floor((v / div) * 0.55));
    if (amt > 0) out[k] = amt;
  }
  return Object.keys(out).length ? out : null;
}

export const OUTPOST_ZONE = {
  id: 'outpost',
  name: 'Мирный город (Outpost)',
  ico: '🛡️',
  x: 120,
  z: 1480,
  r: 76
};

export const OUTPOST_SHOPS = {
  weapons: {
    title: '🔫 Оружейный арсенал (Outpost)',
    items: [
      { id: 'bow',               qty: 1,  price: 25 },
      { id: 'revolver',          qty: 1,  price: 95 },
      { id: 'shotgun',           qty: 1,  price: 185 },
      { id: 'smg',               qty: 1,  price: 280 },
      { id: 'ammo_pistol',       qty: 24, price: 30 },
      { id: 'ammo_pistol_hv',    qty: 20, price: 50 },
      { id: 'ammo_pistol_inc',   qty: 18, price: 65 },
      { id: 'ammo_buckshot',     qty: 14, price: 35 },
      { id: 'ammo_buckshot_hv',  qty: 12, price: 55 },
      { id: 'ammo_buckshot_inc', qty: 10, price: 70 },
      { id: 'ammo_rifle',        qty: 24, price: 55 },
      { id: 'ammo_rifle_hv',     qty: 20, price: 85 },
      { id: 'ammo_rifle_inc',    qty: 18, price: 95 },
      { id: 'syringe',           qty: 2,  price: 45 }
    ]
  },
  armor: {
    title: '🛡️ Магазин брони и костюмов (Outpost)',
    items: [
      { id: 'coffee_helmet',   qty: 1, price: 95 },
      { id: 'roadsign_jacket', qty: 1, price: 155 },
      { id: 'roadsign_kilt',   qty: 1, price: 120 },
      { id: 'boots',           qty: 1, price: 70 },
      { id: 'tact_gloves',     qty: 1, price: 65 },
      { id: 'hazmat',          qty: 1, price: 220 },
      { id: 'metal_facemask',  qty: 1, price: 380 },
      { id: 'metal_chest',     qty: 1, price: 440 }
    ]
  },
  resources: {
    title: '🧱 Ресурсы и компоненты (Outpost)',
    items: [
      { id: 'wood',         qty: 500, price: 25 },
      { id: 'stone',        qty: 500, price: 35 },
      { id: 'metal',        qty: 300, price: 55 },
      { id: 'hqm',          qty: 20,  price: 90 },
      { id: 'gears',        qty: 3,   price: 75 },
      { id: 'spring',       qty: 2,   price: 80 },
      { id: 'tech_trash',   qty: 1,   price: 90 },
      { id: 'lowgrade',     qty: 50,  price: 40 },
      { id: 'gunpowder',    qty: 60,  price: 55 },
      { id: 'sulfur',       qty: 200, price: 65 },
      { id: 'cloth',        qty: 120, price: 30 },
      { id: 'door_metal',   qty: 1,   price: 45 },
      { id: 'codelock',     qty: 1,   price: 45 },
      { id: 'hatchet',      qty: 1,   price: 35 },
      { id: 'pickaxe',      qty: 1,   price: 35 },
      { id: 'chainsaw',     qty: 1,   price: 125 },
      { id: 'jackhammer',   qty: 1,   price: 150 },
      { id: 'car_carb_1',   qty: 1,   price: 25 },
      { id: 'car_crank_1',  qty: 1,   price: 25 },
      { id: 'car_piston_1', qty: 1,   price: 25 },
      { id: 'car_spark_1',  qty: 1,   price: 20 },
      { id: 'car_valve_1',  qty: 1,   price: 20 },
      { id: 'car_carb_2',   qty: 1,   price: 65 },
      { id: 'car_crank_2',  qty: 1,   price: 65 },
      { id: 'car_piston_2', qty: 1,   price: 65 },
      { id: 'car_spark_2',  qty: 1,   price: 55 },
      { id: 'car_valve_2',  qty: 1,   price: 55 },
      { id: 'wb1',          qty: 1,   price: 80 },
      { id: 'hose_tool',    qty: 1,   price: 20 },
      { id: 'planter_tarp', qty: 1,   price: 35 },
      { id: 'seed_corn',    qty: 4,   price: 20 },
      { id: 'seed_millet',  qty: 4,   price: 20 },
      { id: 'seed_pumpkin', qty: 4,   price: 25 },
      { id: 'food_can',     qty: 3,   price: 20 },
      { id: 'water_bottle', qty: 3,   price: 15 }
    ]
  }
};

export const OUTPOST_SELL_OFFERS = [
  { id: 'wood',    qty: 300, scrap: 15 },
  { id: 'stone',   qty: 250, scrap: 20 },
  { id: 'metal',   qty: 150, scrap: 30 },
  { id: 'hqm',     qty: 10,  scrap: 35 },
  { id: 'sulfur',  qty: 100, scrap: 35 },
  { id: 'cloth',   qty: 80,  scrap: 20 },
  { id: 'leather', qty: 40,  scrap: 25 },
  { id: 'corn',    qty: 10,  scrap: 25 },
  { id: 'millet',  qty: 12,  scrap: 30 },
  { id: 'pumpkin', qty: 8,   scrap: 32 }
];

export const BUILD_PIECES = [
  { id: 'foundation',     name: 'Фундамент (4-уг.)',  costWood: 50 },
  { id: 'tri_foundation', name: 'Треуг. фундамент',   costWood: 35 },
  { id: 'wall',           name: 'Стена',              costWood: 40 },
  { id: 'doorway',        name: 'Дверной проём',      costWood: 45 },
  { id: 'window',         name: 'Окно',               costWood: 40 },
  { id: 'floor',          name: 'Потолок / Пол',      costWood: 40 },
  { id: 'tri_floor',      name: 'Треуг. потолок',     costWood: 30 },
  { id: 'stairs',         name: 'Лестница',           costWood: 50 }
];

export const BUILD_TIERS = [
  { id: 'twig',  name: 'Солома', hp: 60,   tex: 'twig',      resKey: 'wood',  costQty: 0,   decayTick: 4.5 },
  { id: 'wood',  name: 'Дерево', hp: 250,  tex: 'wood',      resKey: 'wood',  costQty: 120, decayTick: 3.0 },
  { id: 'stone', name: 'Камень', hp: 550,  tex: 'stone',     resKey: 'stone', costQty: 160, decayTick: 2.0 },
  { id: 'metal', name: 'Металл', hp: 1100, tex: 'metal',     resKey: 'metal', costQty: 180, decayTick: 1.4 },
  { id: 'hqm',   name: 'МВК',    hp: 2200, tex: 'hqm_armor', resKey: 'hqm',   costQty: 25,  decayTick: 1.0 }
];

export const OIL_RIG_ZONE = {
  id: 'oilrig',
  name: 'Нефтянка (Oil Rig)',
  ico: '🛢️',
  x: 4150,
  z: -2950,
  r: 48
};

export const HARBOR_DOCK = {
  x: 3860,
  z: 0,
  yaw: 0,
  pierEdgeX: 3848,
  pierY: 3.15
};

export const MONUMENTS = [
  { id: 'dome',        name: 'Сфера (Dome)',     ico: '🌐', x:     0, z:  -290, r: 38, rad: 1.0,  cardTag: '🟥',     desc: '☢️ Радиация • Учёные • 🟥 Красное хранилище (редкий шанс на АК-47)' },
  { id: 'gas',         name: 'Заправка Oxum',    ico: '⛽', x: -1950, z:  -780, r: 32, rad: 0.0,  cardTag: '🟩',     desc: 'Безопасная РТ (без ботов и АК) • 🟩 Зелёная карта • мин. шанс Револьвер/Дробовик' },
  { id: 'market',      name: 'Супермаркет',      ico: '🛒', x:  1980, z: -1250, r: 32, rad: 0.0,  cardTag: '🟩',     desc: 'Безопасная РТ (без ботов и АК) • 🟩 Зелёная карта • мин. шанс Револьвер/Дробовик' },
  { id: 'satellite',   name: 'Спутники',         ico: '📡', x: -2050, z:  1620, r: 36, rad: 0.7,  cardTag: '🟩→🟦',  desc: '☢️ Радиация • Учёные • 🟩 Зелёная комната (внутри 🟦 Синяя карта)' },
  { id: 'airfield',    name: 'Аэродром',         ico: '✈️', x:  2050, z:  1680, r: 46, rad: 0.0,  cardTag: '🟩/🟦→🟥', desc: 'Учёные • 2 ангара, вышка и разбитый самолёт • 🟩 и 🟦 комнаты (🟥 Красная карта)' },
  { id: 'powerplant',  name: 'Электростанция',   ico: '⚡', x: -1680, z: -2280, r: 48, rad: 0.55, cardTag: '🟦→🟥',  desc: '☢️ Градирни, турбинный зал, Учёные • 🟦 Синяя комната (🟥 Красная карта)' },
  { id: 'lighthouse',  name: 'Маяк',             ico: '⚓', x: -3320, z:   -90, r: 28, rad: 0.0,  cardTag: '🟩',     desc: 'Безопасная РТ (без ботов и АК) • 🟩 Зелёная карта • мин. шанс Револьвер/Дробовик' },
  { id: 'launch_site', name: 'Космодром',        ico: '🚀', x:  1420, z: -2320, r: 62, rad: 1.15, cardTag: '🟥',     desc: '🚀 Огромная ракета, стартовая башня, сборочный цех • ☢️ Сильная радиация • 🟥 Красное хранилище + Учёные!' },
  { id: 'trainyard',   name: 'Ж/Д Депо',         ico: '🚂', x: -1580, z:   420, r: 54, rad: 0.45, cardTag: '🟩→🟦',  desc: '🚂 Локомотивы, грузовые вагоны, ремонтный ангар, переработчик • 🟦 Синяя комната + Учёные!' },
  { id: 'harbor',      name: 'Порт (Причал)',    ico: '⚓', x:  3740, z:     0, r: 64, rad: 0.0,  cardTag: '🟩→🟦',  desc: '⚓ Морской порт! Сюда причаливает КАРГО (4 крейта по 3:00)! Кран-балки, склад, переработчик, 🟩 Зелёная комната и лодки RHIB.' }
];

// COMPLETE CONNECTED ASPHALT HIGHWAY NETWORK — LINKS EVERY LAND MONUMENT (ALL 10 RTs + OUTPOST, EXCEPT OFFSHORE OIL RIG!)
export const ROAD_LINKS = [
  // 1. Coast-to-Coast East-West Highway (Lighthouse -> West Ring -> Center -> East Ring -> Marine Harbor!)
  { x0: -3290, z0:   -85, x1: -2450, z1:     0, halfW: 5.4 }, // Маяк <-> Кольцевая
  { x0: -2450, z0:     0, x1:  2450, z1:     0, halfW: 5.8 }, // Главная магистраль Запад-Восток
  { x0:  2450, z0:     0, x1:  3684, z1:     0, halfW: 5.8 }, // Кольцевая <-> Морской Порт
  // 2. North-South Main Highway (North Ring -> Dome -> Center -> Outpost -> South Ring!)
  { x0:     0, z0: -2450, x1:     0, z1:  2450, halfW: 5.8 }, // Главная магистраль Север-Юг (проходит через Сферу)
  { x0:     0, z0:  1480, x1:    78, z1:  1480, halfW: 5.4 }, // Съезд в Аванпост (Outpost)
  // 3. Dedicated Paved Connector Highways into EVERY remaining Radtown!
  { x0: -2272, z0:  -908, x1: -1950, z1:  -780, halfW: 5.2 }, // Кольцевая <-> Заправка Oxum
  { x0: -1950, z0:  -780, x1: -1580, z1:   420, halfW: 5.0 }, // Заправка Oxum <-> Ж/Д Депо
  { x0: -1580, z0:   420, x1: -1580, z1:     0, halfW: 5.2 }, // Ж/Д Депо <-> Магистраль Восток-Запад
  { x0: -1454, z0: -1973, x1: -1680, z1: -2280, halfW: 5.4 }, // Кольцевая <-> Электростанция
  { x0:  1278, z0: -2090, x1:  1420, z1: -2320, halfW: 5.4 }, // Кольцевая <-> Космодром
  { x0:  2072, z0: -1308, x1:  1980, z1: -1250, halfW: 5.2 }, // Кольцевая <-> Супермаркет
  { x0:  1980, z0: -1250, x1:  1980, z1:     0, halfW: 5.0 }, // Супермаркет <-> Магистраль Восток-Запад
  { x0:  1894, z0:  1552, x1:  2050, z1:  1680, halfW: 5.4 }, // Кольцевая <-> Аэродром
  { x0:   195, z0:  1480, x1:  2004, z1:  1680, halfW: 5.0 }, // Аванпост <-> Аэродром
  { x0: -1920, z0:  1517, x1: -2050, z1:  1620, halfW: 5.4 }, // Кольцевая <-> Спутники
  { x0:     0, z0:  1480, x1: -2014, z1:  1620, halfW: 5.0 }  // Аванпост <-> Спутники
];

export function distToRoadNetwork(x, z, ringR = 2450) {
  let minD = Math.abs(Math.hypot(x, z) - ringR);
  for (let i = 0; i < ROAD_LINKS.length; i++) {
    const r = ROAD_LINKS[i];
    const vx = r.x1 - r.x0, vz = r.z1 - r.z0;
    const lenSq = vx * vx + vz * vz;
    if (lenSq < 1) continue;
    const t = Math.max(0, Math.min(1, ((x - r.x0) * vx + (z - r.z0) * vz) / lenSq));
    const d = Math.hypot(x - (r.x0 + vx * t), z - (r.z0 + vz * t));
    if (d < minD) minD = d;
  }
  return minD;
}

// BALANCED RUST LOOT TABLES:
// - 'road_food' : Roadside crates near rusty cars -> food, water, scrap, bandages, basic components (0% guns)
// - 'safe_rt'   : Bot-free Radtowns (Gas, Supermarket, Lighthouse) -> ZERO AK-47, ZERO military guns, tiny chance Revolver/Shotgun ONLY!
// - 'radtown'   : Scientist Radtowns (Dome, Satellite, Airfield, Power Plant) -> ZERO military guns; AK-47 is EXTREMELY RARE!
// - 'oilrig'    : Oil Rig deck crates & 5-min Locked Chinook Crate -> THE ONLY SOURCE OF MILITARY GUNS!
export function rollCrateLoot(isMilitary = false, isElite = false, zoneType = 'radtown') {
  const slots = new Array(12).fill(null);
  const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];
  const rInt = (a, b) => a + Math.floor(Math.random() * (b - a + 1));
  let idx = 0;
  const push = (id, qty = 1) => { if (idx < 12) slots[idx++] = { id, qty }; };

  if (zoneType === 'road_food') {
    // Roadside Rusty-Car Crate: Food, Water, Scrap, Car Engine Parts (Tier 1-2!) & components (NO guns!)
    push('scrap', rInt(6, 16));
    push('food_can', rInt(1, 3));
    push('water_bottle', rInt(1, 2));
    if (Math.random() < 0.65) push(pick(['bandage', 'cloth', 'lowgrade']), rInt(1, 3));
    if (Math.random() < 0.58) {
      const partBase = pick(['car_carb', 'car_crank', 'car_piston', 'car_spark', 'car_valve']);
      push(`${partBase}_${Math.random() < 0.72 ? 1 : 2}`, 1);
    }
    if (Math.random() < 0.35) push(Math.random() < 0.65 ? 'gears' : 'spring', 1);
    if (Math.random() < 0.25) push(Math.random() < 0.65 ? 'ammo_pistol' : 'ammo_buckshot', rInt(4, 10));
    return slots;
  }

  if (zoneType === 'safe_rt') {
    // Bot-free Radtowns (Gas Station, Supermarket, Lighthouse):
    // STRICTLY NO AK-47 AND NO MILITARY GUNS! At most a tiny chance for Revolver or Shotgun!
    push('scrap', isMilitary ? rInt(14, 28) : rInt(7, 16));
    if (Math.random() < 0.55) push(Math.random() < 0.65 ? 'gears' : 'spring', 1);
    if (Math.random() < 0.60) push(pick(['food_can', 'water_bottle', 'bandage', 'cloth']), rInt(1, 2));
    if (isMilitary) {
      if (Math.random() < 0.50) push(Math.random() < 0.60 ? 'ammo_pistol' : 'ammo_buckshot', rInt(6, 14));
      if (Math.random() < 0.22) push('tech_trash', 1);
      const r = Math.random();
      if (r < 0.035) push('revolver', 1);       // 3.5% minimal chance Revolver
      else if (r < 0.060) push('shotgun', 1);   // 2.5% minimal chance Shotgun (MAX gun on bot-free RT!)
      else if (r < 0.36) push(pick(['coffee_helmet', 'wood_helmet', 'wood_chest', 'boots', 'tact_gloves', 'codelock']), 1);
    } else {
      const r = Math.random();
      if (r < 0.025) push('revolver', 1);       // 2.5% minimal chance Revolver in wooden box
      else if (r < 0.24) push(pick(['hatchet', 'pickaxe', 'burlap_shirt', 'burlap_pants', 'wood_helmet', 'codelock']), 1);
      if (Math.random() < 0.38) push(`${pick(['car_carb', 'car_crank', 'car_piston', 'car_spark', 'car_valve'])}_${Math.random() < 0.65 ? 1 : 2}`, 1);
      if (Math.random() < 0.12) push('card_green', 1);
    }
    return slots;
  }

  if (isElite) {
    // Keycard Room Elite Crate (Dome / Airfield / Power Plant): NO Oil-Rig military guns! AK-47 is VERY RARE (~4.5%)!
    push('scrap', rInt(35, 65));
    push('hqm', rInt(10, 20));
    push(Math.random() < 0.5 ? 'gears' : 'spring', rInt(1, 3));
    if (Math.random() < 0.78) push('tech_trash', rInt(1, 3));
    if (Math.random() < 0.72) push(pick(['ammo_rifle', 'ammo_pistol', 'ammo_buckshot']), rInt(14, 28));
    const r = Math.random();
    if (r < 0.045) push('ak47', 1);             // 4.5% EXTREMELY RARE AK-47!
    else if (r < 0.105) push('bolt', 1);        // 6% Bolt
    else if (r < 0.175) push('c4raid', 1);      // 7% C4
    else if (r < 0.30) push(pick(['smg', 'shotgun', 'revolver']), 1);
    else if (r < 0.65) push(pick(['metal_facemask', 'metal_chest', 'hazmat', 'roadsign_jacket', 'door_hqm']), 1);
    else push('syringe', rInt(1, 2));
  } else if (isMilitary) {
    // Military Crate on Scientist Radtowns (or Oil Rig outer deck):
    push('scrap', rInt(18, 36));
    if (Math.random() < 0.65) push('hqm', rInt(3, 8));
    push(Math.random() < 0.55 ? 'gears' : 'spring', rInt(1, 2));
    if (Math.random() < 0.45) push('tech_trash', rInt(1, 2));
    if (Math.random() < 0.55) push(pick(['ammo_pistol', 'ammo_buckshot', 'ammo_rifle']), rInt(8, 18));
    const r = Math.random();
    if (zoneType === 'oilrig') {
      // Oil Rig deck military crates have a small chance to drop military weapons or Military Armor!
      if (r < 0.08) push(pick(['m4', 'mp5_mil']), 1);
      else if (r < 0.17) push(pick(['kevlar_helmet', 'kevlar_vest', 'mil_shirt', 'kevlar_pants', 'kevlar_boots', 'kevlar_gloves']), 1);
      else if (r < 0.21) push('ak47', 1);
      else if (r < 0.48) push(pick(['metal_facemask', 'roadsign_jacket', 'hazmat', 'syringe']), 1);
    } else {
      // Mainland Scientist Radtown: ZERO military guns, AK-47 is ultra-rare (1.5%)!
      if (r < 0.015) push('ak47', 1);
      else if (r < 0.13) push(pick(['revolver', 'shotgun', 'smg']), 1);
      else if (r < 0.45) push(pick(['coffee_helmet', 'roadsign_jacket', 'roadsign_kilt', 'tact_gloves', 'boots', 'hazmat']), 1);
      if (Math.random() < 0.35) push(`${pick(['car_carb', 'car_crank', 'car_piston', 'car_spark', 'car_valve'])}_${Math.random() < 0.55 ? 2 : 3}`, 1);
    }
  } else {
    // Regular Wooden Radtown Crate:
    push('scrap', rInt(8, 20));
    if (Math.random() < 0.50) push(Math.random() < 0.6 ? 'gears' : 'spring', 1);
    if (Math.random() < 0.65) push(pick(['food_can', 'water_bottle', 'bandage', 'cloth']), rInt(1, 2));
    if (Math.random() < 0.30) push(Math.random() < 0.6 ? 'ammo_pistol' : 'ammo_buckshot', rInt(6, 12));
    if (Math.random() < 0.22) push(pick(['hatchet', 'pickaxe', 'burlap_shirt', 'burlap_pants', 'wood_helmet', 'codelock']), 1);
    if (Math.random() < 0.10) push('card_green', 1);
  }
  return slots;
}

// OIL RIG 5-MINUTE LOCKED HACKABLE CRATE — EXCLUSIVE SOURCE OF MILITARY WEAPONS & MILITARY ARMOR SET!
export function rollOilRigCrateLoot() {
  const slots = new Array(12).fill(null);
  const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];
  const rInt = (a, b) => a + Math.floor(Math.random() * (b - a + 1));
  const milArmorPool = ['kevlar_helmet', 'kevlar_vest', 'mil_shirt', 'kevlar_pants', 'kevlar_boots', 'kevlar_gloves'];
  let idx = 0;
  const push = (id, qty = 1) => { if (idx < 12) slots[idx++] = { id, qty }; };

  // Guaranteed Oil Rig Military Weapon or Military Rifle Kit!
  if (Math.random() < 0.42) push('mil_rifle_kit', 1);
  else push(pick(['m4', 'mp5_mil', 'm249', 'l96']), 1);
  // Guaranteed Military Armor Set Piece (+ 50% chance for a second piece!)
  push(pick(milArmorPool), 1);
  if (Math.random() < 0.50) push(pick(milArmorPool), 1);
  // Bonus 30% chance for a second military weapon!
  if (Math.random() < 0.30) push(pick(['m4', 'mp5_mil', 'm249', 'l96']), 1);
  push(pick(['ammo_rifle', 'ammo_rifle_hv', 'ammo_rifle_inc', 'ammo_rifle_exp']), rInt(36, 72));
  push(pick(['ammo_pistol', 'ammo_pistol_hv', 'ammo_pistol_inc', 'ammo_pistol_exp']), rInt(20, 44));
  push('hqm', rInt(25, 50));
  push('scrap', rInt(90, 160));
  push('gears', rInt(3, 6));
  push('spring', rInt(3, 5));
  push('tech_trash', rInt(2, 4));
  if (Math.random() < 0.65) push('c4raid', rInt(1, 2));
  push('syringe', rInt(2, 4));
  return slots;
}

// AIRDROP SUPPLY CRATE (DROPPED BY CARGO PLANE!) — MILITARY ARMOR SET + MILITARY GUNS + HIGH-TIER LOOT!
export function rollAirdropLoot() {
  const slots = new Array(12).fill(null);
  const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];
  const rInt = (a, b) => a + Math.floor(Math.random() * (b - a + 1));
  const milArmorPool = ['kevlar_helmet', 'kevlar_vest', 'mil_shirt', 'kevlar_pants', 'kevlar_boots', 'kevlar_gloves'];
  let idx = 0;
  const push = (id, qty = 1) => { if (idx < 12) slots[idx++] = { id, qty }; };

  // Guaranteed 1-2 Military Armor Set pieces!
  push(pick(milArmorPool), 1);
  if (Math.random() < 0.55) push(pick(milArmorPool), 1);
  // High chance (75%) for an uncraftable Military Weapon or Military Kit!
  const wr = Math.random();
  if (wr < 0.32) push('mil_rifle_kit', 1);
  else if (wr < 0.78) push(pick(['m4', 'mp5_mil', 'm249', 'l96']), 1);
  else push(pick(['ak47', 'bolt', 'c4raid']), 1);
  push(pick(['ammo_rifle', 'ammo_rifle_hv', 'ammo_rifle_inc', 'ammo_rifle_exp']), rInt(28, 56));
  push(pick(['ammo_pistol_hv', 'ammo_buckshot_inc', 'ammo_buckshot_exp', 'ammo_pistol_exp']), rInt(16, 36));
  push('hqm', rInt(18, 38));
  push('scrap', rInt(70, 130));
  push(Math.random() < 0.5 ? 'gears' : 'spring', rInt(2, 4));
  push('tech_trash', rInt(2, 4));
  if (Math.random() < 0.55) push('c4raid', 1);
  push('syringe', rInt(2, 3));
  return slots;
}

// PATROL HELICOPTER CRASH CRATE — TOP-TIER RUST RAID & MILITARY LOOT (C4, ROCKETS, M249, MILITARY ARMOR!)
export function rollHeliCrateLoot() {
  const slots = new Array(10).fill(null);
  const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];
  const rInt = (a, b) => a + Math.floor(Math.random() * (b - a + 1));
  const milArmorPool = ['kevlar_helmet', 'kevlar_vest', 'mil_shirt', 'kevlar_pants', 'kevlar_boots', 'kevlar_gloves'];
  let idx = 0;
  const push = (id, qty = 1) => { if (idx < 10) slots[idx++] = { id, qty }; };

  const roll = Math.random();
  if (roll < 0.34) {
    // Explosives & Raid Crate!
    push('c4raid', rInt(1, 2));
    push(pick(['ammo_rocket', 'ammo_rocket_hv', 'ammo_rocket_inc']), rInt(2, 4));
    if (Math.random() < 0.45) push('rocket_launcher', 1);
  } else if (roll < 0.68) {
    // Heavy Military Weapons Crate (M249 / LR-300 / L96 / MP5)!
    push(pick(['m249', 'm4', 'l96', 'mp5_mil']), 1);
    push(pick(['ammo_rifle_exp', 'ammo_rifle_hv', 'ammo_rifle_inc']), rInt(24, 48));
    if (Math.random() < 0.45) push('c4raid', 1);
  } else {
    // Military Tactical Armor & Turret Crate!
    push(pick(milArmorPool), 1);
    if (Math.random() < 0.65) push(pick(milArmorPool), 1);
    if (Math.random() < 0.45) push(pick(['auto_turret', 'chainsaw', 'jackhammer']), 1);
  }
  push('hqm', rInt(18, 42));
  push('scrap', rInt(60, 120));
  push(Math.random() < 0.5 ? 'gears' : 'spring', rInt(2, 4));
  push('tech_trash', rInt(2, 5));
  push(pick(['ammo_rifle_exp', 'ammo_pistol_exp', 'ammo_buckshot_exp']), rInt(12, 26));
  push('syringe', rInt(2, 4));
  return slots;
}

export function rollScientistLoot() {
  const slots = new Array(8).fill(null);
  const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];
  const rInt = (a, b) => a + Math.floor(Math.random() * (b - a + 1));
  let idx = 0;
  const push = (id, qty = 1) => { if (idx < 8) slots[idx++] = { id, qty }; };
  push('scrap', rInt(15, 32));
  if (Math.random() < 0.65) push('hqm', rInt(2, 7));
  if (Math.random() < 0.60) push(Math.random() < 0.5 ? 'gears' : 'spring', 1);
  if (Math.random() < 0.48) push('tech_trash', rInt(1, 2));
  push(pick(['ammo_pistol', 'ammo_rifle', 'ammo_buckshot']), rInt(10, 22));
  if (Math.random() < 0.65) push('syringe', 1);
  if (Math.random() < 0.22) push(Math.random() < 0.6 ? 'card_blue' : 'card_green', 1);
  return slots;
}

export function rollHeavyScientistLoot() {
  const slots = new Array(8).fill(null);
  const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];
  const rInt = (a, b) => a + Math.floor(Math.random() * (b - a + 1));
  let idx = 0;
  const push = (id, qty = 1) => { if (idx < 8) slots[idx++] = { id, qty }; };
  push('scrap', rInt(35, 65));
  push('hqm', rInt(8, 18));
  push('tech_trash', rInt(2, 4));
  push(Math.random() < 0.5 ? 'gears' : 'spring', rInt(2, 3));
  push(pick(['ammo_rifle', 'ammo_rifle_inc', 'ammo_rifle_exp', 'ammo_rifle_hv']), rInt(18, 36));
  push('syringe', rInt(2, 3));
  if (Math.random() < 0.45) push(Math.random() < 0.45 ? 'card_red' : 'card_blue', 1);
  if (Math.random() < 0.22) push(pick(['mil_helm', 'mil_vest', 'mil_shirt', 'mil_pants', 'gun_mp5', 'gun_m4']), 1);
  return slots;
}

// ==================== CRISP ILLUSTRATED RUST-STYLE SVG ITEM ARTWORK ====================
const svgCache = {};

const ITEM_SHAPES = {
  wood: `
    <g transform="translate(4,6)">
      <ellipse cx="46" cy="18" rx="9" ry="7" fill="#d4a373" stroke="#4a2c12" stroke-width="2.2"/>
      <path d="M12 30 L42 12 L50 24 L20 42 Z" fill="#8b5a2b" stroke="#3e220d" stroke-width="2.2" stroke-linejoin="round"/>
      <ellipse cx="16" cy="36" rx="8" ry="6.5" fill="#e6be8a" stroke="#4a2c12" stroke-width="2.2"/>
      <circle cx="16" cy="36" r="2.8" fill="none" stroke="#9c6b3b" stroke-width="1.4"/>
      <path d="M18 44 L48 26 L54 36 L24 52 Z" fill="#6f4518" stroke="#3e220d" stroke-width="2.2" stroke-linejoin="round"/>
      <ellipse cx="21" cy="48" rx="7.5" ry="6" fill="#deb887" stroke="#4a2c12" stroke-width="2.2"/>
      <path d="M24 27 L36 20 M29 36 L44 28" stroke="#4a2c12" stroke-width="1.6" stroke-linecap="round"/>
    </g>`,
  stone: `
    <g>
      <polygon points="10,46 16,22 36,12 54,24 56,46 38,54 18,52" fill="#94a3b8" stroke="#1e293b" stroke-width="2.6" stroke-linejoin="round"/>
      <polygon points="16,22 36,12 40,30 22,34" fill="#cbd5e1"/>
      <polygon points="40,30 54,24 56,46 38,54" fill="#64748b"/>
      <path d="M22 34 L38 54 M36 12 L40 30" stroke="#334155" stroke-width="2"/>
    </g>`,
  metal: `
    <g>
      <polygon points="8,42 20,24 44,24 56,42 44,52 20,52" fill="#475569" stroke="#0f172a" stroke-width="2.4" stroke-linejoin="round"/>
      <polygon points="14,34 24,18 48,18 54,32 42,40 20,40" fill="#94a3b8" stroke="#0f172a" stroke-width="2.4" stroke-linejoin="round"/>
      <polygon points="24,18 48,18 42,28 20,28" fill="#e2e8f0"/>
      <path d="M22 44 L42 44" stroke="#cbd5e1" stroke-width="2" stroke-linecap="round"/>
    </g>`,
  sulfur: `
    <g>
      <polygon points="14,48 22,16 34,26 42,10 52,32 48,52 24,54" fill="#facc15" stroke="#713f12" stroke-width="2.5" stroke-linejoin="round"/>
      <polygon points="22,16 34,26 28,48 14,48" fill="#fef08a"/>
      <polygon points="42,10 52,32 48,52 36,44" fill="#ca8a04"/>
      <circle cx="28" cy="28" r="2.2" fill="#fff"/>
    </g>`,
  cloth: `
    <g>
      <rect x="12" y="16" width="34" height="34" rx="5" fill="#d6c5a3" stroke="#443828" stroke-width="2.4"/>
      <ellipse cx="46" cy="33" rx="7" ry="17" fill="#b8a178" stroke="#443828" stroke-width="2.4"/>
      <ellipse cx="46" cy="33" rx="3" ry="8" fill="#7c6848"/>
      <path d="M18 22 L38 22 M18 30 L38 30 M18 38 L38 38 M24 18 L24 48 M32 18 L32 48" stroke="#9e8963" stroke-width="1.3" opacity="0.7"/>
    </g>`,
  scrap: `
    <g>
      <circle cx="28" cy="34" r="14" fill="#78716c" stroke="#1c1917" stroke-width="2.6"/>
      <circle cx="28" cy="34" r="5" fill="#1c1917"/>
      <g stroke="#44403c" stroke-width="4.5" stroke-linecap="round">
        <line x1="28" y1="15" x2="28" y2="21"/><line x1="28" y1="47" x2="28" y2="53"/>
        <line x1="9" y1="34" x2="15" y2="34"/><line x1="41" y1="34" x2="47" y2="34"/>
      </g>
      <rect x="38" y="14" width="14" height="10" rx="2" transform="rotate(24 45 19)" fill="#b45309" stroke="#1c1917" stroke-width="2"/>
      <rect x="34" y="42" width="18" height="7" rx="2" transform="rotate(-18 43 45)" fill="#a8a29e" stroke="#1c1917" stroke-width="2"/>
    </g>`,
  metal_ore: `
    <g>
      <polygon points="10,47 16,22 36,13 54,25 56,47 38,54 16,52" fill="#57534e" stroke="#1c1917" stroke-width="2.5" stroke-linejoin="round"/>
      <polygon points="18,28 30,20 34,32 22,36" fill="#d97706"/>
      <polygon points="36,24 49,28 45,42 35,38" fill="#cbd5e1"/>
      <polygon points="22,42 34,38 38,49 20,49" fill="#b45309"/>
      <circle cx="42" cy="31" r="2.2" fill="#fff"/>
    </g>`,
  sulfur_ore: `
    <g>
      <polygon points="10,47 16,22 36,13 54,25 56,47 38,54 16,52" fill="#44403c" stroke="#1c1917" stroke-width="2.5" stroke-linejoin="round"/>
      <polygon points="17,28 31,17 36,30 22,36" fill="#facc15"/>
      <polygon points="37,25 50,31 46,45 34,40" fill="#eab308"/>
      <polygon points="20,41 32,37 35,49 18,48" fill="#fef08a"/>
    </g>`,
  hqm_ore: `
    <g>
      <polygon points="10,47 16,22 36,13 54,25 56,47 38,54 16,52" fill="#334155" stroke="#0f172a" stroke-width="2.5" stroke-linejoin="round"/>
      <polygon points="18,27 32,17 36,30 21,35" fill="#38bdf8"/>
      <polygon points="37,26 50,30 46,45 34,40" fill="#7dd3fc"/>
      <polygon points="21,40 34,38 37,49 20,48" fill="#0284c7"/>
      <circle cx="29" cy="24" r="2.3" fill="#fff"/>
    </g>`,
  charcoal: `
    <g>
      <polygon points="10,44 18,24 34,18 46,28 40,48 18,52" fill="#1e293b" stroke="#020617" stroke-width="2.6" stroke-linejoin="round"/>
      <polygon points="28,36 42,22 54,32 52,48 36,54" fill="#334155" stroke="#020617" stroke-width="2.4" stroke-linejoin="round"/>
      <path d="M18 32 L30 26 M38 34 L48 38" stroke="#64748b" stroke-width="2" stroke-linecap="round"/>
    </g>`,
  lowgrade: `
    <g>
      <rect x="16" y="18" width="32" height="36" rx="5" fill="#dc2626" stroke="#450a0a" stroke-width="2.6"/>
      <path d="M22 18 V12 H36 V18" fill="none" stroke="#991b1b" stroke-width="4" stroke-linejoin="round"/>
      <rect x="38" y="10" width="9" height="8" rx="1.5" fill="#facc15" stroke="#422006" stroke-width="2"/>
      <path d="M32 26 C37 32 39 39 32 45 C25 39 27 32 32 26 Z" fill="#fef08a" stroke="#9a3412" stroke-width="1.8"/>
    </g>`,
  gunpowder: `
    <g>
      <path d="M10 48 Q22 22 32 22 Q42 22 54 48 Q32 55 10 48 Z" fill="#475569" stroke="#0f172a" stroke-width="2.5"/>
      <path d="M18 44 Q28 27 34 28 Q42 30 46 44 Z" fill="#64748b"/>
      <circle cx="24" cy="40" r="2" fill="#cbd5e1"/><circle cx="34" cy="35" r="2.2" fill="#0f172a"/><circle cx="40" cy="42" r="2" fill="#facc15"/><circle cx="29" cy="45" r="1.8" fill="#0f172a"/>
      <path d="M44 20 L52 12 M47 12 L52 19" stroke="#f97316" stroke-width="2.4" stroke-linecap="round"/>
    </g>`,
  door_wood: `
    <g>
      <rect x="16" y="8" width="32" height="48" rx="2.5" fill="#8b5a2b" stroke="#3b210c" stroke-width="2.6"/>
      <path d="M26 8 V56 M38 8 V56 M16 20 H48 M16 44 H48" stroke="#4a2c12" stroke-width="2.2"/>
      <line x1="18" y1="22" x2="46" y2="42" stroke="#5c3614" stroke-width="3.2"/>
      <rect x="16" y="16" width="10" height="4" fill="#334155"/><rect x="16" y="42" width="10" height="4" fill="#334155"/>
      <circle cx="41" cy="32" r="3" fill="#cbd5e1" stroke="#0f172a" stroke-width="1.6"/>
    </g>`,
  door_metal: `
    <g>
      <rect x="16" y="8" width="32" height="48" rx="2.5" fill="#64748b" stroke="#0f172a" stroke-width="2.6"/>
      <rect x="20" y="13" width="24" height="16" rx="1.5" fill="#94a3b8" stroke="#334155" stroke-width="1.8"/>
      <rect x="20" y="34" width="24" height="17" rx="1.5" fill="#475569" stroke="#1e293b" stroke-width="1.8"/>
      <path d="M22 18 H42 M22 24 H42 M22 40 H42 M22 46 H42" stroke="#334155" stroke-width="1.6"/>
      <rect x="39" y="29" width="6" height="4" rx="1" fill="#e2e8f0" stroke="#0f172a" stroke-width="1.4"/>
    </g>`,
  win_wood: `
    <g>
      <rect x="10" y="14" width="44" height="36" rx="2.5" fill="none" stroke="#8b5a2b" stroke-width="5"/>
      <rect x="10" y="14" width="44" height="36" rx="2.5" fill="none" stroke="#3b210c" stroke-width="1.8"/>
      <line x1="21" y1="16" x2="21" y2="48" stroke="#a16207" stroke-width="4"/>
      <line x1="32" y1="16" x2="32" y2="48" stroke="#a16207" stroke-width="4"/>
      <line x1="43" y1="16" x2="43" y2="48" stroke="#a16207" stroke-width="4"/>
      <line x1="12" y1="32" x2="52" y2="32" stroke="#78350f" stroke-width="4"/>
    </g>`,
  win_metal: `
    <g>
      <rect x="10" y="14" width="44" height="36" rx="2" fill="none" stroke="#475569" stroke-width="5"/>
      <rect x="10" y="14" width="44" height="36" rx="2" fill="none" stroke="#0f172a" stroke-width="1.8"/>
      <line x1="20" y1="16" x2="20" y2="48" stroke="#94a3b8" stroke-width="3.6"/>
      <line x1="32" y1="16" x2="32" y2="48" stroke="#94a3b8" stroke-width="3.6"/>
      <line x1="44" y1="16" x2="44" y2="48" stroke="#94a3b8" stroke-width="3.6"/>
      <line x1="12" y1="26" x2="52" y2="26" stroke="#64748b" stroke-width="3"/>
      <line x1="12" y1="38" x2="52" y2="38" stroke="#64748b" stroke-width="3"/>
    </g>`,
  win_glass: `
    <g>
      <rect x="10" y="14" width="44" height="36" rx="2.5" fill="#0284c7" fill-opacity="0.45" stroke="#334155" stroke-width="5"/>
      <rect x="10" y="14" width="44" height="36" rx="2.5" fill="none" stroke="#0f172a" stroke-width="1.8"/>
      <path d="M16 42 L34 20 M26 44 L44 22" stroke="#bae6fd" stroke-width="3" stroke-linecap="round" opacity="0.85"/>
    </g>`,
  win_hqm: `
    <g>
      <rect x="8" y="12" width="48" height="40" rx="3" fill="#0ea5e9" fill-opacity="0.35" stroke="#334155" stroke-width="6"/>
      <rect x="8" y="12" width="48" height="40" rx="3" fill="none" stroke="#0f172a" stroke-width="2"/>
      <line x1="22" y1="15" x2="22" y2="49" stroke="#64748b" stroke-width="4.5"/>
      <line x1="42" y1="15" x2="42" y2="49" stroke="#64748b" stroke-width="4.5"/>
      <line x1="11" y1="32" x2="53" y2="32" stroke="#475569" stroke-width="4.5"/>
      <circle cx="13" cy="17" r="1.8" fill="#cbd5e1"/><circle cx="51" cy="17" r="1.8" fill="#cbd5e1"/>
      <circle cx="13" cy="47" r="1.8" fill="#cbd5e1"/><circle cx="51" cy="47" r="1.8" fill="#cbd5e1"/>
    </g>`,
  door_hqm: `
    <g>
      <rect x="14" y="7" width="36" height="50" rx="3" fill="#334155" stroke="#0f172a" stroke-width="2.8"/>
      <rect x="18" y="11" width="28" height="42" rx="2" fill="#475569" stroke="#1e293b" stroke-width="2"/>
      <rect x="22" y="18" width="20" height="8" rx="1.5" fill="#0f172a" stroke="#38bdf8" stroke-width="1.8"/>
      <line x1="25" y1="22" x2="39" y2="22" stroke="#7dd3fc" stroke-width="2"/>
      <circle cx="21" cy="14" r="1.5" fill="#cbd5e1"/><circle cx="43" cy="14" r="1.5" fill="#cbd5e1"/>
      <circle cx="21" cy="49" r="1.5" fill="#cbd5e1"/><circle cx="43" cy="49" r="1.5" fill="#cbd5e1"/>
      <rect x="37" y="32" width="7" height="8" rx="1.5" fill="#38bdf8" stroke="#0f172a" stroke-width="1.6"/>
    </g>`,
  card_green: `
    <g>
      <rect x="6" y="16" width="52" height="32" rx="4" fill="#16a34a" stroke="#052e16" stroke-width="2.6"/>
      <rect x="6" y="22" width="52" height="7" fill="#052e16"/>
      <rect x="12" y="34" width="11" height="8" rx="1.5" fill="#fde047" stroke="#713f12" stroke-width="1.4"/>
      <text x="41" y="41" text-anchor="middle" fill="#dcfce7" font-size="9" font-weight="900">LVL 1</text>
    </g>`,
  card_blue: `
    <g>
      <rect x="6" y="16" width="52" height="32" rx="4" fill="#0284c7" stroke="#082f49" stroke-width="2.6"/>
      <rect x="6" y="22" width="52" height="7" fill="#082f49"/>
      <rect x="12" y="34" width="11" height="8" rx="1.5" fill="#fde047" stroke="#713f12" stroke-width="1.4"/>
      <text x="41" y="41" text-anchor="middle" fill="#e0f2fe" font-size="9" font-weight="900">LVL 2</text>
    </g>`,
  card_red: `
    <g>
      <rect x="6" y="16" width="52" height="32" rx="4" fill="#dc2626" stroke="#450a0a" stroke-width="2.6"/>
      <rect x="6" y="22" width="52" height="7" fill="#450a0a"/>
      <rect x="12" y="34" width="11" height="8" rx="1.5" fill="#fde047" stroke="#713f12" stroke-width="1.4"/>
      <text x="41" y="41" text-anchor="middle" fill="#fee2e2" font-size="9" font-weight="900">LVL 3</text>
    </g>`,
  hqm: `
    <g>
      <polygon points="8,44 18,26 46,26 56,44 46,53 18,53" fill="#334155" stroke="#0f172a" stroke-width="2.4" stroke-linejoin="round"/>
      <polygon points="14,34 24,15 48,15 55,32 43,40 20,40" fill="#38bdf8" stroke="#0c4a6e" stroke-width="2.4" stroke-linejoin="round"/>
      <polygon points="24,15 48,15 43,26 20,26" fill="#bae6fd"/>
      <text x="32" y="36" text-anchor="middle" fill="#0f172a" font-size="9" font-weight="900">HQM</text>
    </g>`,
  gears: `
    <g>
      <circle cx="26" cy="36" r="13" fill="#ca8a04" stroke="#422006" stroke-width="2.4"/>
      <circle cx="26" cy="36" r="5" fill="#1e293b"/>
      <circle cx="44" cy="22" r="9.5" fill="#94a3b8" stroke="#0f172a" stroke-width="2.2"/>
      <circle cx="44" cy="22" r="3.5" fill="#0f172a"/>
      <g stroke="#713f12" stroke-width="4" stroke-linecap="round">
        <line x1="26" y1="19" x2="26" y2="23"/><line x1="26" y1="49" x2="26" y2="53"/>
        <line x1="9" y1="36" x2="13" y2="36"/><line x1="39" y1="36" x2="43" y2="36"/>
      </g>
    </g>`,
  spring: `
    <g fill="none" stroke-linecap="round">
      <path d="M18 12 C46 12 46 21 18 21 C46 21 46 30 18 30 C46 30 46 39 18 39 C46 39 46 48 18 48 C46 48 46 54 32 54" stroke="#0f172a" stroke-width="7"/>
      <path d="M18 12 C46 12 46 21 18 21 C46 21 46 30 18 30 C46 30 46 39 18 39 C46 39 46 48 18 48 C46 48 46 54 32 54" stroke="#cbd5e1" stroke-width="3.6"/>
    </g>`,
  tech_trash: `
    <g>
      <rect x="9" y="13" width="46" height="38" rx="4" fill="#15803d" stroke="#052e16" stroke-width="2.5"/>
      <path d="M15 21 H25 V29 M15 41 H23 V35 M49 23 H39 V29 M49 41 H40 V35" fill="none" stroke="#4ade80" stroke-width="2" stroke-linecap="round"/>
      <rect x="23" y="23" width="18" height="18" rx="2" fill="#0f172a" stroke="#64748b" stroke-width="1.8"/>
      <rect x="27" y="27" width="10" height="10" rx="1" fill="#1e293b"/>
      <g fill="#facc15">
        <rect x="14" y="48" width="4" height="5" rx="0.8"/><rect x="21" y="48" width="4" height="5" rx="0.8"/>
        <rect x="28" y="48" width="4" height="5" rx="0.8"/><rect x="35" y="48" width="4" height="5" rx="0.8"/>
        <rect x="42" y="48" width="4" height="5" rx="0.8"/>
        <circle cx="15" cy="21" r="2.2"/><circle cx="49" cy="23" r="2.2"/><circle cx="15" cy="41" r="2.2"/><circle cx="49" cy="41" r="2.2"/>
      </g>
      <circle cx="47" cy="18" r="3" fill="#ef4444" stroke="#450a0a" stroke-width="1.2"/>
    </g>`,
  codelock: `
    <g>
      <rect x="16" y="10" width="32" height="44" rx="5" fill="#334155" stroke="#0f172a" stroke-width="2.6"/>
      <rect x="21" y="15" width="22" height="7" rx="2" fill="#0f172a"/>
      <circle cx="27" cy="18.5" r="2.2" fill="#ef4444"/><circle cx="37" cy="18.5" r="2.2" fill="#22c55e"/>
      <g fill="#cbd5e1">
        <rect x="21" y="26" width="5" height="5" rx="1"/><rect x="29.5" y="26" width="5" height="5" rx="1"/><rect x="38" y="26" width="5" height="5" rx="1"/>
        <rect x="21" y="34" width="5" height="5" rx="1"/><rect x="29.5" y="34" width="5" height="5" rx="1"/><rect x="38" y="34" width="5" height="5" rx="1"/>
        <rect x="21" y="42" width="5" height="5" rx="1"/><rect x="29.5" y="42" width="5" height="5" rx="1"/><rect x="38" y="42" width="5" height="5" rx="1"/>
      </g>
    </g>`,
  mp5_mil: `
    <g>
      <rect x="8" y="23" width="12" height="9" rx="1.5" fill="#1e293b" stroke="#0f172a" stroke-width="2"/>
      <rect x="20" y="21" width="28" height="10" rx="2" fill="#334155" stroke="#0f172a" stroke-width="2.2"/>
      <rect x="48" y="24" width="11" height="4.5" fill="#64748b" stroke="#0f172a" stroke-width="1.8"/>
      <path d="M35 31 Q37 43 42 49 L36 50 Q31 43 30 31 Z" fill="#0f172a"/>
      <rect x="24" y="16" width="10" height="5" rx="1" fill="#0284c7"/>
    </g>`,
  m249: `
    <g>
      <rect x="5" y="23" width="13" height="11" rx="2" fill="#334155" stroke="#0f172a" stroke-width="2"/>
      <rect x="18" y="20" width="32" height="12" rx="2" fill="#475569" stroke="#0f172a" stroke-width="2.4"/>
      <rect x="50" y="23" width="11" height="5" fill="#94a3b8" stroke="#0f172a" stroke-width="2"/>
      <rect x="26" y="32" width="16" height="15" rx="2" fill="#3f6212" stroke="#1a2e05" stroke-width="2.2"/>
      <rect x="29" y="35" width="10" height="3" fill="#facc15"/>
      <line x1="46" y1="32" x2="53" y2="48" stroke="#1e293b" stroke-width="2.8"/>
    </g>`,
  l96: `
    <g>
      <path d="M4 35 L20 27 H44 V32 L8 42 Z" fill="#3f6212" stroke="#1a2e05" stroke-width="2.2"/>
      <rect x="20" y="23" width="40" height="5" fill="#1e293b" stroke="#0f172a" stroke-width="2"/>
      <rect x="22" y="13" width="24" height="6.5" rx="2" fill="#0f172a" stroke="#4ade80" stroke-width="1.8"/>
      <line x1="28" y1="19.5" x2="28" y2="23" stroke="#94a3b8" stroke-width="2.4"/>
      <line x1="40" y1="19.5" x2="40" y2="23" stroke="#94a3b8" stroke-width="2.4"/>
    </g>`,
  mil_rifle_kit: `
    <g>
      <rect x="8" y="16" width="48" height="34" rx="4" fill="#3f6212" stroke="#1a2e05" stroke-width="2.6"/>
      <rect x="8" y="16" width="48" height="9" fill="#365314" stroke="#1a2e05" stroke-width="2"/>
      <rect x="16" y="30" width="32" height="12" rx="2" fill="#facc15" stroke="#422006" stroke-width="2"/>
      <text x="32" y="39" text-anchor="middle" fill="#1a2e05" font-size="9" font-weight="900">MIL KIT</text>
      <rect x="26" y="11" width="12" height="6" rx="2" fill="#1e293b"/>
    </g>`,
  ammo_pistol: `
    <g>
      ${[13, 27, 41].map((x) => `
        <rect x="${x}" y="30" width="10" height="22" rx="1.5" fill="#eab308" stroke="#422006" stroke-width="2"/>
        <path d="M${x} 30 Q${x+5} 18 ${x+10} 30 Z" fill="#d97706" stroke="#422006" stroke-width="2"/>
        <rect x="${x-1}" y="49" width="12" height="4" rx="1" fill="#ca8a04" stroke="#422006" stroke-width="1.6"/>
      `).join('')}
      <rect x="10" y="54" width="44" height="8" rx="2" fill="#0f172a" opacity="0.82"/>
      <text x="32" y="60.5" text-anchor="middle" fill="#fde047" font-size="7.5" font-weight="900">9MM</text>
    </g>`,
  ammo_buckshot: `
    <g>
      ${[13, 27, 41].map((x) => `
        <rect x="${x}" y="14" width="11" height="26" rx="1.8" fill="#dc2626" stroke="#450a0a" stroke-width="2"/>
        <rect x="${x}" y="40" width="11" height="12" rx="1" fill="#eab308" stroke="#422006" stroke-width="2"/>
        <rect x="${x-1}" y="50" width="13" height="3.5" rx="1" fill="#ca8a04" stroke="#422006" stroke-width="1.5"/>
        <line x1="${x+3}" y1="18" x2="${x+3}" y2="36" stroke="#fca5a5" stroke-width="1.4" opacity="0.6"/>
      `).join('')}
      <rect x="10" y="54" width="44" height="8" rx="2" fill="#0f172a" opacity="0.82"/>
      <text x="32" y="60.5" text-anchor="middle" fill="#fca5a5" font-size="7.5" font-weight="900">12 GA</text>
    </g>`,
  ammo_rifle: `
    <g>
      ${[14, 27, 40].map((x) => `
        <polygon points="${x+1},25 ${x+9},25 ${x+10},32 ${x+10},51 ${x},51 ${x},32" fill="#d4a328" stroke="#422006" stroke-width="2" stroke-linejoin="round"/>
        <path d="M${x+1.5} 25 Q${x+5} 5 ${x+8.5} 25 Z" fill="#b45309" stroke="#422006" stroke-width="1.8"/>
        <rect x="${x-1}" y="49" width="12" height="3.8" rx="1" fill="#a16207" stroke="#422006" stroke-width="1.5"/>
      `).join('')}
      <rect x="10" y="54" width="44" height="8" rx="2" fill="#0f172a" opacity="0.82"/>
      <text x="32" y="60.5" text-anchor="middle" fill="#7dd3fc" font-size="7.5" font-weight="900">5.56</text>
    </g>`,
  rock: `
    <g>
      <path d="M14,44 C8,34 14,16 30,14 C46,12 56,24 52,40 C48,52 22,54 14,44 Z" fill="#8b949e" stroke="#1f2937" stroke-width="2.6"/>
      <path d="M18,28 C22,19 36,16 44,24 C36,28 24,32 18,28 Z" fill="#cbd5e1"/>
      <path d="M24,42 L38,34 L46,44" fill="none" stroke="#475569" stroke-width="2"/>
    </g>`,
  torch: `
    <g>
      <path d="M14,54 L36,28 L42,33 L20,58 Z" fill="#8b5a2b" stroke="#3b210c" stroke-width="2.2" stroke-linejoin="round"/>
      <rect x="33" y="23" width="12" height="10" rx="2" transform="rotate(40 39 28)" fill="#d6c5a3" stroke="#3b210c" stroke-width="2"/>
      <path d="M40,26 C36,14 45,6 50,8 C56,14 54,26 44,30 Z" fill="#f97316" stroke="#9a3412" stroke-width="2"/>
      <path d="M43,25 C42,18 46,13 49,14 C51,18 49,24 44,26 Z" fill="#fef08a"/>
    </g>`,
  hatchet: `
    <g>
      <path d="M12,52 L42,20 L47,25 L17,57 Z" fill="#9c6631" stroke="#3b210c" stroke-width="2.4" stroke-linejoin="round"/>
      <path d="M34,14 L52,18 C55,26 52,35 44,38 L32,26 Z" fill="#cbd5e1" stroke="#1e293b" stroke-width="2.4" stroke-linejoin="round"/>
      <path d="M48,20 C51,26 49,33 44,36" fill="none" stroke="#f8fafc" stroke-width="2.5"/>
    </g>`,
  pickaxe: `
    <g>
      <path d="M12,52 L42,20 L47,25 L17,57 Z" fill="#9c6631" stroke="#3b210c" stroke-width="2.4"/>
      <path d="M18,14 C32,8 48,16 54,34 L46,34 C41,22 31,17 20,20 Z" fill="#94a3b8" stroke="#0f172a" stroke-width="2.4" stroke-linejoin="round"/>
      <path d="M22,15 C32,12 42,17 48,27" fill="none" stroke="#e2e8f0" stroke-width="2"/>
    </g>`,
  plan: `
    <g>
      <rect x="10" y="14" width="44" height="36" rx="3" fill="#0284c7" stroke="#0c4a6e" stroke-width="2.5"/>
      <path d="M10 26 H54 M10 38 H54 M24 14 V50 M38 14 V50" stroke="#7dd3fc" stroke-width="1.2" opacity="0.65"/>
      <path d="M20 42 V28 L32 20 L44 28 V42 Z" fill="none" stroke="#ffffff" stroke-width="2.5" stroke-linejoin="round"/>
    </g>`,
  hammer: `
    <g>
      <path d="M12,52 L38,26 L43,31 L17,57 Z" fill="#a16207" stroke="#422006" stroke-width="2.4"/>
      <rect x="26" y="10" width="26" height="16" rx="4" transform="rotate(42 39 18)" fill="#92400e" stroke="#422006" stroke-width="2.5"/>
      <line x1="34" y1="14" x2="46" y2="25" stroke="#d97706" stroke-width="2.2"/>
    </g>`,
  tc: `
    <g>
      <rect x="16" y="10" width="32" height="46" rx="3" fill="#8b5a2b" stroke="#3b210c" stroke-width="2.5"/>
      <line x1="32" y1="10" x2="32" y2="56" stroke="#3b210c" stroke-width="2"/>
      <rect x="20" y="16" width="24" height="8" rx="1.5" fill="#0284c7" stroke="#0c4a6e" stroke-width="1.6"/>
      <circle cx="28" cy="34" r="2.2" fill="#e2e8f0"/><circle cx="36" cy="34" r="2.2" fill="#e2e8f0"/>
    </g>`,
  bag: `
    <g>
      <rect x="16" y="10" width="32" height="46" rx="9" fill="#2563eb" stroke="#1e3a8a" stroke-width="2.5"/>
      <rect x="21" y="14" width="22" height="11" rx="4" fill="#e2e8f0" stroke="#1e3a8a" stroke-width="2"/>
      <path d="M18 32 H46 M18 42 H46" stroke="#60a5fa" stroke-width="2"/>
    </g>`,
  campfire: `
    <g>
      <path d="M14 48 L50 38 M14 38 L50 48" stroke="#7c4a26" stroke-width="6" stroke-linecap="round"/>
      <circle cx="16" cy="48" r="5" fill="#94a3b8" stroke="#1e293b" stroke-width="2"/>
      <circle cx="32" cy="52" r="5.5" fill="#94a3b8" stroke="#1e293b" stroke-width="2"/>
      <circle cx="48" cy="48" r="5" fill="#94a3b8" stroke="#1e293b" stroke-width="2"/>
      <path d="M32 10 C42 20 44 36 32 42 C20 36 22 20 32 10 Z" fill="#f97316" stroke="#9a3412" stroke-width="2"/>
      <path d="M32 20 C37 26 37 35 32 39 C27 35 27 26 32 20 Z" fill="#fde047"/>
    </g>`,
  furnace: `
    <g>
      <path d="M22 10 H42 L50 54 H14 Z" fill="#78716c" stroke="#1c1917" stroke-width="2.5" stroke-linejoin="round"/>
      <rect x="20" y="8" width="24" height="6" rx="2" fill="#57534e" stroke="#1c1917" stroke-width="2"/>
      <path d="M24 54 V39 C24 34 40 34 40 39 V54 Z" fill="#1c1917"/>
      <path d="M27 53 C27 42 37 42 37 53 Z" fill="#f97316"/>
      <path d="M29 53 C29 46 35 46 35 53 Z" fill="#fef08a"/>
    </g>`,
  crate: `
    <g>
      <rect x="10" y="16" width="44" height="34" rx="3" fill="#a16207" stroke="#422006" stroke-width="2.5"/>
      <path d="M10 27 H54 M10 39 H54" stroke="#422006" stroke-width="2"/>
      <rect x="10" y="16" width="44" height="7" fill="#78350f" stroke="#422006" stroke-width="2"/>
      <rect x="27" y="21" width="10" height="7" rx="1.5" fill="#cbd5e1" stroke="#1e293b" stroke-width="1.8"/>
    </g>`,
  wb1: `
    <g>
      <rect x="8" y="24" width="48" height="8" rx="2" fill="#a16207" stroke="#422006" stroke-width="2.4"/>
      <rect x="12" y="32" width="7" height="22" fill="#78350f" stroke="#422006" stroke-width="2"/>
      <rect x="45" y="32" width="7" height="22" fill="#78350f" stroke="#422006" stroke-width="2"/>
      <rect x="19" y="42" width="26" height="5" fill="#92400e" stroke="#422006" stroke-width="1.8"/>
      <rect x="14" y="14" width="14" height="10" rx="2" fill="#64748b" stroke="#0f172a" stroke-width="2"/>
      <circle cx="48" cy="18" r="7" fill="#16a34a" stroke="#052e16" stroke-width="2"/>
      <text x="48" y="21.5" text-anchor="middle" fill="#fff" font-size="10" font-weight="900">1</text>
    </g>`,
  wb2: `
    <g>
      <rect x="8" y="24" width="48" height="8" rx="2" fill="#475569" stroke="#0f172a" stroke-width="2.4"/>
      <rect x="12" y="32" width="7" height="22" fill="#334155" stroke="#0f172a" stroke-width="2"/>
      <rect x="45" y="32" width="7" height="22" fill="#334155" stroke="#0f172a" stroke-width="2"/>
      <rect x="14" y="10" width="22" height="14" rx="2" fill="#64748b" stroke="#0f172a" stroke-width="2"/>
      <line x1="18" y1="15" x2="32" y2="15" stroke="#cbd5e1" stroke-width="2"/>
      <circle cx="48" cy="18" r="7" fill="#0284c7" stroke="#0c4a6e" stroke-width="2"/>
      <text x="48" y="21.5" text-anchor="middle" fill="#fff" font-size="10" font-weight="900">2</text>
    </g>`,
  wb3: `
    <g>
      <rect x="8" y="24" width="48" height="9" rx="2" fill="#b91c1c" stroke="#450a0a" stroke-width="2.4"/>
      <rect x="11" y="33" width="42" height="21" rx="2" fill="#991b1b" stroke="#450a0a" stroke-width="2.2"/>
      <line x1="11" y1="43" x2="53" y2="43" stroke="#450a0a" stroke-width="2"/>
      <rect x="14" y="10" width="22" height="14" rx="2" fill="#334155" stroke="#0f172a" stroke-width="2"/>
      <rect x="18" y="13" width="14" height="6" fill="#38bdf8"/>
      <circle cx="48" cy="18" r="7" fill="#f59e0b" stroke="#451a03" stroke-width="2"/>
      <text x="48" y="21.5" text-anchor="middle" fill="#1c1917" font-size="10" font-weight="900">3</text>
    </g>`,
  bow: `
    <g>
      <path d="M18 10 C48 16 48 48 18 54" fill="none" stroke="#92400e" stroke-width="5" stroke-linecap="round"/>
      <line x1="18" y1="11" x2="18" y2="53" stroke="#e2e8f0" stroke-width="1.8"/>
      <line x1="12" y1="32" x2="54" y2="32" stroke="#d97706" stroke-width="3"/>
      <polygon points="56,32 46,27 48,32 46,37" fill="#cbd5e1" stroke="#1e293b" stroke-width="1.5"/>
    </g>`,
  revolver: `
    <g>
      <path d="M12 24 H52 V32 H34 L28 48 H18 L22 33 H12 Z" fill="#475569" stroke="#0f172a" stroke-width="2.4" stroke-linejoin="round"/>
      <circle cx="30" cy="28" r="6" fill="#94a3b8" stroke="#0f172a" stroke-width="2"/>
      <path d="M18 48 L22 34 L27 36 L24 49 Z" fill="#92400e" stroke="#3b210c" stroke-width="1.8"/>
    </g>`,
  shotgun: `
    <g>
      <rect x="18" y="22" width="40" height="7" rx="1.5" fill="#475569" stroke="#0f172a" stroke-width="2.2"/>
      <rect x="30" y="29" width="18" height="6" rx="1.5" fill="#92400e" stroke="#3b210c" stroke-width="2"/>
      <path d="M6 34 L22 25 L26 33 L10 43 Z" fill="#78350f" stroke="#3b210c" stroke-width="2.2"/>
    </g>`,
  smg: `
    <g>
      <rect x="14" y="20" width="34" height="12" rx="2" fill="#334155" stroke="#0f172a" stroke-width="2.2"/>
      <rect x="48" y="23" width="10" height="5" fill="#64748b" stroke="#0f172a" stroke-width="2"/>
      <rect x="32" y="32" width="7" height="18" rx="1" transform="rotate(8 35 40)" fill="#1e293b" stroke="#0f172a" stroke-width="2"/>
      <path d="M18 32 L15 46 H22 L24 32 Z" fill="#475569" stroke="#0f172a" stroke-width="2"/>
    </g>`,
  ak47: `
    <g>
      <path d="M6 34 L18 26 V35 L8 42 Z" fill="#b45309" stroke="#3b210c" stroke-width="2"/>
      <rect x="18" y="23" width="24" height="10" rx="1.5" fill="#334155" stroke="#0f172a" stroke-width="2.2"/>
      <rect x="36" y="25" width="12" height="7" fill="#b45309" stroke="#3b210c" stroke-width="1.8"/>
      <rect x="42" y="24" width="18" height="4.5" fill="#475569" stroke="#0f172a" stroke-width="1.8"/>
      <path d="M31 33 Q35 44 41 49 L35 51 Q29 44 26 33 Z" fill="#78350f" stroke="#0f172a" stroke-width="2"/>
      <path d="M21 33 L18 44 H24 L26 33 Z" fill="#92400e" stroke="#0f172a" stroke-width="1.8"/>
    </g>`,
  m4: `
    <g>
      <rect x="7" y="24" width="12" height="11" rx="1.5" fill="#1e293b" stroke="#0f172a" stroke-width="2"/>
      <rect x="19" y="22" width="28" height="10" rx="1.5" fill="#475569" stroke="#0f172a" stroke-width="2.2"/>
      <rect x="24" y="17" width="14" height="5" rx="1" fill="#0f172a"/>
      <rect x="47" y="25" width="13" height="4.5" fill="#334155" stroke="#0f172a" stroke-width="1.8"/>
      <rect x="31" y="32" width="7" height="16" rx="1" transform="rotate(6 34 40)" fill="#334155" stroke="#0f172a" stroke-width="2"/>
      <path d="M22 32 L19 44 H25 L27 32 Z" fill="#1e293b" stroke="#0f172a" stroke-width="1.8"/>
    </g>`,
  bolt: `
    <g>
      <path d="M5 35 L22 27 H44 V32 L10 42 Z" fill="#8b5a2b" stroke="#3b210c" stroke-width="2.2"/>
      <rect x="22" y="24" width="37" height="5" fill="#475569" stroke="#0f172a" stroke-width="2"/>
      <rect x="24" y="15" width="20" height="6" rx="2" fill="#0f172a" stroke="#38bdf8" stroke-width="1.6"/>
      <line x1="29" y1="21" x2="29" y2="24" stroke="#94a3b8" stroke-width="2.4"/>
      <line x1="39" y1="21" x2="39" y2="24" stroke="#94a3b8" stroke-width="2.4"/>
    </g>`,
  c4raid: `
    <g>
      <rect x="12" y="18" width="40" height="30" rx="4" fill="#475569" stroke="#0f172a" stroke-width="2.4"/>
      <rect x="22" y="18" width="20" height="30" fill="#334155" stroke="#0f172a" stroke-width="2"/>
      <rect x="25" y="23" width="14" height="10" rx="1.5" fill="#020617" stroke="#64748b" stroke-width="1.4"/>
      <text x="32" y="31" text-anchor="middle" fill="#ef4444" font-size="8" font-family="monospace" font-weight="bold">0:05</text>
      <path d="M16 24 C12 12 28 10 30 18" fill="none" stroke="#ef4444" stroke-width="2.2"/>
      <path d="M48 24 C52 12 36 10 34 18" fill="none" stroke="#22c55e" stroke-width="2.2"/>
    </g>`,
  // ==================== ARMOR ARTWORK ====================
  burlap_headwrap: `
    <g>
      <path d="M16 44 C14 22 22 12 32 12 C42 12 50 22 48 44 L40 50 H24 Z" fill="#c9b38c" stroke="#4a3c28" stroke-width="2.5"/>
      <rect x="21" y="26" width="22" height="9" rx="4" fill="#1e293b"/>
      <path d="M17 20 H47 M18 39 H46" stroke="#8c7552" stroke-width="2"/>
    </g>`,
  wood_helmet: `
    <g>
      <path d="M14 44 C12 18 22 10 32 10 C42 10 52 18 50 44 L44 48 H20 Z" fill="#9c6631" stroke="#3b210c" stroke-width="2.5"/>
      <path d="M22 12 V46 M32 10 V46 M42 12 V46" stroke="#5c3614" stroke-width="2"/>
      <rect x="20" y="27" width="24" height="8" rx="3" fill="#1c1917"/>
    </g>`,
  coffee_helmet: `
    <g>
      <path d="M16 14 H48 V44 C48 50 40 53 32 53 C24 53 16 50 16 44 Z" fill="#64748b" stroke="#0f172a" stroke-width="2.6"/>
      <rect x="14" y="12" width="36" height="6" rx="2" fill="#94a3b8" stroke="#0f172a" stroke-width="2"/>
      <rect x="20" y="26" width="24" height="7" rx="2" fill="#0f172a"/>
      <rect x="16" y="39" width="32" height="4" fill="#b45309"/>
      <circle cx="21" cy="20" r="1.8" fill="#cbd5e1"/><circle cx="43" cy="20" r="1.8" fill="#cbd5e1"/>
    </g>`,
  metal_facemask: `
    <g>
      <path d="M15 14 L32 9 L49 14 L46 46 L32 54 L18 46 Z" fill="#475569" stroke="#0f172a" stroke-width="2.6" stroke-linejoin="round"/>
      <path d="M18 16 L32 12 L46 16 L44 26 L20 26 Z" fill="#94a3b8"/>
      <polygon points="21,28 29,30 28,34 21,33" fill="#0f172a"/>
      <polygon points="43,28 35,30 36,34 43,33" fill="#0f172a"/>
      <path d="M26 43 H38" stroke="#0f172a" stroke-width="3" stroke-linecap="round"/>
      <circle cx="20" cy="20" r="1.8" fill="#f97316"/><circle cx="44" cy="20" r="1.8" fill="#f97316"/>
    </g>`,
  burlap_shirt: `
    <g>
      <path d="M18 14 L26 12 Q32 18 38 12 L46 14 L56 26 L48 33 L44 28 V52 H20 V28 L16 33 L8 26 Z" fill="#c9b38c" stroke="#4a3c28" stroke-width="2.5" stroke-linejoin="round"/>
      <path d="M32 16 V32" stroke="#6b5638" stroke-width="2"/>
    </g>`,
  wood_chest: `
    <g>
      <path d="M16 14 H48 L52 28 L46 52 H18 L12 28 Z" fill="#9c6631" stroke="#3b210c" stroke-width="2.5" stroke-linejoin="round"/>
      <path d="M15 26 H49 M16 39 H48 M32 14 V52" stroke="#4a2c12" stroke-width="2.4"/>
      <path d="M20 12 L24 22 M44 12 L40 22" stroke="#d6c5a3" stroke-width="3"/>
    </g>`,
  roadsign_jacket: `
    <g>
      <path d="M16 14 H48 L52 28 L46 52 H18 L12 28 Z" fill="#475569" stroke="#0f172a" stroke-width="2.5" stroke-linejoin="round"/>
      <polygon points="32,18 45,32 32,46 19,32" fill="#facc15" stroke="#1e293b" stroke-width="2.2"/>
      <text x="32" y="36" text-anchor="middle" fill="#0f172a" font-size="14" font-weight="900">!</text>
      <path d="M20 12 V20 M44 12 V20" stroke="#92400e" stroke-width="4"/>
    </g>`,
  metal_chest: `
    <g>
      <path d="M13 15 L24 11 H40 L51 15 L54 27 L46 31 L45 53 H19 L18 31 L10 27 Z" fill="#64748b" stroke="#0f172a" stroke-width="2.6" stroke-linejoin="round"/>
      <polygon points="22,19 42,19 40,36 32,41 24,36" fill="#94a3b8" stroke="#1e293b" stroke-width="2"/>
      <rect x="22" y="42" width="20" height="7" rx="1.5" fill="#334155"/>
      <circle cx="17" cy="21" r="2" fill="#e2e8f0"/><circle cx="47" cy="21" r="2" fill="#e2e8f0"/>
    </g>`,
  burlap_pants: `
    <g>
      <path d="M18 12 H46 L48 54 H36 L32 30 L28 54 H16 Z" fill="#b8a178" stroke="#4a3c28" stroke-width="2.5" stroke-linejoin="round"/>
      <rect x="18" y="12" width="28" height="6" fill="#7c6848" stroke="#4a3c28" stroke-width="2"/>
    </g>`,
  roadsign_kilt: `
    <g>
      <rect x="14" y="12" width="36" height="8" rx="2" fill="#78350f" stroke="#1e293b" stroke-width="2.2"/>
      <rect x="14" y="20" width="11" height="28" rx="2" fill="#dc2626" stroke="#0f172a" stroke-width="2.2"/>
      <rect x="26.5" y="20" width="11" height="30" rx="2" fill="#facc15" stroke="#0f172a" stroke-width="2.2"/>
      <rect x="39" y="20" width="11" height="28" rx="2" fill="#64748b" stroke="#0f172a" stroke-width="2.2"/>
    </g>`,
  boots: `
    <g>
      <path d="M12 16 H26 V40 H36 V49 H12 Z" fill="#78350f" stroke="#291407" stroke-width="2.4" stroke-linejoin="round"/>
      <path d="M32 22 H46 V42 H54 V51 H32 Z" fill="#92400e" stroke="#291407" stroke-width="2.4" stroke-linejoin="round"/>
      <rect x="12" y="46" width="24" height="4" fill="#1c1917"/>
      <rect x="32" y="48" width="22" height="4" fill="#1c1917"/>
    </g>`,
  tact_gloves: `
    <g>
      <path d="M16 48 V24 C16 20 21 20 21 24 V30 V16 C21 12 27 12 27 16 V28 V14 C27 10 33 10 33 14 V28 V17 C33 13 39 13 39 17 V30 L44 26 C48 24 51 28 47 33 L40 48 Z" fill="#334155" stroke="#0f172a" stroke-width="2.4" stroke-linejoin="round"/>
      <rect x="18" y="34" width="21" height="6" rx="2" fill="#64748b"/>
    </g>`,
  hazmat: `
    <g>
      <circle cx="32" cy="18" r="10" fill="#eab308" stroke="#422006" stroke-width="2.4"/>
      <rect x="25" y="13" width="14" height="8" rx="3" fill="#0f172a" stroke="#38bdf8" stroke-width="1.5"/>
      <path d="M18 28 H46 L52 40 L45 43 L42 35 V55 H34 V43 H30 V55 H22 V35 L19 43 L12 40 Z" fill="#facc15" stroke="#422006" stroke-width="2.4" stroke-linejoin="round"/>
      <rect x="26" y="31" width="12" height="6" rx="1" fill="#0f172a"/>
    </g>`,
  // ==================== MEDS & FOOD ====================
  bandage: `
    <g>
      <rect x="12" y="20" width="40" height="24" rx="11" transform="rotate(-24 32 32)" fill="#f8fafc" stroke="#475569" stroke-width="2.4"/>
      <rect x="25" y="22" width="14" height="20" rx="2" transform="rotate(-24 32 32)" fill="#e2e8f0" stroke="#94a3b8" stroke-width="1.5"/>
      <path d="M32 26 V38 M26 32 H38" stroke="#ef4444" stroke-width="3.2" stroke-linecap="round"/>
    </g>`,
  syringe: `
    <g>
      <path d="M12 52 L24 40" stroke="#cbd5e1" stroke-width="3" stroke-linecap="round"/>
      <rect x="20" y="24" width="24" height="12" rx="2" transform="rotate(-45 32 30)" fill="#e2e8f0" stroke="#0f172a" stroke-width="2.2"/>
      <rect x="22" y="28" width="14" height="8" transform="rotate(-45 29 32)" fill="#ef4444"/>
      <line x1="40" y1="22" x2="50" y2="12" stroke="#64748b" stroke-width="4" stroke-linecap="round"/>
      <line x1="46" y1="8" x2="54" y2="16" stroke="#334155" stroke-width="3.5" stroke-linecap="round"/>
    </g>`,
  food_can: `
    <g>
      <rect x="16" y="16" width="32" height="36" rx="4" fill="#dc2626" stroke="#450a0a" stroke-width="2.4"/>
      <ellipse cx="32" cy="16" rx="16" ry="5" fill="#cbd5e1" stroke="#1e293b" stroke-width="2.2"/>
      <rect x="16" y="26" width="32" height="14" fill="#fef3c7"/>
      <text x="32" y="36" text-anchor="middle" fill="#991b1b" font-size="9" font-weight="900">MEAT</text>
    </g>`,
  water_bottle: `
    <g>
      <rect x="26" y="8" width="12" height="7" rx="2" fill="#0284c7" stroke="#0c4a6e" stroke-width="2"/>
      <path d="M24 15 H40 L45 25 V52 C45 55 42 56 32 56 C22 56 19 55 19 52 V25 Z" fill="#38bdf8" stroke="#0c4a6e" stroke-width="2.4" stroke-linejoin="round"/>
      <path d="M21 31 H43 V47 H21 Z" fill="#0ea5e9" opacity="0.65"/>
      <path d="M24 26 V48" stroke="#e0f2fe" stroke-width="2.5" stroke-linecap="round" opacity="0.7"/>
    </g>`,
  // ==================== MILITARY TACTICAL ARMOR & HUNTING ARTWORK ====================
  kevlar_helmet: `
    <g>
      <path d="M12 41 C11 17 20 10 32 10 C44 10 53 17 52 41 L46 47 H18 Z" fill="#9c8a62" stroke="#3b311e" stroke-width="2.6" stroke-linejoin="round"/>
      <path d="M18 19 Q25 14 31 21 Q23 26 16 24 Z" fill="#6b5d3f"/>
      <path d="M35 16 Q44 16 46 25 Q39 27 34 22 Z" fill="#c7b589"/>
      <rect x="16" y="25" width="32" height="12" rx="4" fill="#1e293b" stroke="#475569" stroke-width="2"/>
      <rect x="19" y="27.5" width="11" height="7" rx="2" fill="#334155"/>
      <rect x="34" y="27.5" width="11" height="7" rx="2" fill="#334155"/>
      <rect x="25" y="12" width="14" height="7" rx="1.5" fill="#4b5320" stroke="#1f240c" stroke-width="1.6"/>
      <circle cx="32" cy="15.5" r="2" fill="#d6c59a"/>
      <path d="M18 44 Q32 52 46 44" fill="none" stroke="#3b311e" stroke-width="2.4"/>
    </g>`,
  kevlar_vest: `
    <g>
      <path d="M15 13 L23 10 H41 L49 13 L51 25 L46 29 L45 54 H19 L18 29 L13 25 Z" fill="#8f7b52" stroke="#3a2f1a" stroke-width="2.6" stroke-linejoin="round"/>
      <rect x="22" y="18" width="20" height="15" rx="2" fill="#6f5e3d" stroke="#3a2f1a" stroke-width="1.8"/>
      <path d="M23 23 H41 M23 28 H41" stroke="#3a2f1a" stroke-width="2"/>
      <rect x="20" y="36" width="7" height="13" rx="1.5" fill="#7c6a46" stroke="#3a2f1a" stroke-width="1.6"/>
      <rect x="28.5" y="36" width="7" height="13" rx="1.5" fill="#7c6a46" stroke="#3a2f1a" stroke-width="1.6"/>
      <rect x="37" y="36" width="7" height="13" rx="1.5" fill="#7c6a46" stroke="#3a2f1a" stroke-width="1.6"/>
      <rect x="26" y="12" width="12" height="4" rx="1" fill="#4b5320"/>
    </g>`,
  mil_shirt: `
    <g>
      <path d="M17 12 L25 9 H39 L47 12 L58 28 L49 34 L44 26 V54 H20 V26 L15 34 L6 28 Z" fill="#cbb789" stroke="#4a3d24" stroke-width="2.4" stroke-linejoin="round"/>
      <path d="M20 20 Q28 16 32 25 Q24 29 20 27 Z" fill="#8b7349"/>
      <path d="M33 28 Q42 25 44 35 Q36 39 31 35 Z" fill="#705d38"/>
      <path d="M21 39 Q29 36 33 45 Q25 49 20 46 Z" fill="#5e6540"/>
      <path d="M10 25 L16 21 L19 26 L13 30 Z M48 21 L54 25 L51 30 L45 26 Z" fill="#8b7349"/>
      <path d="M26 11 L32 18 L38 11" fill="none" stroke="#4a3d24" stroke-width="2.2"/>
    </g>`,
  kevlar_pants: `
    <g>
      <path d="M17 11 H47 L49 54 H36 L32 30 L28 54 H15 Z" fill="#cbb789" stroke="#4a3d24" stroke-width="2.5" stroke-linejoin="round"/>
      <path d="M18 19 Q26 17 28 26 Q21 29 17 25 Z" fill="#8b7349"/>
      <path d="M35 20 Q45 19 46 28 Q38 30 34 25 Z" fill="#6d5a37"/>
      <path d="M17 42 Q24 40 27 48 Q20 51 16 48 Z" fill="#5e6540"/>
      <path d="M37 41 Q45 39 48 48 Q40 50 36 47 Z" fill="#8b7349"/>
      <rect x="17" y="11" width="30" height="6" fill="#4b5320"/>
      <rect x="28" y="11.5" width="8" height="5" rx="1" fill="#d4b46a"/>
      <rect x="17" y="32" width="11" height="9" rx="2" fill="#6b5b3e" stroke="#3a2f1a" stroke-width="1.8"/>
      <rect x="36" y="32" width="11" height="9" rx="2" fill="#6b5b3e" stroke="#3a2f1a" stroke-width="1.8"/>
    </g>`,
  kevlar_boots: `
    <g>
      <path d="M11 16 H26 V40 H36 V49 H11 Z" fill="#b59d70" stroke="#423520" stroke-width="2.5" stroke-linejoin="round"/>
      <path d="M32 21 H47 V42 H55 V51 H32 Z" fill="#9c855a" stroke="#423520" stroke-width="2.5" stroke-linejoin="round"/>
      <rect x="11" y="45" width="25" height="4.5" fill="#3a2f1a"/>
      <rect x="32" y="47" width="23" height="4.5" fill="#3a2f1a"/>
      <path d="M16 24 H23 M16 30 H23 M37 29 H44 M37 35 H44" stroke="#4b5320" stroke-width="2"/>
    </g>`,
  kevlar_gloves: `
    <g>
      <path d="M16 49 V24 C16 20 21 20 21 24 V30 V16 C21 12 27 12 27 16 V28 V14 C27 10 33 10 33 14 V28 V17 C33 13 39 13 39 17 V30 L44 26 C48 24 51 28 47 33 L40 49 Z" fill="#9b875d" stroke="#3a2f1a" stroke-width="2.4" stroke-linejoin="round"/>
      <rect x="18" y="31" width="21" height="6" rx="2" fill="#4b5320" stroke="#262b10" stroke-width="1.6"/>
    </g>`,
  leather: `
    <g>
      <path d="M14 14 C22 10 42 10 50 14 C46 24 46 38 52 50 C42 54 22 54 12 50 C18 38 18 24 14 14 Z" fill="#8b4d24" stroke="#3d1e0a" stroke-width="2.6" stroke-linejoin="round"/>
      <path d="M22 19 C28 24 36 24 42 19 M21 33 C28 38 36 38 43 33 M23 45 C29 48 35 48 41 45" fill="none" stroke="#b5713d" stroke-width="2" stroke-linecap="round" opacity="0.7"/>
    </g>`,
  leather_poncho: `
    <g>
      <path d="M32 10 L54 26 L46 53 L32 45 L18 53 L10 26 Z" fill="#7c421e" stroke="#3b1c0a" stroke-width="2.6" stroke-linejoin="round"/>
      <path d="M24 16 Q32 23 40 16" fill="none" stroke="#d4a373" stroke-width="2.6"/>
      <path d="M18 34 L32 42 L46 34" fill="none" stroke="#d4a373" stroke-width="2" stroke-dasharray="3 2"/>
    </g>`,
  raw_meat: `
    <g>
      <path d="M12 36 C10 22 22 12 38 14 C50 16 55 28 50 40 C45 52 24 54 15 46 C12 43 12 39 12 36 Z" fill="#dc2626" stroke="#7f1d1d" stroke-width="2.6"/>
      <path d="M18 34 C19 24 27 19 37 20 C45 21 48 28 45 36 C42 44 26 46 20 40 Z" fill="#ef4444"/>
      <path d="M22 28 Q30 24 38 30 M24 37 Q32 34 40 38" fill="none" stroke="#fecaca" stroke-width="2.4" stroke-linecap="round"/>
      <circle cx="38" cy="31" r="5" fill="#fef3c7" stroke="#b45309" stroke-width="2"/>
    </g>`,
  cooked_meat: `
    <g>
      <path d="M12 36 C10 22 22 12 38 14 C50 16 55 28 50 40 C45 52 24 54 15 46 C12 43 12 39 12 36 Z" fill="#7c2d12" stroke="#431407" stroke-width="2.6"/>
      <path d="M18 34 C19 24 27 19 37 20 C45 21 48 28 45 36 C42 44 26 46 20 40 Z" fill="#9a3412"/>
      <path d="M21 25 L35 42 M28 21 L42 38 M35 19 L46 32" stroke="#431407" stroke-width="2.6" stroke-linecap="round"/>
      <circle cx="38" cy="31" r="4.5" fill="#fde68a" stroke="#78350f" stroke-width="1.8"/>
    </g>`,
  chainsaw: `
    <g>
      <rect x="30" y="29" width="28" height="10" rx="5" fill="#94a3b8" stroke="#0f172a" stroke-width="2.4"/>
      <path d="M33 27 L36 29 M39 27 L42 29 M45 27 L48 29 M51 27 L54 29 M33 41 L36 39 M39 41 L42 39 M45 41 L48 39 M51 41 L54 39" stroke="#e2e8f0" stroke-width="2" stroke-linecap="round"/>
      <rect x="10" y="23" width="24" height="20" rx="4" fill="#ea580c" stroke="#431407" stroke-width="2.5"/>
      <rect x="14" y="28" width="12" height="8" rx="1.5" fill="#1e293b"/>
      <path d="M16 23 V15 H28 V23" fill="none" stroke="#1e293b" stroke-width="3.2" stroke-linejoin="round"/>
      <path d="M10 31 H5 V41 H12" fill="none" stroke="#1e293b" stroke-width="3" stroke-linejoin="round"/>
    </g>`,
  jackhammer: `
    <g>
      <rect x="14" y="10" width="36" height="6" rx="2.5" fill="#1e293b" stroke="#020617" stroke-width="2"/>
      <rect x="24" y="16" width="16" height="24" rx="3" fill="#eab308" stroke="#422006" stroke-width="2.5"/>
      <rect x="27" y="20" width="10" height="5" rx="1" fill="#334155"/>
      <rect x="27" y="29" width="10" height="5" rx="1" fill="#334155"/>
      <rect x="28" y="40" width="8" height="8" rx="1" fill="#64748b" stroke="#0f172a" stroke-width="2"/>
      <polygon points="29.5,48 34.5,48 32,60" fill="#cbd5e1" stroke="#0f172a" stroke-width="2" stroke-linejoin="round"/>
    </g>`,
  // ==================== ENGINEERING WORKBENCH & ELECTRICITY ARTWORK ====================
  eng_wb: `
    <g>
      <rect x="8" y="26" width="48" height="8" rx="2" fill="#0284c7" stroke="#082f49" stroke-width="2.4"/>
      <rect x="12" y="34" width="6" height="20" fill="#334155" stroke="#0f172a" stroke-width="2"/>
      <rect x="46" y="34" width="6" height="20" fill="#334155" stroke="#0f172a" stroke-width="2"/>
      <rect x="14" y="44" width="36" height="5" fill="#475569" stroke="#0f172a" stroke-width="1.8"/>
      <rect x="16" y="12" width="18" height="14" rx="2" fill="#1e293b" stroke="#0f172a" stroke-width="2"/>
      <path d="M19 20 L23 16 L26 22 L31 15" fill="none" stroke="#4ade80" stroke-width="2" stroke-linecap="round"/>
      <path d="M45 10 L40 19 H45 L42 26 L50 17 H45 Z" fill="#facc15" stroke="#713f12" stroke-width="1.4"/>
    </g>`,
  wire_tool: `
    <g>
      <path d="M10 48 C14 26 28 46 36 28 C41 16 50 16 54 22" fill="none" stroke="#facc15" stroke-width="4.5" stroke-linecap="round"/>
      <path d="M10 48 C14 26 28 46 36 28 C41 16 50 16 54 22" fill="none" stroke="#422006" stroke-width="1.5" stroke-dasharray="3 3"/>
      <rect x="18" y="38" width="16" height="12" rx="3" transform="rotate(-28 26 44)" fill="#dc2626" stroke="#450a0a" stroke-width="2.2"/>
      <circle cx="52" cy="20" r="5" fill="#38bdf8" stroke="#0f172a" stroke-width="2"/>
    </g>`,
  windmill: `
    <g>
      <polygon points="29,56 31,26 33,26 35,56" fill="#64748b" stroke="#0f172a" stroke-width="2"/>
      <line x1="22" y1="56" x2="42" y2="56" stroke="#0f172a" stroke-width="3.5" stroke-linecap="round"/>
      <path d="M32 24 L29 6 L35 6 Z" fill="#e2e8f0" stroke="#0f172a" stroke-width="1.8"/>
      <path d="M32 24 L49 34 L45 39 Z" fill="#e2e8f0" stroke="#0f172a" stroke-width="1.8"/>
      <path d="M32 24 L15 34 L19 39 Z" fill="#e2e8f0" stroke="#0f172a" stroke-width="1.8"/>
      <circle cx="32" cy="24" r="4.5" fill="#f59e0b" stroke="#0f172a" stroke-width="2"/>
    </g>`,
  solar_panel: `
    <g>
      <path d="M24 44 L19 56 M40 44 L45 56 M16 56 H48" stroke="#475569" stroke-width="3.2" stroke-linecap="round"/>
      <polygon points="10,42 18,16 54,16 46,42" fill="#1d4ed8" stroke="#cbd5e1" stroke-width="2.6" stroke-linejoin="round"/>
      <path d="M14 29 H50 M27 16 L21 42 M37 16 L31 42 M46 16 L40 42" stroke="#60a5fa" stroke-width="1.4"/>
      <circle cx="51" cy="12" r="5" fill="#facc15" stroke="#ca8a04" stroke-width="1.6"/>
    </g>`,
  battery: `
    <g>
      <rect x="12" y="18" width="40" height="36" rx="4" fill="#eab308" stroke="#422006" stroke-width="2.6"/>
      <rect x="12" y="18" width="40" height="10" rx="2" fill="#1e293b" stroke="#020617" stroke-width="2"/>
      <rect x="18" y="12" width="7" height="6" rx="1" fill="#dc2626" stroke="#020617" stroke-width="1.8"/>
      <rect x="39" y="12" width="7" height="6" rx="1" fill="#38bdf8" stroke="#020617" stroke-width="1.8"/>
      <path d="M35 30 L27 41 H33 L29 50 L39 38 H33 Z" fill="#1e293b" stroke="#fef08a" stroke-width="1.2"/>
    </g>`,
  splitter: `
    <g>
      <rect x="14" y="16" width="36" height="32" rx="4" fill="#475569" stroke="#0f172a" stroke-width="2.5"/>
      <circle cx="32" cy="14" r="4" fill="#38bdf8" stroke="#0f172a" stroke-width="2"/>
      <circle cx="20" cy="50" r="4" fill="#4ade80" stroke="#0f172a" stroke-width="2"/>
      <circle cx="32" cy="50" r="4" fill="#4ade80" stroke="#0f172a" stroke-width="2"/>
      <circle cx="44" cy="50" r="4" fill="#4ade80" stroke="#0f172a" stroke-width="2"/>
      <path d="M32 18 V30 M20 46 V32 H44 V46 M32 30 V46" fill="none" stroke="#facc15" stroke-width="2.6"/>
    </g>`,
  elec_switch: `
    <g>
      <rect x="16" y="12" width="32" height="40" rx="4" fill="#334155" stroke="#0f172a" stroke-width="2.5"/>
      <circle cx="32" cy="21" r="4" fill="#4ade80" stroke="#052e16" stroke-width="1.8"/>
      <rect x="26" y="29" width="12" height="17" rx="2" fill="#0f172a"/>
      <rect x="28" y="31" width="8" height="7" rx="1.5" fill="#dc2626"/>
    </g>`,
  hose_tool: `
    <g>
      <circle cx="30" cy="34" r="18" fill="none" stroke="#0369a1" stroke-width="8"/>
      <circle cx="30" cy="34" r="18" fill="none" stroke="#38bdf8" stroke-width="4.2"/>
      <circle cx="30" cy="34" r="11" fill="none" stroke="#0284c7" stroke-width="5"/>
      <path d="M44 22 L54 14" stroke="#ca8a04" stroke-width="6" stroke-linecap="round"/>
      <circle cx="56" cy="12" r="3" fill="#7dd3fc"/>
      <rect x="38" y="45" width="12" height="7" rx="2" fill="#eab308" stroke="#422006" stroke-width="1.8"/>
    </g>`,
  planter_tarp: `
    <g>
      <polygon points="8,30 32,18 56,30 32,42" fill="#451a03" stroke="#1e293b" stroke-width="2.2"/>
      <polygon points="8,30 32,42 32,54 8,42" fill="#1d4ed8" stroke="#0f172a" stroke-width="2.2"/>
      <polygon points="56,30 32,42 32,54 56,42" fill="#1e40af" stroke="#0f172a" stroke-width="2.2"/>
      <path d="M22 30 Q22 20 18 18 M22 30 Q25 22 28 20 M38 29 Q39 19 35 16 M38 29 Q42 21 46 20" fill="none" stroke="#4ade80" stroke-width="2.6" stroke-linecap="round"/>
    </g>`,
  water_pump: `
    <g>
      <rect x="14" y="24" width="36" height="24" rx="5" fill="#0284c7" stroke="#0f172a" stroke-width="2.5"/>
      <circle cx="28" cy="36" r="8" fill="#38bdf8" stroke="#082f49" stroke-width="2"/>
      <path d="M28 12 V24 M44 24 V16 H54" fill="none" stroke="#94a3b8" stroke-width="4.5" stroke-linecap="round"/>
      <path d="M52 24 Q55 30 52 33 Q49 30 52 24 Z" fill="#38bdf8"/>
      <rect x="12" y="48" width="40" height="6" rx="2" fill="#334155"/>
    </g>`,
  water_purifier: `
    <g>
      <rect x="13" y="22" width="18" height="28" rx="4" fill="#64748b" stroke="#0f172a" stroke-width="2.2"/>
      <rect x="35" y="24" width="16" height="26" rx="3" fill="#0ea5e9" stroke="#082f49" stroke-width="2.2"/>
      <path d="M22 22 V13 H43 V24" fill="none" stroke="#cbd5e1" stroke-width="3.5" stroke-linecap="round"/>
      <path d="M17 50 L22 44 L27 50 Z" fill="#f97316"/>
      <path d="M43 32 Q47 38 43 42 Q39 38 43 32 Z" fill="#e0f2fe"/>
    </g>`,
  sprinkler: `
    <g>
      <line x1="32" y1="54" x2="32" y2="24" stroke="#64748b" stroke-width="4.5" stroke-linecap="round"/>
      <line x1="20" y1="54" x2="44" y2="54" stroke="#334155" stroke-width="4" stroke-linecap="round"/>
      <rect x="20" y="20" width="24" height="7" rx="3" fill="#ca8a04" stroke="#422006" stroke-width="2"/>
      <g stroke="#38bdf8" stroke-width="2.4" stroke-linecap="round" stroke-dasharray="3 3">
        <path d="M20 20 Q12 14 8 24"/><path d="M44 20 Q52 14 56 24"/><path d="M32 18 V8"/>
      </g>
    </g>`,
  corn: `
    <g>
      <path d="M22 52 Q14 34 26 12 Q38 10 42 24 Q44 42 30 54 Z" fill="#facc15" stroke="#854d0e" stroke-width="2.4"/>
      <path d="M25 22 H39 M23 30 H40 M23 38 H38 M32 14 V48" stroke="#ca8a04" stroke-width="1.6"/>
      <path d="M14 48 Q22 36 28 54 Q20 56 14 48 Z" fill="#22c55e" stroke="#14532d" stroke-width="2"/>
      <path d="M50 44 Q40 34 32 54 Q42 56 50 44 Z" fill="#16a34a" stroke="#14532d" stroke-width="2"/>
    </g>`,
  millet: `
    <g>
      <path d="M24 56 Q26 36 20 14 M32 56 V12 M40 56 Q38 36 44 16" fill="none" stroke="#65a30d" stroke-width="2.8" stroke-linecap="round"/>
      <ellipse cx="20" cy="18" rx="4.5" ry="9" transform="rotate(-14 20 18)" fill="#eab308" stroke="#713f12" stroke-width="1.8"/>
      <ellipse cx="32" cy="15" rx="5" ry="10" fill="#facc15" stroke="#713f12" stroke-width="1.8"/>
      <ellipse cx="44" cy="20" rx="4.5" ry="9" transform="rotate(14 44 20)" fill="#eab308" stroke="#713f12" stroke-width="1.8"/>
    </g>`,
  pumpkin: `
    <g>
      <path d="M32 16 Q34 9 39 11" fill="none" stroke="#15803d" stroke-width="4" stroke-linecap="round"/>
      <ellipse cx="22" cy="36" rx="12" ry="16" fill="#ea580c" stroke="#7c2d12" stroke-width="2.2"/>
      <ellipse cx="42" cy="36" rx="12" ry="16" fill="#ea580c" stroke="#7c2d12" stroke-width="2.2"/>
      <ellipse cx="32" cy="36" rx="11" ry="17" fill="#f97316" stroke="#7c2d12" stroke-width="2.2"/>
    </g>`,
  seed_corn: `
    <g>
      <rect x="14" y="12" width="36" height="42" rx="5" fill="#fef3c7" stroke="#92400e" stroke-width="2.5"/>
      <ellipse cx="32" cy="31" rx="8" ry="12" fill="#facc15" stroke="#854d0e" stroke-width="2"/>
      <text x="32" y="51" text-anchor="middle" fill="#78350f" font-size="8" font-weight="900">CORN</text>
    </g>`,
  seed_millet: `
    <g>
      <rect x="14" y="12" width="36" height="42" rx="5" fill="#ecfccb" stroke="#3f6212" stroke-width="2.5"/>
      <ellipse cx="26" cy="30" rx="4" ry="9" fill="#eab308" stroke="#713f12" stroke-width="1.6"/>
      <ellipse cx="38" cy="30" rx="4" ry="9" fill="#facc15" stroke="#713f12" stroke-width="1.6"/>
      <text x="32" y="51" text-anchor="middle" fill="#365314" font-size="7.5" font-weight="900">MILLET</text>
    </g>`,
  seed_pumpkin: `
    <g>
      <rect x="14" y="12" width="36" height="42" rx="5" fill="#ffedd5" stroke="#9a3412" stroke-width="2.5"/>
      <circle cx="32" cy="31" r="10" fill="#f97316" stroke="#7c2d12" stroke-width="2"/>
      <text x="32" y="51" text-anchor="middle" fill="#7c2d12" font-size="7" font-weight="900">PUMP</text>
    </g>`,
  ammo_pistol_hv: `
    <g>
      ${[13, 27, 41].map((x) => `
        <rect x="${x}" y="30" width="10" height="22" rx="1.5" fill="#94a3b8" stroke="#0f172a" stroke-width="2"/>
        <path d="M${x} 30 Q${x+5} 14 ${x+10} 30 Z" fill="#38bdf8" stroke="#082f49" stroke-width="2"/>
      `).join('')}
      <rect x="8" y="53" width="48" height="9" rx="2" fill="#0c4a6e"/>
      <text x="32" y="60.5" text-anchor="middle" fill="#7dd3fc" font-size="7.5" font-weight="900">9MM HV</text>
    </g>`,
  ammo_pistol_inc: `
    <g>
      ${[13, 27, 41].map((x) => `
        <rect x="${x}" y="30" width="10" height="22" rx="1.5" fill="#eab308" stroke="#422006" stroke-width="2"/>
        <path d="M${x} 30 Q${x+5} 16 ${x+10} 30 Z" fill="#f97316" stroke="#7c2d12" stroke-width="2"/>
      `).join('')}
      <rect x="8" y="53" width="48" height="9" rx="2" fill="#7c2d12"/>
      <text x="32" y="60.5" text-anchor="middle" fill="#fed7aa" font-size="7.2" font-weight="900">9MM 🔥</text>
    </g>`,
  ammo_pistol_exp: `
    <g>
      ${[13, 27, 41].map((x) => `
        <rect x="${x}" y="30" width="10" height="22" rx="1.5" fill="#ca8a04" stroke="#422006" stroke-width="2"/>
        <path d="M${x} 30 Q${x+5} 16 ${x+10} 30 Z" fill="#ef4444" stroke="#450a0a" stroke-width="2"/>
      `).join('')}
      <rect x="8" y="53" width="48" height="9" rx="2" fill="#7f1d1d"/>
      <text x="32" y="60.5" text-anchor="middle" fill="#fef08a" font-size="7.2" font-weight="900">9MM 💥</text>
    </g>`,
  ammo_buckshot_hv: `
    <g>
      ${[13, 27, 41].map((x) => `
        <rect x="${x}" y="14" width="11" height="26" rx="1.8" fill="#0284c7" stroke="#082f49" stroke-width="2"/>
        <rect x="${x}" y="40" width="11" height="12" rx="1" fill="#cbd5e1" stroke="#0f172a" stroke-width="2"/>
      `).join('')}
      <rect x="8" y="53" width="48" height="9" rx="2" fill="#0c4a6e"/>
      <text x="32" y="60.5" text-anchor="middle" fill="#bae6fd" font-size="7.5" font-weight="900">12G HV</text>
    </g>`,
  ammo_buckshot_inc: `
    <g>
      ${[13, 27, 41].map((x) => `
        <rect x="${x}" y="14" width="11" height="26" rx="1.8" fill="#ea580c" stroke="#431407" stroke-width="2"/>
        <rect x="${x}" y="40" width="11" height="12" rx="1" fill="#facc15" stroke="#422006" stroke-width="2"/>
      `).join('')}
      <rect x="8" y="53" width="48" height="9" rx="2" fill="#7c2d12"/>
      <text x="32" y="60.5" text-anchor="middle" fill="#fed7aa" font-size="7.2" font-weight="900">12G 🔥</text>
    </g>`,
  ammo_buckshot_exp: `
    <g>
      ${[13, 27, 41].map((x) => `
        <rect x="${x}" y="14" width="11" height="26" rx="1.8" fill="#991b1b" stroke="#450a0a" stroke-width="2"/>
        <rect x="${x}" y="40" width="11" height="12" rx="1" fill="#eab308" stroke="#422006" stroke-width="2"/>
        <circle cx="${x+5.5}" cy="26" r="3" fill="#fef08a"/>
      `).join('')}
      <rect x="8" y="53" width="48" height="9" rx="2" fill="#7f1d1d"/>
      <text x="32" y="60.5" text-anchor="middle" fill="#fef08a" font-size="7.2" font-weight="900">12G 💥</text>
    </g>`,
  ammo_rifle_hv: `
    <g>
      ${[14, 27, 40].map((x) => `
        <polygon points="${x+1},25 ${x+9},25 ${x+10},32 ${x+10},51 ${x},51 ${x},32" fill="#94a3b8" stroke="#0f172a" stroke-width="2"/>
        <path d="M${x+1.5} 25 Q${x+5} 4 ${x+8.5} 25 Z" fill="#38bdf8" stroke="#082f49" stroke-width="1.8"/>
      `).join('')}
      <rect x="8" y="53" width="48" height="9" rx="2" fill="#0c4a6e"/>
      <text x="32" y="60.5" text-anchor="middle" fill="#7dd3fc" font-size="7.2" font-weight="900">5.56 HV</text>
    </g>`,
  ammo_rifle_inc: `
    <g>
      ${[14, 27, 40].map((x) => `
        <polygon points="${x+1},25 ${x+9},25 ${x+10},32 ${x+10},51 ${x},51 ${x},32" fill="#d4a328" stroke="#422006" stroke-width="2"/>
        <path d="M${x+1.5} 25 Q${x+5} 4 ${x+8.5} 25 Z" fill="#f97316" stroke="#7c2d12" stroke-width="1.8"/>
      `).join('')}
      <rect x="8" y="53" width="48" height="9" rx="2" fill="#7c2d12"/>
      <text x="32" y="60.5" text-anchor="middle" fill="#fed7aa" font-size="7.0" font-weight="900">5.56 🔥</text>
    </g>`,
  ammo_rifle_exp: `
    <g>
      ${[14, 27, 40].map((x) => `
        <polygon points="${x+1},25 ${x+9},25 ${x+10},32 ${x+10},51 ${x},51 ${x},32" fill="#b45309" stroke="#422006" stroke-width="2"/>
        <path d="M${x+1.5} 25 Q${x+5} 4 ${x+8.5} 25 Z" fill="#ef4444" stroke="#450a0a" stroke-width="1.8"/>
      `).join('')}
      <rect x="8" y="53" width="48" height="9" rx="2" fill="#7f1d1d"/>
      <text x="32" y="60.5" text-anchor="middle" fill="#fef08a" font-size="7.0" font-weight="900">5.56 💥</text>
    </g>`,
  door_garage: `
    <g>
      <rect x="11" y="9" width="42" height="46" rx="3" fill="#475569" stroke="#0f172a" stroke-width="2.6"/>
      <rect x="11" y="9" width="42" height="7" fill="#1e293b"/>
      <line x1="12" y1="22" x2="52" y2="22" stroke="#1e293b" stroke-width="2.4"/>
      <line x1="12" y1="31" x2="52" y2="31" stroke="#1e293b" stroke-width="2.4"/>
      <line x1="12" y1="40" x2="52" y2="40" stroke="#1e293b" stroke-width="2.4"/>
      <rect x="13" y="47" width="38" height="6" fill="#eab308"/>
      <path d="M16 47 L22 53 M26 47 L32 53 M36 47 L42 53" stroke="#0f172a" stroke-width="2.4"/>
      <rect x="27" y="42" width="10" height="3" rx="1" fill="#e2e8f0"/>
    </g>`,
  rocket_launcher: `
    <g>
      <rect x="6" y="22" width="42" height="12" rx="3" fill="#3f6212" stroke="#1a2e05" stroke-width="2.4"/>
      <polygon points="48,20 59,28 48,36" fill="#dc2626" stroke="#450a0a" stroke-width="2.2" stroke-linejoin="round"/>
      <rect x="3" y="20" width="6" height="16" rx="1.5" fill="#334155" stroke="#0f172a" stroke-width="2"/>
      <rect x="24" y="14" width="12" height="8" rx="1.5" fill="#1e293b" stroke="#0f172a" stroke-width="1.8"/>
      <path d="M22 34 L19 46 H26 L28 34 Z" fill="#1e293b" stroke="#0f172a" stroke-width="2"/>
      <path d="M36 34 L38 44 H44 L41 34 Z" fill="#334155" stroke="#0f172a" stroke-width="1.8"/>
    </g>`,
  dynamite: `
    <g>
      ${[18, 27, 36].map((x) => `<rect x="${x}" y="18" width="10" height="36" rx="2.5" fill="#dc2626" stroke="#450a0a" stroke-width="2.2"/>`).join('')}
      <rect x="16" y="26" width="32" height="6" rx="1" fill="#1e293b"/>
      <rect x="16" y="41" width="32" height="6" rx="1" fill="#1e293b"/>
      <path d="M32 18 C32 10 42 8 46 12" fill="none" stroke="#d6c5a3" stroke-width="2.8" stroke-linecap="round"/>
      <circle cx="47" cy="12" r="4.5" fill="#f97316"/>
      <circle cx="47" cy="12" r="2.2" fill="#fef08a"/>
    </g>`,
  ammo_rocket: `
    <g>
      <path d="M12 48 L42 18 L48 24 L18 54 Z" fill="#4d7c0f" stroke="#1a2e05" stroke-width="2.2"/>
      <path d="M40 16 L54 10 L48 24 Z" fill="#dc2626" stroke="#450a0a" stroke-width="2.2" stroke-linejoin="round"/>
      <path d="M10 42 L16 48 L8 56 Z" fill="#334155" stroke="#0f172a" stroke-width="2"/>
      <path d="M22 54 L16 48 L12 58 Z" fill="#334155" stroke="#0f172a" stroke-width="2"/>
    </g>`,
  ammo_rocket_hv: `
    <g>
      <path d="M12 48 L42 18 L48 24 L18 54 Z" fill="#475569" stroke="#0f172a" stroke-width="2.2"/>
      <path d="M40 16 L55 9 L48 24 Z" fill="#38bdf8" stroke="#082f49" stroke-width="2.2" stroke-linejoin="round"/>
      <path d="M10 42 L16 48 L8 56 Z" fill="#1e293b" stroke="#0f172a" stroke-width="2"/>
      <rect x="26" y="46" width="30" height="10" rx="2" fill="#0c4a6e"/>
      <text x="41" y="54" text-anchor="middle" fill="#7dd3fc" font-size="8" font-weight="900">HV</text>
    </g>`,
  ammo_rocket_inc: `
    <g>
      <path d="M12 48 L42 18 L48 24 L18 54 Z" fill="#7c2d12" stroke="#431407" stroke-width="2.2"/>
      <path d="M40 16 L54 10 L48 24 Z" fill="#f97316" stroke="#7c2d12" stroke-width="2.2" stroke-linejoin="round"/>
      <path d="M10 42 L16 48 L8 56 Z" fill="#431407" stroke="#1c1917" stroke-width="2"/>
      <circle cx="48" cy="48" r="7" fill="#f97316"/>
      <circle cx="48" cy="48" r="3.5" fill="#fef08a"/>
    </g>`,
  auto_turret: `
    <g>
      <path d="M32 34 L14 56 M32 34 L50 56 M32 34 V56" stroke="#475569" stroke-width="4.5" stroke-linecap="round"/>
      <rect x="24" y="26" width="16" height="12" rx="2" fill="#334155" stroke="#0f172a" stroke-width="2.2"/>
      <rect x="16" y="12" width="26" height="15" rx="3" fill="#64748b" stroke="#0f172a" stroke-width="2.4"/>
      <rect x="42" y="16" width="16" height="6" rx="1.5" fill="#1e293b" stroke="#0f172a" stroke-width="2"/>
      <circle cx="24" cy="19" r="3.2" fill="#ef4444" stroke="#450a0a" stroke-width="1.4"/>
      <line x1="42" y1="19" x2="60" y2="19" stroke="#ef4444" stroke-width="1.5" stroke-dasharray="2 2"/>
    </g>`,
  ceiling_light: `
    <g>
      <rect x="26" y="8" width="12" height="8" rx="2" fill="#475569" stroke="#0f172a" stroke-width="2"/>
      <path d="M14 28 Q32 14 50 28 Z" fill="#64748b" stroke="#0f172a" stroke-width="2.4" stroke-linejoin="round"/>
      <circle cx="32" cy="36" r="11" fill="#fef08a" stroke="#ca8a04" stroke-width="2.4"/>
      <path d="M12 40 L6 44 M52 40 L58 44 M32 51 V58 M19 48 L15 54 M45 48 L49 54" stroke="#facc15" stroke-width="2.6" stroke-linecap="round"/>
    </g>`,
  repair_bench: `
    <g>
      <rect x="8" y="26" width="48" height="10" rx="2" fill="#b91c1c" stroke="#0f172a" stroke-width="2.4"/>
      <rect x="12" y="36" width="6" height="20" fill="#334155" stroke="#0f172a" stroke-width="2"/>
      <rect x="46" y="36" width="6" height="20" fill="#334155" stroke="#0f172a" stroke-width="2"/>
      <rect x="14" y="44" width="36" height="5" fill="#475569" stroke="#0f172a" stroke-width="1.8"/>
      <path d="M22 26 L36 12 L42 18 L28 26 Z" fill="#cbd5e1" stroke="#0f172a" stroke-width="2.2" stroke-linejoin="round"/>
      <circle cx="44" cy="14" r="5" fill="#facc15" stroke="#713f12" stroke-width="2"/>
    </g>`,
  ext_wall_wood: `
    <g>
      <path d="M10 22 L14 10 L18 22 V54 H10 Z M20 22 L24 10 L28 22 V54 H20 Z M30 22 L34 10 L38 22 V54 H30 Z M40 22 L44 10 L48 22 V54 H40 Z M50 22 L54 12 L57 22 V54 H50 Z" fill="#9a6432" stroke="#3f230b" stroke-width="2" stroke-linejoin="round"/>
      <rect x="8" y="28" width="50" height="5" fill="#6b4220" stroke="#3f230b" stroke-width="1.8"/>
      <rect x="8" y="44" width="50" height="5" fill="#6b4220" stroke="#3f230b" stroke-width="1.8"/>
      <path d="M8 14 Q16 8 24 14 T40 14 T56 14" fill="none" stroke="#94a3b8" stroke-width="2.2"/>
    </g>`,
  ext_gate_wood: `
    <g>
      <rect x="8" y="14" width="8" height="42" fill="#6b4220" stroke="#3f230b" stroke-width="2.2"/>
      <rect x="48" y="14" width="8" height="42" fill="#6b4220" stroke="#3f230b" stroke-width="2.2"/>
      <rect x="6" y="10" width="52" height="7" rx="1.5" fill="#7c4a21" stroke="#3f230b" stroke-width="2.2"/>
      <rect x="17" y="20" width="14" height="34" fill="#a8703b" stroke="#3f230b" stroke-width="2"/>
      <rect x="33" y="20" width="14" height="34" fill="#a8703b" stroke="#3f230b" stroke-width="2"/>
      <line x1="17" y1="22" x2="31" y2="52" stroke="#5c3615" stroke-width="2.4"/>
      <line x1="47" y1="22" x2="33" y2="52" stroke="#5c3615" stroke-width="2.4"/>
    </g>`,
  ext_wall_stone: `
    <g>
      <rect x="8" y="18" width="48" height="38" rx="2" fill="#94a3b8" stroke="#1e293b" stroke-width="2.5"/>
      <line x1="8" y1="30" x2="56" y2="30" stroke="#475569" stroke-width="2"/>
      <line x1="8" y1="43" x2="56" y2="43" stroke="#475569" stroke-width="2"/>
      <line x1="24" y1="18" x2="24" y2="30" stroke="#475569" stroke-width="2"/>
      <line x1="42" y1="30" x2="42" y2="43" stroke="#475569" stroke-width="2"/>
      <path d="M10 18 L14 9 M32 18 L32 9 M54 18 L50 9" stroke="#334155" stroke-width="2.6"/>
      <path d="M10 11 Q21 6 32 11 T54 11" fill="none" stroke="#cbd5e1" stroke-width="2.2"/>
    </g>`,
  ext_gate_stone: `
    <g>
      <rect x="7" y="14" width="10" height="42" fill="#94a3b8" stroke="#1e293b" stroke-width="2.4"/>
      <rect x="47" y="14" width="10" height="42" fill="#94a3b8" stroke="#1e293b" stroke-width="2.4"/>
      <rect x="6" y="10" width="52" height="7" rx="1.5" fill="#64748b" stroke="#1e293b" stroke-width="2.4"/>
      <rect x="18" y="19" width="13" height="35" fill="#475569" stroke="#0f172a" stroke-width="2.2"/>
      <rect x="33" y="19" width="13" height="35" fill="#475569" stroke="#0f172a" stroke-width="2.2"/>
      <circle cx="28" cy="37" r="2.2" fill="#facc15"/>
      <circle cx="36" cy="37" r="2.2" fill="#facc15"/>
    </g>`
};

export function getItemSvg(id) {
  if (svgCache[id]) return svgCache[id];
  let body = ITEM_SHAPES[id];
  if (!body && id && id.startsWith('car_')) {
    const t = id.endsWith('_3') ? 3 : (id.endsWith('_2') ? 2 : 1);
    const fill = t === 3 ? '#facc15' : (t === 2 ? '#38bdf8' : '#94a3b8');
    const bg   = t === 3 ? '#713f12' : (t === 2 ? '#0c4a6e' : '#334155');
    const txt  = t === 3 ? '#fef08a' : (t === 2 ? '#bae6fd' : '#e2e8f0');
    let shape = '';
    if (id.startsWith('car_carb')) {
      shape = `<rect x="18" y="16" width="28" height="24" rx="4" fill="${fill}" stroke="#0f172a" stroke-width="2.4"/><circle cx="32" cy="28" r="7" fill="#1e293b" stroke="#0f172a" stroke-width="2"/><rect x="26" y="8" width="12" height="8" rx="2" fill="#64748b" stroke="#0f172a" stroke-width="2"/>`;
    } else if (id.startsWith('car_crank')) {
      shape = `<path d="M10 28 H22 V18 H34 V38 H46 V28 H54" fill="none" stroke="#0f172a" stroke-width="9" stroke-linecap="round" stroke-linejoin="round"/><path d="M10 28 H22 V18 H34 V38 H46 V28 H54" fill="none" stroke="${fill}" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/>`;
    } else if (id.startsWith('car_piston')) {
      shape = `<rect x="20" y="10" width="24" height="18" rx="3" fill="${fill}" stroke="#0f172a" stroke-width="2.4"/><line x1="21" y1="16" x2="43" y2="16" stroke="#0f172a" stroke-width="2"/><rect x="29" y="28" width="6" height="16" fill="#64748b" stroke="#0f172a" stroke-width="2"/><circle cx="32" cy="45" r="5" fill="${fill}" stroke="#0f172a" stroke-width="2"/>`;
    } else if (id.startsWith('car_spark')) {
      shape = `<rect x="27" y="8" width="10" height="8" rx="1.5" fill="#e2e8f0" stroke="#0f172a" stroke-width="2"/><rect x="25" y="16" width="14" height="18" rx="2" fill="${fill}" stroke="#0f172a" stroke-width="2.4"/><rect x="28" y="34" width="8" height="11" fill="#475569" stroke="#0f172a" stroke-width="2"/><path d="M32 45 V49 L36 47" fill="none" stroke="#fef08a" stroke-width="2.4" stroke-linecap="round"/>`;
    } else {
      shape = `<rect x="28" y="10" width="8" height="26" rx="2" fill="${fill}" stroke="#0f172a" stroke-width="2.2"/><path d="M16 36 H48 L42 46 H22 Z" fill="${fill}" stroke="#0f172a" stroke-width="2.4" stroke-linejoin="round"/>`;
    }
    body = `<g>${shape}<rect x="10" y="51" width="44" height="11" rx="3" fill="${bg}" stroke="#0f172a" stroke-width="1.6"/><text x="32" y="59.5" text-anchor="middle" fill="${txt}" font-size="8.5" font-weight="900">УР.${t}</text></g>`;
  }
  if (!body) body = `<rect x="14" y="14" width="36" height="36" rx="8" fill="#64748b" stroke="#0f172a" stroke-width="2.5"/>`;
  const svg = `<svg viewBox="0 0 64 64" xmlns="http://www.w3.org/2000/svg" class="item-svg">${body}</svg>`;
  svgCache[id] = svg;
  return svg;
}

export function getArmorSlotPlaceholderSvg(slotKey) {
  const shapes = {
    head:  `<path d="M18 46 C16 20 24 12 32 12 C40 12 48 20 46 46 Z" fill="none" stroke="currentColor" stroke-width="3" stroke-dasharray="4 3"/>`,
    shirt: `<path d="M18 14 H46 L56 28 L47 34 L43 26 V52 H21 V26 L17 34 L8 28 Z" fill="none" stroke="currentColor" stroke-width="3" stroke-dasharray="4 3"/>`,
    chest: `<path d="M18 14 H46 L52 28 L45 50 H19 L12 28 Z" fill="none" stroke="currentColor" stroke-width="3" stroke-dasharray="4 3"/>`,
    legs:  `<path d="M18 14 H46 L48 52 H36 L32 30 L28 52 H16 Z" fill="none" stroke="currentColor" stroke-width="3" stroke-dasharray="4 3"/>`,
    feet:  `<path d="M14 20 H28 V42 H44 V50 H14 Z" fill="none" stroke="currentColor" stroke-width="3" stroke-dasharray="4 3"/>`,
    hands: `<rect x="18" y="16" width="28" height="32" rx="7" fill="none" stroke="currentColor" stroke-width="3" stroke-dasharray="4 3"/>`,
    suit:  `<circle cx="32" cy="18" r="8" fill="none" stroke="currentColor" stroke-width="2.6"/><path d="M18 30 H46 L44 54 H20 Z" fill="none" stroke="currentColor" stroke-width="2.6" stroke-dasharray="4 3"/>`
  };
  return `<svg viewBox="0 0 64 64" class="slot-ph-svg">${shapes[slotKey] || shapes.chest}</svg>`;
}
