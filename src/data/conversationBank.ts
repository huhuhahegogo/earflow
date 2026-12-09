import type {
  BuilderExercise,
  ChoiceExercise,
  ConversationTopic,
  DictationExercise,
  Exercise,
  ExerciseType,
  ResponseExercise,
  StageId,
} from '../types/learning';

export type BankTopic = Exclude<ConversationTopic, 'all'>;

export interface TemplateBlock {
  id: string;
  stageId: StageId;
  topic: BankTopic;
  exerciseType: ExerciseType;
  titleZh: string;
  startIndex: number;
  count: number;
  build: (localIndex: number, globalIndex: number) => Exercise;
}

function decodeCoords(index: number, dims: readonly number[]): number[] {
  const result = new Array<number>(dims.length);
  let rem = index;
  for (let i = dims.length - 1; i >= 0; i--) {
    result[i] = rem % dims[i];
    rem = Math.floor(rem / dims[i]);
  }
  return result;
}

function pickDistinct<T>(
  list: readonly T[],
  excludeIndex: number,
  count: number,
  seed: number
): T[] {
  const out: T[] = [];
  const len = list.length;
  let step = 1 + (seed % Math.max(1, len - 1));
  if (step === len) step = 1;
  let cursor = (excludeIndex + step) % len;
  let guard = 0;
  while (out.length < count && guard < len * 2) {
    if (cursor !== excludeIndex && !out.includes(list[cursor])) {
      out.push(list[cursor]);
    }
    cursor = (cursor + 1) % len;
    guard++;
  }
  return out;
}

function scrambleTokensDeterministic(tokens: readonly string[], seed: number): string[] {
  const arr = [...tokens];
  if (arr.length <= 1) return arr;
  for (let i = arr.length - 1; i > 0; i--) {
    const j = (seed * 31 + i * 17) % (i + 1);
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  if (arr.join(' ') === tokens.join(' ')) {
    [arr[0], arr[arr.length - 1]] = [arr[arr.length - 1], arr[0]];
  }
  return arr;
}

function escapeRegExp(str: string): string {
  return str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

// ============================================================================
// Shared Rich Real-World Vocab & Scenario Tables
// ============================================================================

const COUNTRIES = [
  { en: 'Canada', zh: '加拿大' },
  { en: 'Japan', zh: '日本' },
  { en: 'Korea', zh: '韓國' },
  { en: 'Australia', zh: '澳洲' },
  { en: 'France', zh: '法國' },
  { en: 'Germany', zh: '德國' },
  { en: 'Singapore', zh: '新加坡' },
  { en: 'Thailand', zh: '泰國' },
  { en: 'Spain', zh: '西班牙' },
  { en: 'Italy', zh: '義大利' },
  { en: 'New Zealand', zh: '紐西蘭' },
  { en: 'Switzerland', zh: '瑞士' },
  { en: 'Sweden', zh: '瑞典' },
  { en: 'Mexico', zh: '墨西哥' },
  { en: 'the US', zh: '美國' },
  { en: 'Brazil', zh: '巴西' },
] as const;

const CITIES = [
  { en: 'Toronto', zh: '多倫多' },
  { en: 'Tokyo', zh: '東京' },
  { en: 'Seoul', zh: '首爾' },
  { en: 'Sydney', zh: '雪梨' },
  { en: 'Paris', zh: '巴黎' },
  { en: 'Berlin', zh: '柏林' },
  { en: 'Seattle', zh: '西雅圖' },
  { en: 'Boston', zh: '波士頓' },
  { en: 'Chicago', zh: '芝加哥' },
  { en: 'Singapore', zh: '新加坡' },
  { en: 'Bangkok', zh: '曼谷' },
  { en: 'Madrid', zh: '馬德里' },
] as const;

const NAMES = [
  'Emma',
  'Liam',
  'Noah',
  'Mia',
  'Lucas',
  'Chloe',
  'Ethan',
  'Maya',
  'Leo',
  'Grace',
  'Sam',
  'Hannah',
] as const;

const JOBS = [
  { en: 'a graphic designer', zh: '平面設計師' },
  { en: 'a software engineer', zh: '軟體工程師' },
  { en: 'a high school teacher', zh: '高中老師' },
  { en: 'a travel photographer', zh: '旅遊攝影師' },
  { en: 'a pastry chef', zh: '甜點師傅' },
  { en: 'a fitness coach', zh: '健身教練' },
  { en: 'a tour guide', zh: '導遊' },
  { en: 'a store owner', zh: '店鋪老闆' },
] as const;

const STAY_REASONS = [
  { en: 'for a week', zh: '待一個星期' },
  { en: 'for three days', zh: '待三天' },
  { en: 'on vacation', zh: '來度假' },
  { en: 'on a business trip', zh: '來出差' },
  { en: 'with my family', zh: '跟家人一起來' },
  { en: 'for the weekend', zh: '趁週末來玩' },
] as const;

const FOODS = [
  { en: 'beef noodle soup', zh: '牛肉麵', note: '熱騰騰的湯麵' },
  { en: 'bubble tea', zh: '珍珠奶茶', note: '人氣手搖飲' },
  { en: 'xiao long bao', zh: '小籠包', note: '皮薄多汁的湯包' },
  { en: 'fried chicken cutlet', zh: '炸雞排', note: '夜市經典小吃' },
  { en: 'mango shaved ice', zh: '芒果冰', note: '夏日招牌冰品' },
  { en: 'scallion pancakes', zh: '蔥油餅', note: '香酥鹹點' },
  { en: 'braised pork rice', zh: '滷肉飯', note: '國民美食' },
  { en: 'pineapple cake', zh: '鳳梨酥', note: '熱門伴手禮' },
  { en: 'steamed dumplings', zh: '蒸餃', note: '美味麵食' },
  { en: 'peanut ice cream roll', zh: '花生捲冰淇淋', note: '傳統甜點' },
  { en: 'hot pot', zh: '火鍋', note: '聚餐首選' },
  { en: 'oolong milk tea', zh: '烏龍鮮奶茶', note: '茶香濃郁的飲料' },
  { en: 'grilled corn', zh: '烤玉米', note: '現烤夜市小吃' },
  { en: 'pepper buns', zh: '胡椒餅', note: '現烤炭香餅點' },
] as const;

const NEIGHBORHOOD_PLACES = [
  { en: 'a convenience store', zh: '便利商店' },
  { en: 'a good coffee shop', zh: '不錯的咖啡店' },
  { en: 'a night market', zh: '夜市' },
  { en: 'a pharmacy', zh: '藥局' },
  { en: 'an ATM', zh: '提款機' },
  { en: 'an MRT station', zh: '捷運站' },
  { en: 'a bus stop', zh: '公車站' },
  { en: 'a public restroom', zh: '洗手間' },
  { en: 'a bakery', zh: '麵包店' },
  { en: 'a bookstore', zh: '書店' },
  { en: 'a post office', zh: '郵局' },
  { en: 'a currency exchange', zh: '換匯處' },
] as const;

const ACTIVITIES = [
  { en: 'going hiking in the mountains', zh: '去山上健行' },
  { en: 'visiting a night market', zh: '去逛夜市' },
  { en: 'drinking pour-over coffee', zh: '喝手沖咖啡' },
  { en: 'riding a bike by the river', zh: '在河邊騎單車' },
  { en: 'visiting an art museum', zh: '參觀美術館' },
  { en: 'watching an action movie', zh: '看動作電影' },
  { en: 'trying local street food', zh: '品嚐在地街頭美食' },
  { en: 'taking photos downtown', zh: '在市區拍照散步' },
  { en: 'walking along the beach', zh: '沿著海邊散步' },
  { en: 'soaking in a hot spring', zh: '去泡溫泉' },
  { en: 'exploring old streets', zh: '逛老街' },
  { en: 'listening to live music', zh: '聽現場音樂演出' },
] as const;

const PRODUCTS = [
  { singular: 'handmade mug', plural: 'handmade mugs', zh: '手工馬克杯' },
  { singular: 'canvas tote bag', plural: 'canvas tote bags', zh: '帆布托特包' },
  { singular: 'cotton T-shirt', plural: 'cotton T-shirts', zh: '純棉T恤' },
  { singular: 'scented candle', plural: 'scented candles', zh: '香氛蠟燭' },
  { singular: 'leather wallet', plural: 'leather wallets', zh: '皮革短夾' },
  { singular: 'ceramic bowl', plural: 'ceramic bowls', zh: '手工陶瓷碗' },
  { singular: 'linen scarf', plural: 'linen scarves', zh: '亞麻圍巾' },
  { singular: 'insulated tumbler', plural: 'insulated tumblers', zh: '不鏽鋼保溫杯' },
  { singular: 'wooden coaster', plural: 'wooden coasters', zh: '木質杯墊' },
  { singular: 'embroidered cap', plural: 'embroidered caps', zh: '刺繡棒球帽' },
  { singular: 'travel pouch', plural: 'travel pouches', zh: '旅行收納包' },
  { singular: 'linen apron', plural: 'linen aprons', zh: '亞麻圍裙' },
  { singular: 'enamel keychain', plural: 'enamel keychains', zh: '琺瑯鑰匙圈' },
  { singular: 'folding umbrella', plural: 'folding umbrellas', zh: '輕量摺疊傘' },
  { singular: 'silk scarf', plural: 'silk scarves', zh: '絲質方巾' },
  { singular: 'pocket notebook', plural: 'pocket notebooks', zh: '隨身筆記本' },
  { singular: 'woven phone strap', plural: 'woven phone straps', zh: '編織手機掛繩' },
  { singular: 'polarized sunglasses', plural: 'polarized sunglasses', zh: '偏光太陽眼鏡' },
  { singular: 'knit beanie', plural: 'knit beanies', zh: '針織毛帽' },
  { singular: 'oolong tea tin', plural: 'oolong tea tins', zh: '烏龍茶葉禮罐' },
] as const;

const COLORS = [
  { en: 'black', zh: '黑色' },
  { en: 'white', zh: '白色' },
  { en: 'navy blue', zh: '深藍色' },
  { en: 'olive green', zh: '橄欖綠' },
  { en: 'cream', zh: '米白色' },
  { en: 'warm brown', zh: '暖棕色' },
  { en: 'light gray', zh: '淺灰色' },
  { en: 'terracotta', zh: '磚紅色' },
] as const;

const WEARABLES = [
  { en: 'jacket', zh: '外套' },
  { en: 'hoodie', zh: '連帽上衣' },
  { en: 'linen shirt', zh: '亞麻襯衫' },
  { en: 'cotton T-shirt', zh: '純棉T恤' },
  { en: 'wool sweater', zh: '羊毛毛衣' },
  { en: 'denim overshirt', zh: '丹寧襯衫外套' },
  { en: 'raincoat', zh: '防風雨衣' },
  { en: 'cardigan', zh: '針織開襟衫' },
  { en: 'polo shirt', zh: 'Polo 衫' },
  { en: 'windbreaker', zh: '防風夾克' },
  { en: 'canvas vest', zh: '帆布背心' },
  { en: 'linen pants', zh: '亞麻長褲' },
] as const;

const SIZES = [
  { en: 'small', zh: 'S 號（小碼）', short: 'S' },
  { en: 'medium', zh: 'M 號（中碼）', short: 'M' },
  { en: 'large', zh: 'L 號（大碼）', short: 'L' },
  { en: 'extra large', zh: 'XL 號（加大）', short: 'XL' },
  { en: 'one size smaller', zh: '小一號的尺寸', short: 'smaller' },
  { en: 'one size bigger', zh: '大一號的尺寸', short: 'bigger' },
] as const;

// ============================================================================
// Block Definitions (31 Blocks = 16,636+ unique exercises)
// ============================================================================

const rawBlocks: Omit<TemplateBlock, 'startIndex'>[] = [
  // 1. A1 Chat: Greeting & Mood (7 x 10 x 6 = 420)
  (() => {
    const greetings = [
      { en: 'Hi!', zh: '嗨！' },
      { en: 'Hello!', zh: '哈囉！' },
      { en: 'Hey there!', zh: '嘿！' },
      { en: 'Hey man!', zh: '嘿老兄！' },
      { en: 'Yo!', zh: '喲！' },
      { en: 'Good morning!', zh: '早安！' },
      { en: 'Hey friend!', zh: '嘿，朋友！' },
    ];
    const questions = [
      { en: 'How are you today?', zh: '你今天好嗎？' },
      { en: "How's it going?", zh: '最近過得怎麼樣？' },
      { en: "What's up?", zh: '最近在忙什麼？' },
      { en: 'How are you doing?', zh: '你過得好嗎？' },
      { en: 'How has your day been?', zh: '你今天過得如何？' },
      { en: 'Everything good today?', zh: '今天一切都好嗎？' },
      { en: "How's your week going?", zh: '這週過得如何？' },
      { en: 'What have you been up to?', zh: '你最近都在做些什麼？' },
      { en: 'How are things with you?', zh: '你那邊近況都好嗎？' },
      { en: 'How are you holding up today?', zh: '你今天還撐得住嗎？' },
    ];
    const addOns = [
      { en: 'I just grabbed a coffee.', zh: '我剛買了杯咖啡。' },
      { en: 'The weather is super nice.', zh: '今天天氣超級好。' },
      { en: "I'm just hanging out downtown.", zh: '我正在市區隨意晃晃。' },
      { en: "I'm on my way to grab a bite.", zh: '我正要去吃點東西。' },
      { en: "It's awesome to catch up with you.", zh: '好久沒聊聊真棒。' },
      { en: 'I just got off the MRT.', zh: '我剛下捷運。' },
    ];
    return {
      id: 'chat-a1-greeting',
      stageId: 'A1',
      topic: 'chat',
      exerciseType: 'response',
      titleZh: '日常寒暄與問候回應',
      count: greetings.length * questions.length * addOns.length,
      build: (localIndex, globalIndex): ResponseExercise => {
        const [gIdx, qIdx, aIdx] = decodeCoords(localIndex, [greetings.length, questions.length, addOns.length]);
        const greeting = greetings[gIdx];
        const q = questions[qIdx];
        const addon = addOns[aIdx];
        return {
          id: `gen-${globalIndex}`,
          type: 'response',
          instructionZh: '聽外國朋友打招呼後，選出或填空寫出自然的英文回答',
          audioText: `${greeting.en} ${q.en} ${addon.en}`,
          translationZh: `${greeting.zh}${q.zh}${addon.zh}`,
          listeningTipZh: '美國人問 What’s up? 或 How’s it going? 時，回 Pretty good, thanks! 或 Not much, just chilling! 最自然。',
          promptZh: '聽到外國朋友親切問候你近況時，你會怎麼回答？',
          options: [
            { textEn: "Pretty good, thanks! Just chilling. How about you?", meaningZh: '還不錯，謝謝！就在放空休息。那你呢？' },
            { textEn: 'The coffee costs five bucks.', meaningZh: '這杯咖啡五美元。' },
            { textEn: 'Turn left at the second traffic light.', meaningZh: '在第二個紅綠燈左轉。' },
            { textEn: 'No, I prefer paying by credit card.', meaningZh: '不，我比較想用信用卡付款。' },
          ],
          correctIndex: 0,
          replyBlankTemplate: "Pretty ___, thanks! How about you?",
          expectedBlankAnswer: 'good',
          acceptedReplies: [
            'good',
            'great',
            'fine',
            'well',
            'not much',
            'chilling',
            'pretty good',
            "Pretty good, thanks! Just chilling. How about you?",
            "I'm doing great, thanks! How about you?",
            "I'm good, thanks",
            'Fine, thanks',
            "Fine thank's",
            'Doing well, thank you',
          ],
          highlightWords: ['How', 'doing', "What's up", 'chilling'],
        };
      },
    };
  })(),

  // 2. A1 Chat: Where are you from & trip reason (6 x 16 x 6 = 576)
  (() => {
    const openers = [
      { en: 'Hi!', zh: '嗨！' },
      { en: 'Excuse me,', zh: '不好意思，' },
      { en: 'Nice to meet you!', zh: '很高興認識你！' },
      { en: 'Hey!', zh: '嘿！' },
      { en: 'Hello there,', zh: '哈囉，' },
      { en: 'By the way,', zh: '對了，' },
    ];
    return {
      id: 'chat-a1-origin',
      stageId: 'A1',
      topic: 'chat',
      exerciseType: 'response',
      titleZh: '自我介紹與聊國籍來源',
      count: openers.length * COUNTRIES.length * STAY_REASONS.length,
      build: (localIndex, globalIndex): ResponseExercise => {
        const [oIdx, cIdx, rIdx] = decodeCoords(localIndex, [openers.length, COUNTRIES.length, STAY_REASONS.length]);
        const opener = openers[oIdx];
        const country = COUNTRIES[cIdx];
        const reason = STAY_REASONS[rIdx];
        return {
          id: `gen-${globalIndex}`,
          type: 'response',
          instructionZh: '聽對方介紹自己的國家與來訪目的，選出或填空寫出回應',
          audioText: `${opener.en} I'm from ${country.en}, and I'm here ${reason.en}. Where are you from?`,
          translationZh: `${opener.zh}我來自${country.zh}，這次是${reason.zh}。你從哪裡來呢？`,
          listeningTipZh: `注意聽「I'm from ${country.en}」以及句尾反問你的「Where are you from?」。`,
          promptZh: `對方說他來自${country.zh}並反問你來自哪裡，你會怎麼回答？`,
          options: [
            { textEn: "I'm from Taiwan! Welcome and enjoy your stay.", meaningZh: '我來自台灣！歡迎你，祝你玩得開心。' },
            { textEn: 'Yes, we have medium and large in stock.', meaningZh: '是的，我們有中碼和大碼現貨。' },
            { textEn: 'Please sign your name on the receipt.', meaningZh: '請在收據上簽名。' },
            { textEn: 'It opens at nine o’clock every morning.', meaningZh: '每天早上九點開門。' },
          ],
          correctIndex: 0,
          replyBlankTemplate: "I'm from ___! Welcome to Taiwan.",
          expectedBlankAnswer: 'Taiwan',
          acceptedReplies: [
            'Taiwan',
            'Taipei',
            'Taichung',
            'Tainan',
            'Kaohsiung',
            "I'm from Taiwan",
            "I'm from Taiwan! Welcome and enjoy your stay.",
            'I am from Taiwan',
          ],
          highlightWords: [country.en, 'Where', 'from'],
        };
      },
    };
  })(),

  // 3. A1 Chat: Self introduction comprehension (12 x 12 x 8 = 1,152)
  (() => {
    return {
      id: 'chat-a1-intro',
      stageId: 'A1',
      topic: 'chat',
      exerciseType: 'choice',
      titleZh: '認識新朋友：城市與職業',
      count: NAMES.length * CITIES.length * JOBS.length,
      build: (localIndex, globalIndex): ChoiceExercise => {
        const [nIdx, cIdx, jIdx] = decodeCoords(localIndex, [NAMES.length, CITIES.length, JOBS.length]);
        const name = NAMES[nIdx];
        const city = CITIES[cIdx];
        const job = JOBS[jIdx];
        const askCity = localIndex % 2 === 0;
        if (askCity) {
          const otherCities = pickDistinct(CITIES, cIdx, 3, globalIndex).map((c) => c.zh);
          return {
            id: `gen-${globalIndex}`,
            type: 'choice',
            instructionZh: '聆聽自我介紹，選出說話者居住的城市',
            audioText: `Hi, my name is ${name}. I live in ${city.en}, and I work as ${job.en}.`,
            translationZh: `嗨，我叫 ${name}。我住在${city.zh}，職業是${job.zh}。`,
            listeningTipZh: `先捕捉「I live in ...」後面的城市名稱 ${city.en}。`,
            questionZh: `${name} 目前住在哪個城市？`,
            options: [city.zh, ...otherCities],
            correctIndex: 0,
            highlightWords: [name, city.en, job.en],
          };
        }
        const otherJobs = pickDistinct(JOBS, jIdx, 3, globalIndex).map((j) => j.zh);
        return {
          id: `gen-${globalIndex}`,
          type: 'choice',
          instructionZh: '聆聽自我介紹，選出說話者的職業',
          audioText: `Hi, my name is ${name}. I live in ${city.en}, and I work as ${job.en}.`,
          translationZh: `嗨，我叫 ${name}。我住在${city.zh}，職業是${job.zh}。`,
          listeningTipZh: `注意句尾片語「work as ...」後接的職業名稱。`,
          questionZh: `${name} 的工作是什麼？`,
          options: [job.zh, ...otherJobs],
          correctIndex: 0,
          highlightWords: [name, city.en, job.en],
        };
      },
    };
  })(),

  // 4. A1 Chat: Asking directions / nearby places (5 x 12 x 6 = 360)
  (() => {
    const openers = [
      { en: 'Excuse me!', zh: '不好意思！' },
      { en: 'Hi, sorry to bother you.', zh: '嗨，抱歉打擾一下。' },
      { en: 'Hello!', zh: '哈囉！' },
      { en: 'Hey, quick question.', zh: '嘿，請問一下。' },
      { en: 'Excuse me, can you help me?', zh: '不好意思，可以請你幫個忙嗎？' },
    ];
    const locs = [
      { en: 'around here', zh: '這附近' },
      { en: 'near this street', zh: '這條街附近' },
      { en: 'within walking distance', zh: '走路可到的距離內' },
      { en: 'close by', zh: '就在附近' },
      { en: 'on this block', zh: '在這個街區' },
      { en: 'in this area', zh: '這一帶' },
    ];
    return {
      id: 'chat-a1-directions',
      stageId: 'A1',
      topic: 'chat',
      exerciseType: 'response',
      titleZh: '幫外國旅人指路與生活協助',
      count: openers.length * NEIGHBORHOOD_PLACES.length * locs.length,
      build: (localIndex, globalIndex): ResponseExercise => {
        const [oIdx, pIdx, lIdx] = decodeCoords(localIndex, [openers.length, NEIGHBORHOOD_PLACES.length, locs.length]);
        const opener = openers[oIdx];
        const place = NEIGHBORHOOD_PLACES[pIdx];
        const loc = locs[lIdx];
        return {
          id: `gen-${globalIndex}`,
          type: 'response',
          instructionZh: '聽外國旅人問路後，選出或填空回答指引方向',
          audioText: `${opener.en} Is there ${place.en} ${loc.en}?`,
          translationZh: `${opener.zh}請問${loc.zh}有${place.zh}嗎？`,
          listeningTipZh: `「Is there ... ${loc.en}?」是在詢問附近有沒有特定設施，關鍵字是 ${place.en}。`,
          promptZh: `外國人問${loc.zh}有沒有「${place.zh}」，你該怎麼回答最自然？`,
          options: [
            { textEn: 'Yes, just go straight for two blocks and turn right.', meaningZh: '有的，直走兩個街口後右轉就到了。' },
            { textEn: 'I usually drink black coffee without sugar.', meaningZh: '我平常都喝無糖黑咖啡。' },
            { textEn: 'That handmade mug is twenty-five dollars.', meaningZh: '那個手工馬克杯二十五美元。' },
            { textEn: "Nice to meet you, I'm a software engineer.", meaningZh: '很高興認識你，我是軟體工程師。' },
          ],
          correctIndex: 0,
          replyBlankTemplate: 'Yes, just go ___ and turn right.',
          expectedBlankAnswer: 'straight',
          acceptedReplies: [
            'straight',
            'straight ahead',
            'Yes, just go straight for two blocks and turn right.',
            'Go straight and turn right',
            'Yes, right over there',
          ],
          highlightWords: [place.en, loc.en],
        };
      },
    };
  })(),

  // 5. A2 Chat: Food & Night Market Chat (6 x 14 x 4 x 2 = 672)
  (() => {
    const openers = [
      { en: 'Hey!', zh: '嘿！' },
      { en: 'I love Taiwanese food.', zh: '我超愛台灣美食！' },
      { en: "I'm getting hungry.", zh: '我有點餓了。' },
      { en: 'Quick question for you:', zh: '想快速請教你一個問題：' },
      { en: 'This is my first trip here.', zh: '這是我第一次來這裡玩。' },
      { en: 'I heard great things about the food here.', zh: '我聽說這裡的食物非常棒。' },
    ];
    const contexts = [
      { en: 'around here', zh: '這附近' },
      { en: 'at the night market', zh: '在夜市裡' },
    ];
    const frames = [
      {
        makeEn: (f: string, c: string) => `Where is the best place to try ${f} ${c}?`,
        makeZh: (f: string, c: string) => `${c}哪裡可以吃到最好吃的${f}？`,
        replyEn: 'There is a famous stall right down this street. Let me show you!',
        replyZh: '這條街走下去就有一間很有名的攤位，我帶你去看！',
        blankTemplate: 'There is a ___ place right down this street.',
        blankWord: 'great',
        accepted: ['great', 'good', 'famous', 'popular', 'There is a famous stall right down this street.'],
      },
      {
        makeEn: (f: string, c: string) => `Should I try ${f} ${c} tonight?`,
        makeZh: (f: string, c: string) => `我今晚應該${c}試試${f}嗎？`,
        replyEn: 'Definitely! It is super popular and delicious.',
        replyZh: '一定要試！它超級受歡迎又很好吃。',
        blankTemplate: '___! It is really delicious.',
        blankWord: 'Definitely',
        accepted: ['definitely', 'yes', 'sure', 'of course', 'Definitely! It is super popular and delicious.'],
      },
      {
        makeEn: (f: string, c: string) => `Do you recommend ${f} ${c}?`,
        makeZh: (f: string, c: string) => `你推薦${c}的${f}嗎？`,
        replyEn: 'Yes, I totally recommend it! You will love the flavor.',
        replyZh: '超推薦！你一定會喜歡那個味道。',
        blankTemplate: 'Yes, I totally ___ it!',
        blankWord: 'recommend',
        accepted: ['recommend', 'yes', 'Yes, I totally recommend it!'],
      },
      {
        makeEn: (f: string, _c: string) => `Have you ever tried ${f} before?`,
        makeZh: (f: string, _c: string) => `你以前吃過或喝過${f}嗎？`,
        replyEn: 'Yes, I have! It is one of my local favorites.',
        replyZh: '吃過喔！這是我最喜歡的在地美食之一。',
        blankTemplate: 'Yes, I ___! It is one of my favorites.',
        blankWord: 'have',
        accepted: ['have', 'yes', 'yes i have', 'Yes, I have! It is one of my local favorites.'],
      },
    ];
    return {
      id: 'chat-a2-food-rec',
      stageId: 'A2',
      topic: 'chat',
      exerciseType: 'response',
      titleZh: '聊台灣美食與在地推薦',
      count: openers.length * FOODS.length * frames.length * contexts.length,
      build: (localIndex, globalIndex): ResponseExercise => {
        const [oIdx, fIdx, frIdx, cIdx] = decodeCoords(localIndex, [
          openers.length,
          FOODS.length,
          frames.length,
          contexts.length,
        ]);
        const opener = openers[oIdx];
        const food = FOODS[fIdx];
        const frame = frames[frIdx];
        const ctx = contexts[cIdx];
        return {
          id: `gen-${globalIndex}`,
          type: 'response',
          instructionZh: '聽外國朋友聊美食與詢問推薦，選出或填空回應',
          audioText: `${opener.en} ${frame.makeEn(food.en, ctx.en)}`,
          translationZh: `${opener.zh}${frame.makeZh(food.zh, ctx.zh)}`,
          listeningTipZh: `關鍵字是食物名稱 ${food.en}（${food.zh}），留意對方的疑問句結構。`,
          promptZh: `外國朋友跟你聊到「${food.zh}」，怎麼回覆最自然？`,
          options: [
            { textEn: frame.replyEn, meaningZh: frame.replyZh },
            { textEn: 'We accept both cash and Visa cards.', meaningZh: '我們現金跟 Visa 卡都可以刷。' },
            { textEn: 'My flight arrives at ten thirty tomorrow.', meaningZh: '我的班機明天十點半抵達。' },
            { textEn: 'Could you wrap this in a gift box?', meaningZh: '可以幫我裝進禮盒包裝嗎？' },
          ],
          correctIndex: 0,
          replyBlankTemplate: frame.blankTemplate,
          expectedBlankAnswer: frame.blankWord,
          acceptedReplies: frame.accepted,
          highlightWords: [food.en],
        };
      },
    };
  })(),

  // 6. A2 Chat: Weekend Plans comprehension (12 x 8 x 6 = 576)
  (() => {
    const times = [
      { en: 'this Saturday', zh: '這週六' },
      { en: 'this Sunday', zh: '這週日' },
      { en: 'tomorrow morning', zh: '明天早上' },
      { en: 'tomorrow afternoon', zh: '明天下午' },
      { en: 'on Friday night', zh: '星期五晚上' },
      { en: 'this weekend', zh: '這個週末' },
      { en: 'next Monday', zh: '下週一' },
      { en: 'on my day off', zh: '休假那天' },
    ];
    const companions = [
      { en: 'with some friends', zh: '跟幾個朋友' },
      { en: 'with my cousin', zh: '跟我的表親' },
      { en: 'with a coworker', zh: '跟一位同事' },
      { en: 'by myself', zh: '自己一個人' },
      { en: 'with my sister', zh: '跟我的姊妹' },
      { en: 'with my travel buddy', zh: '跟我的旅伴' },
    ];
    return {
      id: 'chat-a2-weekend',
      stageId: 'A2',
      topic: 'chat',
      exerciseType: 'choice',
      titleZh: '聽懂對方的週末與休閒計畫',
      count: ACTIVITIES.length * times.length * companions.length,
      build: (localIndex, globalIndex): ChoiceExercise => {
        const [aIdx, tIdx, cIdx] = decodeCoords(localIndex, [ACTIVITIES.length, times.length, companions.length]);
        const act = ACTIVITIES[aIdx];
        const time = times[tIdx];
        const comp = companions[cIdx];
        const otherActs = pickDistinct(ACTIVITIES, aIdx, 3, globalIndex).map((a) => a.zh);
        return {
          id: `gen-${globalIndex}`,
          type: 'choice',
          instructionZh: '聽對方分享計畫，選出他打算做的活動',
          audioText: `I'm planning on ${act.en} ${time.en} ${comp.en}.`,
          translationZh: `我打算${time.zh}${comp.zh}${act.zh}。`,
          listeningTipZh: `「planning on + V-ing」代表打算做某事，先抓住動詞片語 ${act.en}。`,
          questionZh: `說話者${time.zh}打算做什麼？`,
          options: [act.zh, ...otherActs],
          correctIndex: 0,
          highlightWords: [act.en, time.en],
        };
      },
    };
  })(),

  // 7. A2 Chat: Talking about hobbies & asking back (6 x 12 x 6 = 432)
  (() => {
    const openers = [
      { en: 'So,', zh: '對了，' },
      { en: 'By the way,', zh: '順帶一提，' },
      { en: 'Guess what?', zh: '你猜怎麼著？' },
      { en: 'Usually,', zh: '平常的時候，' },
      { en: 'Whenever I have free time,', zh: '只要我有空的時間，' },
      { en: 'Actually,', zh: '其實，' },
    ];
    const freq = [
      { en: 'every weekend', zh: '每個週末' },
      { en: 'after work', zh: '下班後' },
      { en: 'on sunny days', zh: '好天氣的時候' },
      { en: 'at least once a week', zh: '至少每週一次' },
      { en: 'with my friends', zh: '跟朋友一起' },
      { en: 'when I travel', zh: '去旅行的時候' },
    ];
    return {
      id: 'chat-a2-hobby-reply',
      stageId: 'A2',
      topic: 'chat',
      exerciseType: 'response',
      titleZh: '聊興趣嗜好與生活話題',
      count: openers.length * ACTIVITIES.length * freq.length,
      build: (localIndex, globalIndex): ResponseExercise => {
        const [oIdx, aIdx, fIdx] = decodeCoords(localIndex, [openers.length, ACTIVITIES.length, freq.length]);
        const opener = openers[oIdx];
        const act = ACTIVITIES[aIdx];
        const fq = freq[fIdx];
        return {
          id: `gen-${globalIndex}`,
          type: 'response',
          instructionZh: '聽外國朋友聊自己的興趣後，接續話題自然回答',
          audioText: `${opener.en} I really enjoy ${act.en} ${fq.en}. What do you like to do for fun?`,
          translationZh: `${opener.zh}我${fq.zh}很喜歡${act.zh}。你平常喜歡做什麼消遣呢？`,
          listeningTipZh: '對方先分享自己的興趣，接著用「What do you like to do for fun?」問你的休閒活動。',
          promptZh: `對方分享他喜歡「${act.zh}」並問你的興趣，你會怎麼接話？`,
          options: [
            { textEn: 'That sounds fun! I love drinking coffee and watching movies.', meaningZh: '聽起來很好玩！我喜歡喝咖啡跟看電影。' },
            { textEn: 'If you buy three, I can offer a 10% discount.', meaningZh: '如果您買三個，我可以給您九折優惠。' },
            { textEn: 'The fitting room is right behind the counter.', meaningZh: '試衣間就在櫃台正後方。' },
            { textEn: 'No problem, here is your tax-free receipt.', meaningZh: '沒問題，這是您的退稅收據。' },
          ],
          correctIndex: 0,
          replyBlankTemplate: 'That sounds ___! I love watching movies and hiking.',
          expectedBlankAnswer: 'fun',
          acceptedReplies: [
            'fun',
            'cool',
            'great',
            'awesome',
            'nice',
            'That sounds fun! I love drinking coffee and watching movies.',
            'I like watching movies',
          ],
          highlightWords: [act.en, 'for fun'],
        };
      },
    };
  })(),

  // 8. A2 Chat: Weather & small talk dictation (8 x 8 x 6 = 384)
  (() => {
    const keywords = [
      { word: 'weather', zh: '天氣', distractors: ['feather', 'whether', 'water', 'winter', 'season'] },
      { word: 'umbrella', zh: '雨傘', distractors: ['camera', 'sweater', 'jacket', 'bottle', 'ticket'] },
      { word: 'sunny', zh: '晴朗的', distractors: ['cloudy', 'windy', 'rainy', 'humid', 'snowy'] },
      { word: 'humid', zh: '潮濕的', distractors: ['chilly', 'dry', 'freezing', 'breezy', 'warm'] },
      { word: 'breeze', zh: '微風', distractors: ['storm', 'cloud', 'bridge', 'freeze', 'street'] },
      { word: 'forecast', zh: '氣象預報', distractors: ['morning', 'holiday', 'report', 'schedule', 'traffic'] },
      { word: 'chilly', zh: '微涼', distractors: ['spicy', 'sunny', 'heavy', 'crowded', 'noisy'] },
      { word: 'sunset', zh: '日落', distractors: ['sunrise', 'weekend', 'summer', 'market', 'dinner'] },
    ];
    const openers = [
      { en: 'Oh,', zh: '喔，' },
      { en: 'Look,', zh: '你看，' },
      { en: 'Actually,', zh: '其實，' },
      { en: 'By the way,', zh: '對了，' },
      { en: 'Honestly,', zh: '老實說，' },
      { en: 'Hey,', zh: '嘿，' },
    ];
    const times = [
      { en: 'today', zh: '今天' },
      { en: 'this morning', zh: '今天早上' },
      { en: 'this afternoon', zh: '今天下午' },
      { en: 'this evening', zh: '今天傍晚' },
      { en: 'tomorrow', zh: '明天' },
      { en: 'this weekend', zh: '這個週末' },
      { en: 'in Taipei', zh: '在台北' },
      { en: 'by the river', zh: '在河邊' },
    ];
    const sentenceMakers = [
      (w: string, t: string) => `The ${w} looks really nice ${t}.`,
      (w: string, t: string) => `Did you check the ${w} ${t}?`,
    ];
    return {
      id: 'chat-a2-weather-dict',
      stageId: 'A2',
      topic: 'chat',
      exerciseType: 'dictation',
      titleZh: '日常寒暄關鍵字聽寫',
      count: keywords.length * openers.length * times.length,
      build: (localIndex, globalIndex): DictationExercise => {
        const [kIdx, oIdx, tIdx] = decodeCoords(localIndex, [keywords.length, openers.length, times.length]);
        const kw = keywords[kIdx];
        const opener = openers[oIdx];
        const time = times[tIdx];
        const makeBody =
          kIdx === 0 || kIdx === 5
            ? sentenceMakers[1]
            : (w: string, t: string) =>
                kIdx === 1
                  ? `Don't forget to bring your ${w} ${t}.`
                  : kIdx === 2 || kIdx === 3 || kIdx === 6
                  ? `It feels quite ${w} outside ${t}.`
                  : `We can enjoy the ${w} ${t}.`;
        const fullBody = makeBody(kw.word, time.en);
        const bodyZh =
          kIdx === 0 || kIdx === 5
            ? `你有看${time.zh}的${kw.zh}嗎？`
            : kIdx === 1
            ? `${time.zh}別忘了帶你的${kw.zh}。`
            : kIdx === 2 || kIdx === 3 || kIdx === 6
            ? `${time.zh}外面感覺相當${kw.zh}。`
            : `我們${time.zh}可以好好欣賞${kw.zh}。`;
        const audioText = `${opener.en} ${fullBody}`;
        const promptSentence = audioText.replace(new RegExp(`\\b${escapeRegExp(kw.word)}\\b`, 'i'), '___');
        return {
          id: `gen-${globalIndex}`,
          type: 'dictation',
          instructionZh: '仔細聽日常對話，選出或拼出漏掉的關鍵字',
          audioText,
          translationZh: `${opener.zh}${bodyZh}`,
          listeningTipZh: `留意語句中描述生活情況的核心單字「${kw.word}」（${kw.zh}）。`,
          promptSentence,
          expectedAnswer: kw.word,
          wordBank: [kw.word, ...kw.distractors],
          highlightWords: [kw.word],
        };
      },
    };
  })(),

  // 9. B1 Chat: Language exchange & learning (6 x 8 x 8 = 384)
  (() => {
    const openers = [
      { en: 'To be honest,', zh: '老實說，' },
      { en: 'Actually,', zh: '其實，' },
      { en: 'You know what,', zh: '你知道嗎，' },
      { en: 'By the way,', zh: '對了，' },
      { en: 'Fun fact—', zh: '跟你分享一件趣事——' },
      { en: 'Interestingly,', zh: '有趣的是，' },
    ];
    const langs = [
      { en: 'Mandarin', zh: '中文' },
      { en: 'Spanish', zh: '西班牙文' },
      { en: 'Japanese', zh: '日文' },
      { en: 'French', zh: '法文' },
      { en: 'Korean', zh: '韓文' },
      { en: 'German', zh: '德文' },
      { en: 'Italian', zh: '義大利文' },
      { en: 'Thai', zh: '泰文' },
    ];
    const durations = [
      { en: 'six months', zh: '六個月' },
      { en: 'about a year', zh: '大約一年' },
      { en: 'two years', zh: '兩年' },
      { en: 'a few weeks', zh: '幾個禮拜' },
      { en: 'three years', zh: '三年' },
      { en: 'since last summer', zh: '從去年夏天開始' },
      { en: 'since college', zh: '從大學開始' },
      { en: 'for a couple of months', zh: '幾個月' },
    ];
    return {
      id: 'chat-b1-language',
      stageId: 'B1',
      topic: 'chat',
      exerciseType: 'response',
      titleZh: '語言交換與外國朋友深聊',
      count: openers.length * langs.length * durations.length,
      build: (localIndex, globalIndex): ResponseExercise => {
        const [oIdx, lIdx, dIdx] = decodeCoords(localIndex, [openers.length, langs.length, durations.length]);
        const opener = openers[oIdx];
        const lang = langs[lIdx];
        const dur = durations[dIdx];
        return {
          id: `gen-${globalIndex}`,
          type: 'response',
          instructionZh: '聽外國朋友分享學語言的經驗並自然接話',
          audioText: `${opener.en} I've been learning ${lang.en} for ${dur.en}, and listening is still tricky. How did you improve your English?`,
          translationZh: `${opener.zh}我學${lang.zh}學了${dur.zh}，但聽力還是不太容易。你是怎麼進步英文的？`,
          listeningTipZh: '注意「I’ve been learning...」表示持續學了一段時間，最後問你學英文的方法。',
          promptZh: `對方說他在學${lang.zh}（${dur.zh}），並問你怎麼練英文聽力，你怎麼回應？`,
          options: [
            { textEn: 'I practice daily conversations and watch English shows!', meaningZh: '我每天練日常對話跟看英文影集！' },
            { textEn: 'We offer a two-year warranty on all electronics.', meaningZh: '我們所有的電子產品都提供兩年保固。' },
            { textEn: 'You can scan the QR code for a member discount.', meaningZh: '您可以掃描 QR code 領取會員折扣。' },
            { textEn: 'The MRT stops running at midnight on weekdays.', meaningZh: '捷運平日晚上十二點停駛。' },
          ],
          correctIndex: 0,
          replyBlankTemplate: 'I practice ___ conversations every day.',
          expectedBlankAnswer: 'daily',
          acceptedReplies: [
            'daily',
            'english',
            'listening',
            'everyday',
            'I practice daily conversations and watch English shows!',
            'I practice every day',
          ],
          highlightWords: [lang.en, dur.en, 'improve'],
        };
      },
    };
  })(),

  // 10. B1 Chat: Travel stories in Taiwan & abroad (10 x 10 x 6 = 600)
  (() => {
    const spots = [
      { en: 'Tainan', zh: '台南' },
      { en: 'Jiufen', zh: '九份' },
      { en: 'Hualien', zh: '花蓮' },
      { en: 'Alishan', zh: '阿里山' },
      { en: 'Sun Moon Lake', zh: '日月潭' },
      { en: 'Kenting', zh: '墾丁' },
      { en: 'Kaohsiung', zh: '高雄' },
      { en: 'Yilan', zh: '宜蘭' },
      { en: 'Kyoto', zh: '京都' },
      { en: 'Vancouver', zh: '溫哥華' },
    ];
    const experiences = [
      { en: 'saw an unforgettable sunrise', zh: '看到了難忘的日出' },
      { en: 'tried amazing street food', zh: '吃到了超棒的街頭美食' },
      { en: 'met super friendly locals', zh: '遇到非常友善的當地人' },
      { en: 'got caught in a sudden rainstorm', zh: '突然遇到一場大雨' },
      { en: 'rented scooters along the coast', zh: '沿著海岸騎車吹風' },
      { en: 'visited a quiet traditional tea house', zh: '去了一間安靜的傳統茶館' },
      { en: 'took a scenic train ride', zh: '搭了一趟風景優美的火車' },
      { en: 'walked through a lively night market', zh: '逛了熱鬧的夜市' },
      { en: 'found a hidden coffee roaster', zh: '找到一間隱藏版烘豆咖啡館' },
      { en: 'watched street performers at dusk', zh: '黃昏時看了街頭藝人表演' },
    ];
    const durations = [
      { en: 'last month', zh: '上個月' },
      { en: 'two weeks ago', zh: '兩週前' },
      { en: 'last weekend', zh: '上週末' },
      { en: 'during spring break', zh: '春假期間' },
      { en: 'last fall', zh: '去年秋天' },
      { en: 'earlier this year', zh: '今年稍早' },
    ];
    return {
      id: 'chat-b1-travel',
      stageId: 'B1',
      topic: 'chat',
      exerciseType: 'choice',
      titleZh: '聽懂旅行故事與當地體驗',
      count: spots.length * experiences.length * durations.length,
      build: (localIndex, globalIndex): ChoiceExercise => {
        const [sIdx, eIdx, dIdx] = decodeCoords(localIndex, [spots.length, experiences.length, durations.length]);
        const spot = spots[sIdx];
        const exp = experiences[eIdx];
        const dur = durations[dIdx];
        const otherExps = pickDistinct(experiences, eIdx, 3, globalIndex).map((e) => e.zh);
        return {
          id: `gen-${globalIndex}`,
          type: 'choice',
          instructionZh: '聽外國朋友分享旅遊見聞，選出他在當地發生的事',
          audioText: `When I visited ${spot.en} ${dur.en}, I ${exp.en}.`,
          translationZh: `我${dur.zh}去${spot.zh}玩的時候，${exp.zh}。`,
          listeningTipZh: `先聽地點 ${spot.en}，再抓動詞過去式與受詞 ${exp.en}。`,
          questionZh: `說話者在 ${spot.zh} 發生了什麼事？`,
          options: [exp.zh, ...otherExps],
          correctIndex: 0,
          highlightWords: [spot.en, exp.en],
        };
      },
    };
  })(),

  // 11. B1 Chat: Inviting & hanging out (6 x 10 x 6 = 360)
  (() => {
    const openers = [
      { en: 'Hey!', zh: '嘿！' },
      { en: 'By the way,', zh: '對了，' },
      { en: 'Quick question—', zh: '想快速問你——' },
      { en: 'Before you go,', zh: '在你走之前，' },
      { en: 'If you are free,', zh: '如果你有空的話，' },
      { en: 'Listen,', zh: '跟你說，' },
    ];
    const spots = [
      { en: 'a live music bar', zh: '現場音樂酒吧' },
      { en: 'the night market', zh: '夜市' },
      { en: 'a new ramen spot', zh: '新開的拉麵店' },
      { en: 'an outdoor café', zh: '戶外咖啡廳' },
      { en: 'a board game café', zh: '桌遊咖啡店' },
      { en: 'the riverside park', zh: '河濱公園' },
      { en: 'an indie bookstore', zh: '獨立書店' },
      { en: 'a rooftop restaurant', zh: '頂樓景觀餐廳' },
      { en: 'a jazz lounge', zh: '爵士酒館' },
      { en: 'a local art exhibition', zh: '在地藝術展' },
    ];
    const times = [
      { en: 'tonight at seven', zh: '今晚七點' },
      { en: 'after work today', zh: '今天下班後' },
      { en: 'this Friday evening', zh: '這週五晚上' },
      { en: 'tomorrow afternoon', zh: '明天下午' },
      { en: 'on Saturday night', zh: '週六晚上' },
      { en: 'around noon tomorrow', zh: '明天中午左右' },
    ];
    return {
      id: 'chat-b1-invite',
      stageId: 'B1',
      topic: 'chat',
      exerciseType: 'response',
      titleZh: '邀約聚會與回覆邀請',
      count: openers.length * spots.length * times.length,
      build: (localIndex, globalIndex): ResponseExercise => {
        const [oIdx, sIdx, tIdx] = decodeCoords(localIndex, [openers.length, spots.length, times.length]);
        const opener = openers[oIdx];
        const spot = spots[sIdx];
        const time = times[tIdx];
        return {
          id: `gen-${globalIndex}`,
          type: 'response',
          instructionZh: '聽外國朋友邀約你一起出門，選出或填空答覆',
          audioText: `${opener.en} A few of us are heading to ${spot.en} ${time.en}. Would you like to join us?`,
          translationZh: `${opener.zh}我們幾個人${time.zh}打算去${spot.zh}，你要不要一起來？`,
          listeningTipZh: '「Would you like to join us?」是最常見的邀約句型，可爽快答應或禮貌確認時間。',
          promptZh: `朋友約你一起去「${spot.zh}」，你會怎麼回答？`,
          options: [
            { textEn: "Sure, I'd love to! Should I meet you guys there?", meaningZh: '當然好啊！我直接在那裡跟你們會合嗎？' },
            { textEn: 'All handmade ceramics are 20% off until Sunday.', meaningZh: '所有手工陶器在週日前都打八折。' },
            { textEn: 'Please hold onto your receipt for any exchange.', meaningZh: '如果需要換貨，請保留您的收據。' },
            { textEn: 'The post office is across from the bank.', meaningZh: '郵局就在銀行的對面。' },
          ],
          correctIndex: 0,
          replyBlankTemplate: "Sure, I'd ___ to! Count me in.",
          expectedBlankAnswer: 'love',
          acceptedReplies: [
            'love',
            'like',
            "Sure, I'd love to!",
            "I'd love to",
            'Count me in',
            'Sure',
            'Yes',
          ],
          highlightWords: [spot.en, 'join us'],
        };
      },
    };
  })(),

  // 12. B1 Chat: Daily Conversation Sentence Builder (12 x 8 x 5 = 480)
  (() => {
    const stems = [
      ['How', 'long', 'have', 'you', 'been', 'in'],
      ['Where', 'did', 'you', 'learn', 'to', 'speak'],
      ['Would', 'you', 'like', 'to', 'grab', 'some'],
      ['Do', 'you', 'know', 'any', 'good', 'places'],
      ['What', 'do', 'you', 'usually', 'do', 'on'],
      ['Have', 'you', 'ever', 'tried', 'eating', 'hot'],
      ['Let', 'us', 'keep', 'in', 'touch', 'on'],
      ['Can', 'you', 'tell', 'me', 'more', 'about'],
      ['How', 'was', 'your', 'trip', 'back', 'to'],
      ['Are', 'you', 'free', 'for', 'lunch', 'on'],
      ['I', 'really', 'enjoyed', 'chatting', 'with', 'you'],
      ['What', 'brought', 'you', 'out', 'here', 'to'],
    ] as const;
    const endings: readonly string[][] = [
      ['Taipei', 'today'],
      ['Taiwan', 'lately'],
      ['coffee', 'together'],
      ['downtown', 'tonight'],
      ['weekends', 'here'],
      ['soup', 'before'],
      ['Instagram', 'please'],
      ['your', 'hometown'],
      ['Canada', 'recently'],
      ['Friday', 'afternoon'],
      ['this', 'evening'],
      ['this', 'neighborhood'],
    ];
    const extraModifiers = ['really', 'so', 'very', 'actually', 'right'];
    const stemValidEndings = [
      ['Taipei', 'Taiwan', 'this city', 'Kaohsiung', 'Tainan', 'Japan', 'Korea', 'Singapore'],
    ];
    void stemValidEndings;
    void extraModifiers;
    // Keep exact grammatically locked 12 templates x 8 context variants x 5 openers = 480
    const cleanSentences: { prefix: string[]; tails: { tokens: string[]; zh: string }[] }[] = [
      {
        prefix: ['How', 'long', 'have', 'you', 'been', 'visiting'],
        tails: [
          { tokens: ['Taipei', 'recently'], zh: '你最近來台北玩多久了？' },
          { tokens: ['Taiwan', 'so', 'far'], zh: '你到目前為止來台灣玩多久了？' },
          { tokens: ['this', 'city', 'now'], zh: '你這次來這座城市玩多久了？' },
          { tokens: ['our', 'neighborhood'], zh: '你在我們這個街區逛多久了？' },
          { tokens: ['Kaohsiung', 'this', 'week'], zh: '你這週來高雄待了多久？' },
          { tokens: ['Tainan', 'this', 'month'], zh: '你這個月來台南玩了多久？' },
          { tokens: ['Asia', 'this', 'year'], zh: '你今年在亞洲旅遊多久了？' },
          { tokens: ['here', 'for', 'work'], zh: '你來這裡出差待了多久？' },
        ],
      },
      {
        prefix: ['Would', 'you', 'like', 'to', 'grab', 'some'],
        tails: [
          { tokens: ['coffee', 'later'], zh: '等一下要不要去喝杯咖啡？' },
          { tokens: ['lunch', 'together'], zh: '要不要一起去吃個午餐？' },
          { tokens: ['tea', 'after', 'work'], zh: '下班後要不要去喝杯茶？' },
          { tokens: ['dinner', 'tonight'], zh: '今晚要不要一起吃晚餐？' },
          { tokens: ['street', 'food', 'now'], zh: '現在要不要去吃點街頭小吃？' },
          { tokens: ['breakfast', 'tomorrow'], zh: '明天要不要一起吃早餐？' },
          { tokens: ['drinks', 'this', 'Friday'], zh: '這週五要不要去小酌幾杯？' },
          { tokens: ['snacks', 'at', 'night'], zh: '晚上要不要去買點宵夜？' },
        ],
      },
      {
        prefix: ['Can', 'you', 'tell', 'me', 'more', 'about'],
        tails: [
          { tokens: ['your', 'hometown'], zh: '你可以多跟我聊聊你的家鄉嗎？' },
          { tokens: ['your', 'weekend', 'trip'], zh: '你可以多分享一下你週末的旅行嗎？' },
          { tokens: ['local', 'street', 'food'], zh: '你可以多介紹一些在地的街頭美食嗎？' },
          { tokens: ['that', 'cool', 'movie'], zh: '你可以多跟我聊聊那部很棒的電影嗎？' },
          { tokens: ['your', 'current', 'job'], zh: '你可以多跟我聊聊你現在的工作嗎？' },
          { tokens: ['life', 'in', 'Canada'], zh: '你可以多分享一下在加拿大的生活嗎？' },
          { tokens: ['this', 'music', 'festival'], zh: '你可以多介紹一下這個音樂祭嗎？' },
          { tokens: ['your', 'travel', 'plans'], zh: '你可以多跟我聊聊你的旅遊計畫嗎？' },
        ],
      },
      {
        prefix: ['Let', 'us', 'keep', 'in', 'touch', 'on'],
        tails: [
          { tokens: ['Instagram', 'anytime'], zh: '我們隨時在 IG 上保持聯絡吧！' },
          { tokens: ['Line', 'this', 'week'], zh: '我們這週在 LINE 上保持聯絡吧！' },
          { tokens: ['WhatsApp', 'after', 'today'], zh: '今天過後我們再用 WhatsApp 聯絡吧！' },
          { tokens: ['email', 'next', 'month'], zh: '下個月我們可以用電子郵件保持聯絡！' },
          { tokens: ['social', 'media', 'now'], zh: '我們現在就加個社群帳號保持聯絡吧！' },
          { tokens: ['Line', 'for', 'coffee'], zh: '我們用 LINE 保持聯絡，改天約喝咖啡！' },
          { tokens: ['Instagram', 'during', 'trips'], zh: '旅行途中我們也在 IG 上保持聯絡吧！' },
          { tokens: ['chat', 'this', 'weekend'], zh: '這週末我們再傳訊息保持聯絡吧！' },
        ],
      },
      {
        prefix: ['I', 'really', 'enjoyed', 'talking', 'with', 'you'],
        tails: [
          { tokens: ['this', 'morning'], zh: '今天早上跟你聊天真的很開心。' },
          { tokens: ['this', 'afternoon'], zh: '今天下午跟你聊天真的很開心。' },
          { tokens: ['tonight', 'here'], zh: '今晚在這裡跟你聊天真的很開心。' },
          { tokens: ['after', 'the', 'show'], zh: '散場後能跟你聊聊真的很開心。' },
          { tokens: ['over', 'coffee', 'today'], zh: '今天邊喝咖啡邊跟你聊天真的很開心。' },
          { tokens: ['at', 'the', 'market'], zh: '在市集遇到你跟你聊天真的很開心。' },
          { tokens: ['on', 'the', 'train'], zh: '在火車上跟你聊天真的很愉快。' },
          { tokens: ['before', 'my', 'flight'], zh: '搭機前能跟你聊聊天真的很開心。' },
        ],
      },
      {
        prefix: ['What', 'do', 'you', 'usually', 'do', 'on'],
        tails: [
          { tokens: ['Saturday', 'mornings'], zh: '你週六早上通常都會做些什麼？' },
          { tokens: ['Sunday', 'afternoons'], zh: '你週日下午平常都會做些什麼？' },
          { tokens: ['rainy', 'weekends'], zh: '下雨的週末你通常都會做什麼？' },
          { tokens: ['Friday', 'nights'], zh: '星期五晚上你平常都會去哪或做什麼？' },
          { tokens: ['your', 'days', 'off'], zh: '你放假的日子通常都在做什麼？' },
          { tokens: ['sunny', 'holidays'], zh: '天氣晴朗的假日你平常都會做什麼？' },
          { tokens: ['quiet', 'evenings'], zh: '安靜的夜晚你通常都做些什麼？' },
          { tokens: ['long', 'weekends'], zh: '連假的時候你通常都會怎麼安排？' },
        ],
      },
    ];
    void stems;
    void endings;
    const subjects = [
      { en: 'Hey!', zh: '嘿！' },
      { en: 'So,', zh: '對了，' },
      { en: 'By the way,', zh: '順帶一提，' },
      { en: 'Honestly,', zh: '老實說，' },
      { en: 'Before you go,', zh: '在你離開前，' },
      { en: 'Listen,', zh: '跟你說，' },
      { en: 'Wait,', zh: '等一下，' },
      { en: 'Oh,', zh: '喔，' },
      { en: 'Quick question,', zh: '想快速問一下，' },
      { en: 'Friend,', zh: '朋友，' },
    ];
    return {
      id: 'chat-b1-builder',
      stageId: 'B1',
      topic: 'chat',
      exerciseType: 'builder',
      titleZh: '日常英語對話句型重組',
      count: cleanSentences.length * 8 * subjects.length, // 6 x 8 x 10 = 480
      build: (localIndex, globalIndex): BuilderExercise => {
        const [sIdx, tIdx, oIdx] = decodeCoords(localIndex, [cleanSentences.length, 8, subjects.length]);
        const item = cleanSentences[sIdx];
        const tail = item.tails[tIdx];
        const opener = subjects[oIdx];
        const expectedTokens = [...item.prefix, ...tail.tokens];
        const audioText = `${opener.en} ${expectedTokens.join(' ')}.`;
        return {
          id: `gen-${globalIndex}`,
          type: 'builder',
          instructionZh: '聆聽自然對話句子，排列出正確的英文語序（不含開頭感嘆詞）',
          audioText,
          translationZh: `${opener.zh}${tail.zh}`,
          listeningTipZh: `先抓開頭主詞與助動詞「${expectedTokens.slice(0, 3).join(' ')}」，再把時間或名詞接在句尾。`,
          expectedTokens,
          scrambledTokens: scrambleTokensDeterministic(expectedTokens, globalIndex + 3),
          highlightWords: expectedTokens.slice(0, 3),
        };
      },
    };
  })(),

  // 13. B2 Chat: Cultural Exchange (6 x 10 x 8 = 480)
  (() => {
    const openers = [
      { en: 'In my country,', zh: '在我的國家，' },
      { en: 'Funny thing is,', zh: '有趣的是，' },
      { en: 'Back home,', zh: '在我們家鄉，' },
      { en: 'Where I grew up,', zh: '在我長大的地方，' },
      { en: 'In my hometown,', zh: '在我的家鄉，' },
      { en: 'Interestingly,', zh: '很有意思的是，' },
    ];
    const habits = [
      { en: 'tipping at restaurants is completely normal', zh: '在餐廳給小費是很平常的事' },
      { en: 'most shops close around six in the evening', zh: '大多數商店晚上六點左右就打烊了' },
      { en: 'people often strike up conversations in elevators', zh: '大家在電梯裡常會主動閒聊幾句' },
      { en: 'dinner usually starts after eight or nine at night', zh: '晚餐通常晚上八、九點才開始吃' },
      { en: 'coffee shops are full of remote workers all day', zh: '咖啡店整天都坐滿遠距工作者' },
      { en: 'public transit stops running pretty early on Sundays', zh: '週日的大眾運輸通常很早就收班了' },
      { en: 'people bring their own reusable bags everywhere', zh: '大家去哪裡都會自備環保袋' },
      { en: 'breakfast is usually savory rather than sweet', zh: '早餐通常偏鹹食而不是甜的' },
    ];
    return {
      id: 'chat-b2-culture',
      stageId: 'B2',
      topic: 'chat',
      exerciseType: 'response',
      titleZh: '跨文化交流與生活差異討論',
      count: openers.length * COUNTRIES.slice(0, 10).length * habits.length,
      build: (localIndex, globalIndex): ResponseExercise => {
        const [oIdx, cIdx, hIdx] = decodeCoords(localIndex, [openers.length, 10, habits.length]);
        const opener = openers[oIdx];
        const country = COUNTRIES[cIdx];
        const habit = habits[hIdx];
        return {
          id: `gen-${globalIndex}`,
          type: 'response',
          instructionZh: '聽外國朋友分享文化習慣，選出或填空分享台灣的情況',
          audioText: `${opener.en} in ${country.en}, ${habit.en}. How does that compare to life here?`,
          translationZh: `${opener.zh}在${country.zh}，${habit.zh}。跟這裡的生活比起來有什麼不一樣？`,
          listeningTipZh: '注意聽「How does that compare to...?」這是在邀請你比較兩地文化差異。',
          promptZh: `對方分享了${country.zh}的文化習慣，你會怎麼跟他聊這裡的情況？`,
          options: [
            { textEn: 'Here it is quite different! Convenience stores stay open 24/7 and people are very welcoming.', meaningZh: '這裡很不一樣！超商 24 小時營業，大家也很熱情。' },
            { textEn: 'Would you like me to remove the price tag for the gift?', meaningZh: '需要我幫您把禮物的價格標籤拆掉嗎？' },
            { textEn: 'We only accept cash for orders under ten dollars.', meaningZh: '十美元以下的訂單我們只收現金。' },
            { textEn: 'Yes, the medium size fits true to size.', meaningZh: '是的，中碼的版型非常標準合身。' },
          ],
          correctIndex: 0,
          replyBlankTemplate: 'Here it is quite ___! Let me tell you why.',
          expectedBlankAnswer: 'different',
          acceptedReplies: [
            'different',
            'similar',
            'interesting',
            'Here it is quite different!',
            'It is quite different here',
          ],
          highlightWords: [country.en, 'compare'],
        };
      },
    };
  })(),

  // 14. B2 Chat: Lifestyle, Work & Podcasts comprehension (10 x 10 x 6 = 600)
  (() => {
    const topics = [
      { en: 'working remotely from cafés', zh: '在咖啡廳遠距工作' },
      { en: 'listening to English podcasts on the commute', zh: '通勤時聽英文 Podcast' },
      { en: 'traveling solo with just a carry-on bag', zh: '只帶登機箱獨自旅行' },
      { en: 'cooking dinner instead of ordering takeout', zh: '自己煮晚餐而不叫外送' },
      { en: 'joining weekend language exchange meetups', zh: '參加週末語言交換聚會' },
      { en: 'learning photography on weekends', zh: '週末學習攝影' },
      { en: 'cycling along riverside bike paths', zh: '沿著河濱自行車道騎車' },
      { en: 'reading biographies before bed', zh: '睡前閱讀人物傳記' },
      { en: 'trying specialty pour-over coffee', zh: '品嚐精品手沖咖啡' },
      { en: 'attending small acoustic concerts', zh: '聽小型不插電演唱會' },
    ];
    const views = [
      { en: 'helps me unwind after a busy week', zh: '能幫助我在忙碌一週後徹底放鬆' },
      { en: 'makes it much easier to meet interesting people', zh: '更容易認識有趣的新朋友' },
      { en: 'keeps my daily routine flexible and focused', zh: '讓我的日常作息更有彈性且專注' },
      { en: 'saves a lot of time and money every month', zh: '每個月能省下不少時間跟金錢' },
      { en: 'gives me fresh creative ideas for my projects', zh: '為我的專案帶來新的靈感' },
      { en: 'keeps me active without feeling like a chore', zh: '讓我保持活力又不會覺得像例行公事' },
      { en: 'forces me to step outside my comfort zone', zh: '推著我踏出舒適圈' },
      { en: 'turns boring commute time into something fun', zh: '把無聊的通勤時間變得有趣' },
      { en: 'helps me stay connected with local culture', zh: '幫助我與當地文化保持連結' },
      { en: 'brings a lot of calm to hectic mornings', zh: '為忙碌的早晨帶來平靜' },
    ];
    const intros = [
      { en: 'Honestly,', zh: '老實說，' },
      { en: 'Lately I realized', zh: '我最近才發覺，' },
      { en: 'To be fair,', zh: '平心而論，' },
      { en: 'In my experience,', zh: '以我的經驗來說，' },
      { en: 'Over the past year,', zh: '過去這一年來，' },
      { en: 'For me,', zh: '對我而言，' },
    ];
    return {
      id: 'chat-b2-opinions',
      stageId: 'B2',
      topic: 'chat',
      exerciseType: 'choice',
      titleZh: '理解外國朋友的生活觀點與原因',
      count: topics.length * views.length * intros.length,
      build: (localIndex, globalIndex): ChoiceExercise => {
        const [tIdx, vIdx, iIdx] = decodeCoords(localIndex, [topics.length, views.length, intros.length]);
        const intro = intros[iIdx];
        const topic = topics[tIdx];
        const view = views[vIdx];
        const otherViews = pickDistinct(views, vIdx, 3, globalIndex).map((v) => v.zh);
        return {
          id: `gen-${globalIndex}`,
          type: 'choice',
          instructionZh: '聽對方談論生活習慣的原因，選出最符合他想法的選項',
          audioText: `${intro.en} ${topic.en} really ${view.en}.`,
          translationZh: `${intro.zh}${topic.zh}真的${view.zh}。`,
          listeningTipZh: `前半句是主題（${topic.zh}），後半句動詞片語說明「為什麼喜歡這麼做」。`,
          questionZh: `說話者為什麼喜歡「${topic.zh}」？`,
          options: [view.zh, ...otherViews],
          correctIndex: 0,
          highlightWords: [topic.en],
        };
      },
    };
  })(),

  // 15. C1 Chat: Idioms & natural wrapping up (6 x 12 x 6 = 432)
  (() => {
    const openers = [
      { en: 'To wrap things up,', zh: '總結來說，' },
      { en: 'Before I head out,', zh: '在我離開前想說，' },
      { en: 'Honestly,', zh: '老實說，' },
      { en: 'Looking back,', zh: '回想起來，' },
      { en: 'Before we part ways,', zh: '在我們道別前，' },
      { en: 'Gotta say,', zh: '必須說，' },
    ];
    const idioms = [
      { en: 'we really hit it off over coffee today', zh: '我們今天喝咖啡聊得非常投緣', key: 'hit it off' },
      { en: 'it was a breath of fresh air talking to you', zh: '跟你聊天讓人覺得耳目一新又輕鬆', key: 'breath of fresh air' },
      { en: 'time really flies when you are having a great chat', zh: '聊得開心時時間真的過得特別快', key: 'time flies' },
      { en: 'I am all ears if you have any local tips for tomorrow', zh: '如果你有明天的在地推薦，我洗耳恭聽', key: 'all ears' },
      { en: 'let us play it by ear for dinner this weekend', zh: '這週末的晚餐我們到時候再看情況約吧', key: 'play it by ear' },
      { en: 'you really went above and beyond to show me around', zh: '你真的太用心帶我到處參觀了', key: 'above and beyond' },
      { en: 'I was on the fence about visiting Tainan until you mentioned it', zh: '在你提起之前，我本來還在猶豫要不要去台南', key: 'on the fence' },
      { en: 'we are definitely on the same page about travel style', zh: '我們對旅行方式的看法完全一致', key: 'same page' },
      { en: 'staying in touch will be a piece of cake with social media', zh: '現在有社群媒體，保持聯絡根本輕而易舉', key: 'piece of cake' },
      { en: 'thank you for breaking the ice right when I arrived', zh: '謝謝你我剛到的時候就主動破冰聊天', key: 'break the ice' },
      { en: 'that night market tour totally made my day', zh: '那趟夜市之旅真的讓我今天超開心', key: 'made my day' },
      { en: 'let us call it a day and catch up again soon', zh: '我們今天就先到這，很快再約出來敘舊吧', key: 'call it a day' },
    ];
    const closings = [
      { en: 'Are you free to hang out again before I fly back?', zh: '在我搭機回國前，你還有空再約出來玩嗎？' },
      { en: 'Let me grab your Instagram so we can stay in touch!', zh: '我加一下你的 IG，這樣我們就能保持聯絡！' },
      { en: 'Send me a message anytime if you visit my city!', zh: '如果你有來我的城市玩，隨時傳訊息給我！' },
      { en: 'Shall we plan another coffee chat next week?', zh: '我們下週要不要再約一次喝咖啡聊天？' },
      { en: 'Hope we cross paths again very soon!', zh: '希望很快能再有機會見到面！' },
      { en: 'Thanks again for such an awesome conversation!', zh: '再次謝謝你今天這麼棒的對話！' },
    ];
    return {
      id: 'chat-c1-deepchat',
      stageId: 'C1',
      topic: 'chat',
      exerciseType: 'response',
      titleZh: '母語慣用語對話與道別延續',
      count: openers.length * idioms.length * closings.length,
      build: (localIndex, globalIndex): ResponseExercise => {
        const [oIdx, iIdx, cIdx] = decodeCoords(localIndex, [openers.length, idioms.length, closings.length]);
        const opener = openers[oIdx];
        const idiom = idioms[iIdx];
        const closing = closings[cIdx];
        return {
          id: `gen-${globalIndex}`,
          type: 'response',
          instructionZh: '聽母語人士使用自然慣用語對話，選出或填空道別與續約回應',
          audioText: `${opener.en} ${idiom.en}. ${closing.en}`,
          translationZh: `${opener.zh}${idiom.zh}。${closing.zh}`,
          listeningTipZh: `留意道地慣用語「${idiom.key}」，體會說話者友善且意猶未盡的語氣。`,
          promptZh: '外國朋友熱絡地跟你道別並想保持聯絡，怎麼回應最道地？',
          options: [
            { textEn: 'Likewise! Let’s definitely stay in touch and hang out again soon.', meaningZh: '我也是！我們一定要保持聯絡，很快再約！' },
            { textEn: 'The total with gift wrapping comes to forty-five dollars.', meaningZh: '含禮品包裝總共四十五美元。' },
            { textEn: 'We can ship wholesale orders directly to your boutique.', meaningZh: '我們可以把批發訂單直接寄到您的精品店。' },
            { textEn: 'Sorry, that size is currently out of stock.', meaningZh: '抱歉，那個尺寸目前缺貨了。' },
          ],
          correctIndex: 0,
          replyBlankTemplate: "Likewise! Let's stay in ___ and meet up again.",
          expectedBlankAnswer: 'touch',
          acceptedReplies: [
            'touch',
            'contact',
            'Likewise! Let’s definitely stay in touch and hang out again soon.',
            "Let's stay in touch",
          ],
          highlightWords: [idiom.key],
        };
      },
    };
  })(),

  // 16. C1 Chat: Nuanced conversation comprehension (8 x 10 x 5 = 400)
  (() => {
    const scenarios = [
      { en: 'making small talk with a seatmate on a long-haul flight', zh: '在長途班機上跟鄰座旅客聊天' },
      { en: 'catching up with an old college friend at a quiet café', zh: '在安靜咖啡廳跟大學老友敘舊' },
      { en: 'hosting an overseas guest for a local dinner', zh: '招待遠道而來的外國朋友吃道地晚餐' },
      { en: 'chatting after a creative workshop downtown', zh: '在市區參加完手作工作坊後交流' },
      { en: 'sharing cultural insights at an international meetup', zh: '在國際聚會中分享文化觀察' },
      { en: 'debating favorite travel destinations over brunch', zh: '吃早午餐時討論各自最愛的旅遊地' },
      { en: 'recommending hidden spots off the tourist trail', zh: '推薦觀光客不知道的私房景點' },
      { en: 'comparing daily work-life balance across countries', zh: '比較各國的工作與生活平衡' },
    ];
    const tones = [
      { en: 'Warm and enthusiastic about staying friends', zh: '熱情友善，很期待繼續當朋友' },
      { en: 'Politely curious about local customs', zh: '禮貌且對在地習俗充滿好奇' },
      { en: 'Genuinely grateful for the thoughtful recommendation', zh: '真誠感謝對方的貼心推薦' },
      { en: 'Lighthearted and joking about a travel mishap', zh: '語氣輕鬆幽默地自嘲旅途小插曲' },
      { en: 'Reflective and appreciative of slow travel', zh: '沉思並欣賞慢節奏旅行的價值' },
      { en: 'Eager to swap contact details for future trips', zh: '主動想交換聯絡方式以便下次再約' },
      { en: 'Surprised by how affordable local food is', zh: '對當地美食的親民價格感到驚喜' },
      { en: 'Impressed by how safe and convenient the city feels', zh: '對這座城市的安全與便利印象深刻' },
      { en: 'Playfully competitive about spicy food tolerance', zh: '開玩笑地比較誰比較能吃辣' },
      { en: 'Thoughtful about cultural differences in communication', zh: '細心體會不同文化在溝通上的差異' },
    ];
    const anchors = [
      { en: 'In the end,', zh: '到頭來，' },
      { en: 'Looking back,', zh: '回顧這段經歷，' },
      { en: 'To be completely honest,', zh: '老實跟你說，' },
      { en: 'Funny enough,', zh: '說來也巧，' },
      { en: 'Strangely enough,', zh: '奇妙的是，' },
    ];
    return {
      id: 'chat-c1-story',
      stageId: 'C1',
      topic: 'chat',
      exerciseType: 'choice',
      titleZh: '高階對話語氣與隱含態度判斷',
      count: scenarios.length * tones.length * anchors.length,
      build: (localIndex, globalIndex): ChoiceExercise => {
        const [sIdx, tIdx, aIdx] = decodeCoords(localIndex, [scenarios.length, tones.length, anchors.length]);
        const sc = scenarios[sIdx];
        const tone = tones[tIdx];
        const anchor = anchors[aIdx];
        const otherTones = pickDistinct(tones, tIdx, 3, globalIndex).map((t) => t.zh);
        return {
          id: `gen-${globalIndex}`,
          type: 'choice',
          instructionZh: '聽母語語速段落，判斷說話者的真正態度與重點',
          audioText: `${anchor.en} while ${sc.en}, I realized the highlight was feeling ${tone.en.toLowerCase()}.`,
          translationZh: `${anchor.zh}在${sc.zh}時，我體會到最棒的部分就是感受到「${tone.zh}」。`,
          listeningTipZh: '高階聽力重點在於抓後半句的態度關鍵詞，而非逐字翻譯。',
          questionZh: `根據語氣與內容，說話者最想傳達的感受是什麼？`,
          options: [tone.zh, ...otherTones],
          correctIndex: 0,
          highlightWords: [tone.en.split(' ')[0]],
        };
      },
    };
  })(),

  // ==========================================================================
  // PART 2: SELLING TO FOREIGNERS (15 Blocks = 8,328 exercises)
  // ==========================================================================

  // 17. A1 Sales: Color & item availability (6 x 20 x 8 = 960)
  (() => {
    const openers = [
      { en: 'Excuse me,', zh: '不好意思，' },
      { en: 'Hi there!', zh: '嗨，您好！' },
      { en: 'Hello,', zh: '您好，' },
      { en: 'Sorry to bother you,', zh: '不好意思打擾一下，' },
      { en: 'Excuse me, quick question—', zh: '不好意思，想快速問一下——' },
      { en: 'Hi!', zh: '嗨！' },
    ];
    return {
      id: 'sales-a1-color',
      stageId: 'A1',
      topic: 'sales',
      exerciseType: 'response',
      titleZh: '外國客人詢問商品顏色與款式',
      count: openers.length * PRODUCTS.length * COLORS.length,
      build: (localIndex, globalIndex): ResponseExercise => {
        const [oIdx, pIdx, cIdx] = decodeCoords(localIndex, [openers.length, PRODUCTS.length, COLORS.length]);
        const opener = openers[oIdx];
        const product = PRODUCTS[pIdx];
        const color = COLORS[cIdx];
        return {
          id: `gen-${globalIndex}`,
          type: 'response',
          instructionZh: '聽外國客人詢問商品顏色，站在店員／賣家角度選出或填空回答',
          audioText: `${opener.en} Do you have this ${product.singular} in ${color.en}?`,
          translationZh: `${opener.zh}請問這款${product.zh}有${color.zh}的嗎？`,
          listeningTipZh: `客人問「Do you have this ... in [顏色]?」是在確認有沒有該顏色現貨。`,
          promptZh: `外國客人問有沒有「${color.zh}」的「${product.zh}」，你會怎麼用英文招呼他？`,
          options: [
            { textEn: `Yes, we have it in ${color.en}! Would you like to take a look?`, meaningZh: `有的，我們有${color.zh}的！需要拿給您看看嗎？` },
            { textEn: 'I usually go hiking in the mountains on Sundays.', meaningZh: '我星期天通常會去山上健行。' },
            { textEn: 'Yes, the MRT station is two blocks straight ahead.', meaningZh: '是的，捷運站往前走兩個街口就到了。' },
            { textEn: 'I am from Taipei, and I have been living here for five years.', meaningZh: '我來自台北，在這裡住了五年。' },
          ],
          correctIndex: 0,
          replyBlankTemplate: 'Yes, we have it in ___!',
          expectedBlankAnswer: color.en,
          acceptedReplies: [
            color.en,
            'yes',
            'yes we do',
            `Yes, we have it in ${color.en}`,
            `Yes, we have it in ${color.en}! Would you like to take a look?`,
          ],
          highlightWords: [product.singular, color.en],
        };
      },
    };
  })(),

  // 18. A1 Sales: Quantity & Payment checkout (4 x 20 x 6 x 2 = 960)
  (() => {
    const qtys = [
      { en: 'one', zh: '1 個' },
      { en: 'two', zh: '2 個' },
      { en: 'three', zh: '3 個' },
      { en: 'four', zh: '4 個' },
    ];
    const payments = [
      { en: 'credit card', zh: '信用卡' },
      { en: 'cash', zh: '現金' },
      { en: 'Apple Pay', zh: 'Apple Pay' },
      { en: 'mobile payment', zh: '行動支付' },
      { en: 'debit card', zh: '金融卡' },
      { en: 'contactless card', zh: '感應刷卡' },
    ];
    const wraps = [
      { en: 'in a gift bag', zh: '裝進禮品袋' },
      { en: 'in a protective box', zh: '裝進防撞盒' },
    ];
    return {
      id: 'sales-a1-order',
      stageId: 'A1',
      topic: 'sales',
      exerciseType: 'choice',
      titleZh: '聽懂客人購買數量與付款方式',
      count: qtys.length * PRODUCTS.length * payments.length * wraps.length,
      build: (localIndex, globalIndex): ChoiceExercise => {
        const [qIdx, pIdx, payIdx, wIdx] = decodeCoords(localIndex, [
          qtys.length,
          PRODUCTS.length,
          payments.length,
          wraps.length,
        ]);
        const qty = qtys[qIdx];
        const product = PRODUCTS[pIdx];
        const pay = payments[payIdx];
        const wrap = wraps[wIdx];
        const noun = qIdx === 0 ? product.singular : product.plural;
        const audioText = `I'd like ${qty.en} ${noun}, please. Can I pay by ${pay.en} and have it ${wrap.en}?`;
        const translationZh = `我要買 ${qty.zh}${product.zh}。請問可以用${pay.zh}付款並${wrap.zh}嗎？`;
        if (localIndex % 2 === 0) {
          const otherPays = pickDistinct(payments, payIdx, 3, globalIndex).map((p) => p.zh);
          return {
            id: `gen-${globalIndex}`,
            type: 'choice',
            instructionZh: '聆聽客人結帳需求，選出他想使用的付款方式',
            audioText,
            translationZh,
            listeningTipZh: `注意「pay by ...」後面的付款方式關鍵字 ${pay.en}。`,
            questionZh: `這位客人想用哪種方式付款？`,
            options: [pay.zh, ...otherPays],
            correctIndex: 0,
            highlightWords: [qty.en, noun, pay.en],
          };
        }
        const otherQtys = pickDistinct(qtys, qIdx, 3, globalIndex).map((q) => `${q.zh}（${product.zh}）`);
        return {
          id: `gen-${globalIndex}`,
          type: 'choice',
          instructionZh: '聆聽客人結帳需求，選出他要購買的數量',
          audioText,
          translationZh,
          listeningTipZh: `開頭「I'd like [數量] ...」會直接說出要買幾個。`,
          questionZh: `這位客人總共想買幾個${product.zh}？`,
          options: [`${qty.zh}（${product.zh}）`, ...otherQtys],
          correctIndex: 0,
          highlightWords: [qty.en, noun],
        };
      },
    };
  })(),

  // 19. A1 Sales: Budget & Gift Recommendation (5 x 10 x 12 = 600)
  (() => {
    const openers = [
      { en: 'Hi!', zh: '嗨！' },
      { en: 'Excuse me,', zh: '不好意思，' },
      { en: 'Hello!', zh: '您好！' },
      { en: "I'm shopping for a souvenir.", zh: '我在挑選伴手禮。' },
      { en: 'I need a quick gift.', zh: '我需要挑一份實用的禮物。' },
    ];
    const budgets = [
      { num: '15', word: 'fifteen' },
      { num: '20', word: 'twenty' },
      { num: '25', word: 'twenty-five' },
      { num: '30', word: 'thirty' },
      { num: '35', word: 'thirty-five' },
      { num: '40', word: 'forty' },
      { num: '50', word: 'fifty' },
      { num: '60', word: 'sixty' },
      { num: '80', word: 'eighty' },
      { num: '100', word: 'one hundred' },
    ];
    const recipients = [
      { en: 'my mom', zh: '媽媽' },
      { en: 'my dad', zh: '爸爸' },
      { en: 'my best friend', zh: '好朋友' },
      { en: 'my sister', zh: '姊妹' },
      { en: 'my brother', zh: '兄弟' },
      { en: 'my coworker', zh: '同事' },
      { en: 'my boss', zh: '主管' },
      { en: 'my partner', zh: '伴侶' },
      { en: 'my teacher', zh: '老師' },
      { en: 'a client', zh: '客戶' },
      { en: 'my neighbor', zh: '鄰居' },
      { en: 'myself', zh: '自己' },
    ];
    return {
      id: 'sales-a1-budget',
      stageId: 'A1',
      topic: 'sales',
      exerciseType: 'response',
      titleZh: '依客人預算推薦熱銷商品',
      count: openers.length * budgets.length * recipients.length,
      build: (localIndex, globalIndex): ResponseExercise => {
        const [oIdx, bIdx, rIdx] = decodeCoords(localIndex, [openers.length, budgets.length, recipients.length]);
        const opener = openers[oIdx];
        const budget = budgets[bIdx];
        const recipient = recipients[rIdx];
        return {
          id: `gen-${globalIndex}`,
          type: 'response',
          instructionZh: '聽客人說明預算與送禮對象，用英文向他推薦商品',
          audioText: `${opener.en} I'm looking for a gift for ${recipient.en} under ${budget.num} dollars. What do you recommend?`,
          translationZh: `${opener.zh}我想找 ${budget.num} 美元以下、送給${recipient.zh}的禮物，你有推薦的嗎？`,
          listeningTipZh: `重點抓「under ${budget.num} dollars」（預算上限），再回答我們的熱銷商品。`,
          promptZh: `客人想買 $${budget.num} 以下送給「${recipient.zh}」的禮物，你會怎麼推銷？`,
          options: [
            { textEn: `This handmade mug is our bestseller and it's well under ${budget.num} dollars!`, meaningZh: `這款手工馬克杯是我們的熱銷品，價格也低於 ${budget.num} 美元！` },
            { textEn: 'Yes, the night market starts around five in the afternoon.', meaningZh: '是的，夜市大約下午五點開始營業。' },
            { textEn: 'I enjoy riding a bike by the river on sunny weekends.', meaningZh: '天氣好的週末我喜歡去河邊騎單車。' },
            { textEn: 'The weather forecast says it might rain tomorrow.', meaningZh: '氣象預報說今天晚上或明天可能會下雨。' },
          ],
          correctIndex: 0,
          replyBlankTemplate: `This item is our ___ and fits your budget!`,
          expectedBlankAnswer: 'bestseller',
          acceptedReplies: [
            'bestseller',
            'best seller',
            'popular',
            'favorite',
            `This handmade mug is our bestseller and it's well under ${budget.num} dollars!`,
            'I recommend this mug',
          ],
          highlightWords: [budget.num, 'recommend'],
        };
      },
    };
  })(),

  // 20. A2 Sales: Clothing sizes & trying on (6 x 12 x 6 = 432)
  (() => {
    const openers = [
      { en: 'Excuse me,', zh: '不好意思，' },
      { en: 'Hi there!', zh: '嗨，您好！' },
      { en: 'Hello,', zh: '您好，' },
      { en: 'Could you check for me?', zh: '可以幫我查一下嗎？' },
      { en: 'Sorry to ask,', zh: '不好意思請問一下，' },
      { en: 'Hey!', zh: '嘿！' },
    ];
    return {
      id: 'sales-a2-size',
      stageId: 'A2',
      topic: 'sales',
      exerciseType: 'response',
      titleZh: '服飾銷售：尺寸確認與試穿引導',
      count: openers.length * WEARABLES.length * SIZES.length,
      build: (localIndex, globalIndex): ResponseExercise => {
        const [oIdx, wIdx, sIdx] = decodeCoords(localIndex, [openers.length, WEARABLES.length, SIZES.length]);
        const opener = openers[oIdx];
        const item = WEARABLES[wIdx];
        const size = SIZES[sIdx];
        const sizePhrase = sIdx >= 4 ? size.en : `a ${size.en} size`;
        return {
          id: `gen-${globalIndex}`,
          type: 'response',
          instructionZh: '聽客人詢問尺寸與試穿需求，選出或填空店員回覆',
          audioText: `${opener.en} Do you have this ${item.en} in ${sizePhrase} to try on?`,
          translationZh: `${opener.zh}請問這件${item.zh}有${size.zh}可以試穿嗎？`,
          listeningTipZh: `注意聽衣物名稱 ${item.en} 與尺寸 ${size.en}，並引導客人去試衣間。`,
          promptZh: `客人想試穿「${size.zh}」的「${item.zh}」，你該怎麼回答？`,
          options: [
            { textEn: `Yes, let me grab ${sizePhrase} for you. The fitting room is right over there!`, meaningZh: `有的，我幫您拿尺寸。試衣間就在那邊！` },
            { textEn: 'It takes about fifteen minutes by MRT from here.', meaningZh: '從這裡搭捷運過去大約十五分鐘。' },
            { textEn: 'Have you tried mango shaved ice at the night market yet?', meaningZh: '你在夜市吃過芒果冰了嗎？' },
            { textEn: 'I work as a graphic designer in downtown Taipei.', meaningZh: '我在台北市區擔任平面設計師。' },
          ],
          correctIndex: 0,
          replyBlankTemplate: 'Yes! The ___ room is right over there.',
          expectedBlankAnswer: 'fitting',
          acceptedReplies: [
            'fitting',
            'changing',
            'dressing',
            `Yes, let me grab ${sizePhrase} for you. The fitting room is right over there!`,
            'Yes, right over there',
          ],
          highlightWords: [item.en, size.en, 'try on'],
        };
      },
    };
  })(),

  // 21. A2 Sales: Bundle deals & bargaining (6 x 16 x 6 = 576)
  (() => {
    const qtys = [
      { en: 'two', num: '2' },
      { en: 'three', num: '3' },
      { en: 'four', num: '4' },
      { en: 'five', num: '5' },
      { en: 'six', num: '6' },
      { en: 'ten', num: '10' },
    ];
    const discounts = [
      { en: 'a small discount', zh: '一點折扣' },
      { en: 'ten percent off', zh: '打九折' },
      { en: 'a better price', zh: '更優惠的價格' },
      { en: 'a bundle deal', zh: '組合優惠價' },
      { en: 'a free gift bag', zh: '免費禮品袋' },
      { en: 'free shipping', zh: '免運費' },
    ];
    return {
      id: 'sales-a2-discount',
      stageId: 'A2',
      topic: 'sales',
      exerciseType: 'response',
      titleZh: '多件優惠、殺價應對與促銷成交',
      count: qtys.length * 16 * discounts.length,
      build: (localIndex, globalIndex): ResponseExercise => {
        const [qIdx, pIdx, dIdx] = decodeCoords(localIndex, [qtys.length, 16, discounts.length]);
        const qty = qtys[qIdx];
        const product = PRODUCTS[pIdx];
        const disc = discounts[dIdx];
        return {
          id: `gen-${globalIndex}`,
          type: 'response',
          instructionZh: '聽外國客人詢問多件優惠，用英文給出有彈性的銷售回應',
          audioText: `If I buy ${qty.en} ${product.plural} today, can you give me ${disc.en}?`,
          translationZh: `如果我今天買 ${qty.num} 個${product.zh}，你可以給我${disc.zh}嗎？`,
          listeningTipZh: `「If I buy [數量]... can you give me...?」是常見議價句型，用正面優惠回應有助成交！`,
          promptZh: `客人買 ${qty.num} 個「${product.zh}」並問能不能給「${disc.zh}」，你會怎麼回應？`,
          options: [
            { textEn: `Sure! Since you are buying ${qty.en}, I can definitely give you ${disc.en}.`, meaningZh: `沒問題！既然您買 ${qty.num} 個，我一定給您${disc.zh}。` },
            { textEn: 'I went to Kyoto last fall and loved the temples.', meaningZh: '我去年秋天去了京都，超喜歡那裡的寺廟。' },
            { textEn: 'The weather is quite humid after five o’clock.', meaningZh: '五點過後天氣變得有點潮濕。' },
            { textEn: 'My sister is a pastry chef in Seattle.', meaningZh: '我姊姊在西雅圖當甜點師傅。' },
          ],
          correctIndex: 0,
          replyBlankTemplate: `Sure! Since you're buying ${qty.en}, I can give you a ___.`,
          expectedBlankAnswer: 'discount',
          acceptedReplies: [
            'discount',
            'deal',
            'gift',
            disc.en,
            `Sure! Since you are buying ${qty.en}, I can definitely give you ${disc.en}.`,
            'Sure, no problem',
          ],
          highlightWords: [qty.en, product.plural, disc.en],
        };
      },
    };
  })(),

  // 22. A2 Sales: Product Materials & Origin comprehension (16 x 6 x 6 = 576)
  (() => {
    const features = [
      { en: 'handmade in Taiwan', zh: '台灣手工製作' },
      { en: 'made from 100% organic cotton', zh: '100% 有機純棉製成' },
      { en: 'waterproof and lightweight', zh: '防水又輕量' },
      { en: 'sourced from local artisans', zh: '向台灣在地職人的採購作品' },
      { en: 'eco-friendly and reusable', zh: '環保且可重複使用' },
      { en: 'limited edition for this season', zh: '本季限量款' },
    ];
    const buyerTags = [
      { en: 'That feels super sturdy.', zh: '這個摸起來超扎實耐用的。' },
      { en: 'I love supporting local makers.', zh: '我很喜歡支持在地的創作者。' },
      { en: 'It looks great for travel.', zh: '這看起來很適合帶去旅行。' },
      { en: 'That would make an awesome souvenir.', zh: '這當伴手禮一定超棒。' },
      { en: 'Is it easy to pack in a suitcase?', zh: '這方便收進行李箱嗎？' },
      { en: 'No wonder the quality feels so nice.', zh: '難怪質感摸起來這麼好！' },
    ];
    return {
      id: 'sales-a2-material',
      stageId: 'A2',
      topic: 'sales',
      exerciseType: 'choice',
      titleZh: '聽懂商品特色、材質與產地對話',
      count: 16 * features.length * buyerTags.length,
      build: (localIndex, globalIndex): ChoiceExercise => {
        const [pIdx, fIdx, bIdx] = decodeCoords(localIndex, [16, features.length, buyerTags.length]);
        const product = PRODUCTS[pIdx];
        const feat = features[fIdx];
        const buyerTag = buyerTags[bIdx];
        const otherFeats = pickDistinct(features, fIdx, 3, globalIndex).map((f) => f.zh);
        return {
          id: `gen-${globalIndex}`,
          type: 'choice',
          instructionZh: '聆聽商品介紹對話，選出這項商品的核心特色',
          audioText: `This ${product.singular} is ${feat.en}. ${buyerTag.en}`,
          translationZh: `這款${product.zh}是${feat.zh}。${buyerTag.zh}`,
          listeningTipZh: `留意「is / made from ...」後面的材質與賣點描述。`,
          questionZh: `對話中提到這款${product.zh}有什麼特色？`,
          options: [feat.zh, ...otherFeats],
          correctIndex: 0,
          highlightWords: [product.singular, feat.en],
        };
      },
    };
  })(),

  // 23. A2 Sales: Shop Vocabulary Dictation (10 x 8 x 6 = 480)
  (() => {
    const shopTerms = [
      { word: 'receipt', zh: '收據', make: (p: string, q: string) => `${q} Here is your ${p} and your receipt.`, makeZh: (pZh: string, qZh: string) => `${qZh}這是您的${pZh}與收據。` },
      { word: 'discount', zh: '折扣', make: (p: string, q: string) => `${q} We have a weekend discount on this ${p}.`, makeZh: (pZh: string, qZh: string) => `${qZh}這款${pZh}我們目前有週末折扣優惠。` },
      { word: 'handmade', zh: '手工製作的', make: (p: string, q: string) => `${q} Every ${p} here is handmade locally.`, makeZh: (pZh: string, qZh: string) => `${qZh}這裡的每一個${pZh}都是在當地手工製作的。` },
      { word: 'exchange', zh: '換貨', make: (p: string, q: string) => `${q} You can exchange this ${p} within seven days.`, makeZh: (pZh: string, qZh: string) => `${qZh}七天內您都可以來更換這款${pZh}。` },
      { word: 'wrapping', zh: '包裝', make: (p: string, q: string) => `${q} Would you like free gift wrapping for the ${p}?`, makeZh: (pZh: string, qZh: string) => `${qZh}請問這個${pZh}需要免費禮物包裝嗎？` },
      { word: 'warranty', zh: '保固', make: (p: string, q: string) => `${q} This ${p} comes with a one-year warranty.`, makeZh: (pZh: string, qZh: string) => `${qZh}這款${pZh}附有一年的保固服務。` },
      { word: 'available', zh: '有現貨的', make: (p: string, q: string) => `${q} That ${p} is available in three colors.`, makeZh: (pZh: string, qZh: string) => `${qZh}那款${pZh}目前有三種顏色現貨。` },
      { word: 'subtotal', zh: '小計金額', make: (p: string, q: string) => `${q} Your subtotal for the ${p} is thirty dollars.`, makeZh: (pZh: string, qZh: string) => `${qZh}您購買這個${pZh}的小計金額是三十美元。` },
      { word: 'delivery', zh: '寄送／宅配', make: (p: string, q: string) => `${q} We offer fast hotel delivery for any ${p}.`, makeZh: (pZh: string, qZh: string) => `${qZh}購買任何${pZh}我們都提供快速飯店寄送服務。` },
      { word: 'refund', zh: '退款／退稅', make: (p: string, q: string) => `${q} Please show your passport for a tax refund on this ${p}.`, makeZh: (pZh: string, qZh: string) => `${qZh}購買這個${pZh}時請出示護照辦理退稅。` },
    ];
    const openers = [
      { en: 'Sure,', zh: '好的，' },
      { en: 'Of course,', zh: '當然，' },
      { en: 'Just so you know,', zh: '順帶跟您說一下，' },
      { en: 'By the way,', zh: '對了，' },
      { en: 'Good news,', zh: '告訴您一個好消息，' },
      { en: 'No problem,', zh: '沒問題，' },
    ];
    return {
      id: 'sales-a2-dict',
      stageId: 'A2',
      topic: 'sales',
      exerciseType: 'dictation',
      titleZh: '賣場成交高頻單字聽寫',
      count: shopTerms.length * 8 * openers.length,
      build: (localIndex, globalIndex): DictationExercise => {
        const [tIdx, pIdx, oIdx] = decodeCoords(localIndex, [shopTerms.length, 8, openers.length]);
        const term = shopTerms[tIdx];
        const product = PRODUCTS[pIdx];
        const opener = openers[oIdx];
        const audioText = term.make(product.singular, opener.en);
        const promptSentence = audioText.replace(new RegExp(`\\b${escapeRegExp(term.word)}\\b`, 'i'), '___');
        const distractors = pickDistinct(shopTerms, tIdx, 5, globalIndex).map((s) => s.word);
        return {
          id: `gen-${globalIndex}`,
          type: 'dictation',
          instructionZh: '聽銷售現場句子，選出或拼出關鍵商務單字',
          audioText,
          translationZh: term.makeZh(product.zh, opener.zh),
          listeningTipZh: `販售商品時一定要熟悉「${term.word}」（${term.zh}）的發音與拼法。`,
          promptSentence,
          expectedAnswer: term.word,
          wordBank: [term.word, ...distractors],
          highlightWords: [term.word],
        };
      },
    };
  })(),

  // 24. B1 Sales: Handling Objections & Concerns (6 x 12 x 6 = 432)
  (() => {
    const openers = [
      { en: 'I really like it, but', zh: '我真的很喜歡它，不過' },
      { en: 'Hmm,', zh: '嗯，' },
      { en: 'To be honest,', zh: '老實說，' },
      { en: 'My only concern is,', zh: '我唯一的顧慮是，' },
      { en: 'Wait—', zh: '等一下——' },
      { en: 'Quick check:', zh: '先確認一下：' },
    ];
    const concerns = [
      { en: 'is it fragile if I pack it in my suitcase?', zh: '放進行李箱會不會容易摔壞？', replyEn: 'Not at all! We wrap it securely in bubble wrap so it travels safely.', replyZh: '完全不會！我們會幫您用氣泡紙妥善包裝，托運也很安全。', blank: 'safely' },
      { en: 'is it slightly over my budget right now?', zh: '這比我現在的預算稍微高了一點？', replyEn: 'I understand! We have a compact version that is more affordable and just as nice.', replyZh: '我了解！我們還有一款小巧版本更實惠，質感一樣很棒。', blank: 'affordable' },
      { en: 'will the color fade after I wash it?', zh: '洗過之後顏色會不會褪色？', replyEn: 'No worries—it uses natural colorfast dye and stays bright after washing.', replyZh: '不用擔心，它採用定色染劑，洗完顏色依然亮麗。', blank: 'worries' },
      { en: 'is it heavy to carry on a flight?', zh: '帶上飛機提著會不會太重？', replyEn: 'Actually it weighs less than half a pound, so it is super light for travel!', replyZh: '其實它重量不到半磅，旅行攜帶非常輕便！', blank: 'light' },
      { en: 'what if my friend already owns something similar?', zh: '如果我朋友已經有類似的東西怎麼辦？', replyEn: 'No problem—you can swap it for any other style within fourteen days.', replyZh: '沒問題，十四天內都可以憑收據更換店內其他款式。', blank: 'swap' },
      { en: 'do you have a version without any logo?', zh: '你們有完全沒有印 Logo 的款式嗎？', replyEn: 'Yes, we carry a minimalist unbranded edition right over here.', replyZh: '有的，我們這邊剛好有極簡無印素面款。', blank: 'minimalist' },
      { en: 'does it take up much space in a carry-on?', zh: '這會不會很佔登機箱空間？', replyEn: 'Not at all—it folds flat in seconds and saves luggage space.', replyZh: '完全不會，幾秒鐘就能摺平收納，非常省空間。', blank: 'flat' },
      { en: 'is the leather genuine or synthetic?', zh: '這是真皮還是合成皮？', replyEn: 'It is 100% genuine vegetable-tanned leather that ages beautifully.', replyZh: '這是百分之百植鞣真皮，越用光澤會越漂亮。', blank: 'genuine' },
      { en: 'how long does the scent usually last?', zh: '這個香氣大概可以持續多久？', replyEn: 'Each candle burns cleanly for over forty hours with a gentle aroma.', replyZh: '每顆可以穩定燃燒超過四十小時，香氣溫和持久。', blank: 'hours' },
      { en: 'can I change the size if it does not fit my dad?', zh: '如果買回去爸爸穿不下，可以換尺寸嗎？', replyEn: 'Absolutely! Keep the tag on and we will gladly exchange sizes.', replyZh: '當然可以！只要吊牌未拆，我們都很樂意為您換尺寸。', blank: 'exchange' },
      { en: 'is it safe for hot beverages?', zh: '這個拿來裝熱飲安全嗎？', replyEn: 'Yes, it is heat-resistant and completely BPA-free.', replyZh: '是的，它耐高溫而且完全不含雙酚 A。', blank: 'safe' },
      { en: 'why is this one priced higher than the market stall?', zh: '為什麼這款比夜市賣的價格高一點？', replyEn: 'Great question! Every piece here is handmade in small batches with premium materials.', replyZh: '問得好！我們每一件都是用頂級材料小量手工精製的。', blank: 'handmade' },
    ];
    return {
      id: 'sales-b1-objection',
      stageId: 'B1',
      topic: 'sales',
      exerciseType: 'response',
      titleZh: '化解客人猶豫與商品疑慮（異議處理）',
      count: openers.length * concerns.length * 6,
      build: (localIndex, globalIndex): ResponseExercise => {
        const [oIdx, cIdx, pIdx] = decodeCoords(localIndex, [openers.length, concerns.length, 6]);
        const opener = openers[oIdx];
        const concern = concerns[cIdx];
        const product = PRODUCTS[pIdx];
        return {
          id: `gen-${globalIndex}`,
          type: 'response',
          instructionZh: '聽外國客人提出顧慮或疑問，選出最專業且能促成購買的回答',
          audioText: `${opener.en} about this ${product.singular}, ${concern.en}`,
          translationZh: `${opener.zh}關於這個${product.zh}，${concern.zh}`,
          listeningTipZh: '客人提問往往代表「有興趣但差臨門一腳」，聽懂疑慮後給予安心保證。',
          promptZh: `客人擔心「${concern.zh}」，身為賣家的你怎麼化解疑慮？`,
          options: [
            { textEn: concern.replyEn, meaningZh: concern.replyZh },
            { textEn: 'We went to a jazz lounge after work last Friday.', meaningZh: '我們上週五下班後去了爵士酒館。' },
            { textEn: 'Actually, I have been learning Spanish for two years.', meaningZh: '其實我已經學西班牙文兩年了。' },
            { textEn: 'You can find an ATM right next to the bakery.', meaningZh: '麵包店旁邊就有一台提款機。' },
          ],
          correctIndex: 0,
          replyBlankTemplate: `${concern.replyEn.split(' ').slice(0, -1).join(' ').replace(concern.blank, '___')}`,
          expectedBlankAnswer: concern.blank,
          acceptedReplies: [concern.blank, concern.replyEn],
          highlightWords: [product.singular, concern.blank],
        };
      },
    };
  })(),

  // 25. B1 Sales: Shipping, Packing & Flight travel (12 x 8 x 6 = 576)
  (() => {
    const packRequests = [
      { en: 'bubble-wrap it carefully for my flight', zh: '用氣泡紙小心包裝以便搭機' },
      { en: 'ship it directly to my hotel', zh: '直接寄送到我下榻的飯店' },
      { en: 'pack each piece separately as gifts', zh: '把每一件單獨包裝成禮物' },
      { en: 'send an international parcel', zh: '用國際包裹寄出' },
      { en: 'keep the original box sealed', zh: '保留原裝外盒不要拆封' },
      { en: 'put a fragile sticker on the bag', zh: '在袋子上貼易碎品貼紙' },
    ];
    return {
      id: 'sales-b1-shipping',
      stageId: 'B1',
      topic: 'sales',
      exerciseType: 'choice',
      titleZh: '聽懂包裝、託運與寄送要求',
      count: 12 * 8 * packRequests.length,
      build: (localIndex, globalIndex): ChoiceExercise => {
        const [pIdx, cIdx, rIdx] = decodeCoords(localIndex, [12, 8, packRequests.length]);
        const product = PRODUCTS[pIdx];
        const city = CITIES[cIdx];
        const req = packRequests[rIdx];
        const otherReqs = pickDistinct(packRequests, rIdx, 3, globalIndex).map((r) => r.zh);
        return {
          id: `gen-${globalIndex}`,
          type: 'choice',
          instructionZh: '聆聽外國買家的打包或物流需求，選出正確要求',
          audioText: `I'm flying back to ${city.en} tomorrow. Could you ${req.en} for this ${product.singular}?`,
          translationZh: `我明天要飛回${city.zh}了。可以幫這個${product.zh}${req.zh}嗎？`,
          listeningTipZh: `句尾「Could you ...」後面就是買家拜託你幫忙處理的包裝方式。`,
          questionZh: `客人希望你怎麼幫忙處理這件${product.zh}？`,
          options: [req.zh, ...otherReqs],
          correctIndex: 0,
          highlightWords: [city.en, product.singular],
        };
      },
    };
  })(),

  // 26. B1 Sales: Sales & Checkout Sentence Builder (6 x 8 x 10 = 480)
  (() => {
    const salesPatterns: { prefix: string[]; tails: { tokens: string[]; zh: string }[] }[] = [
      {
        prefix: ['Would', 'you', 'like', 'me', 'to', 'wrap'],
        tails: [
          { tokens: ['this', 'in', 'a', 'gift', 'bag'], zh: '需要我幫您把這個裝進禮品袋嗎？' },
          { tokens: ['these', 'two', 'mugs', 'for', 'travel'], zh: '需要我幫您把這兩個馬克杯打包以便攜帶搭機嗎？' },
          { tokens: ['your', 'items', 'with', 'bubble', 'wrap'], zh: '需要我用氣泡紙幫您把商品包起來嗎？' },
          { tokens: ['this', 'box', 'with', 'a', 'ribbon'], zh: '需要我幫這個盒子綁上緞帶包裝嗎？' },
          { tokens: ['each', 'item', 'in', 'tissue', 'paper'], zh: '需要我幫您把每件商品分別用包裝紙包好嗎？' },
          { tokens: ['that', 'for', 'your', 'carry', 'on'], zh: '需要我幫您把那個包好放進隨身登機行李嗎？' },
          { tokens: ['this', 'order', 'as', 'a', 'gift'], zh: '需要我幫這筆訂單做禮物包裝嗎？' },
          { tokens: ['these', 'bowls', 'extra', 'carefully', 'today'], zh: '需要我今天特別仔細地幫您包裝這些碗嗎？' },
        ],
      },
      {
        prefix: ['If', 'you', 'buy', 'two', 'today'],
        tails: [
          { tokens: ['you', 'get', 'ten', 'percent', 'off'], zh: '如果您今天買兩件，可以享有九折優惠。' },
          { tokens: ['we', 'include', 'a', 'free', 'bag'], zh: '如果您今天買兩件，我們會附贈一個免費提袋。' },
          { tokens: ['delivery', 'to', 'your', 'hotel', 'is', 'free'], zh: '如果您今天買兩件，免費幫您寄送到飯店。' },
          { tokens: ['each', 'one', 'costs', 'much', 'less'], zh: '如果您今天買兩件，平均每一件會划算很多。' },
          { tokens: ['you', 'save', 'five', 'dollars', 'total'], zh: '如果您今天買兩件，總共可以現省五美元。' },
          { tokens: ['we', 'throw', 'in', 'free', 'coasters'], zh: '如果您今天買兩件，我們多送您免費杯墊。' },
          { tokens: ['you', 'unlock', 'our', 'bundle', 'price'], zh: '如果您今天買兩件，就能享有組合優惠價。' },
          { tokens: ['we', 'offer', 'free', 'gift', 'boxes'], zh: '如果您今天買兩件，我們提供免費禮盒包裝。' },
        ],
      },
      {
        prefix: ['You', 'can', 'tap', 'your', 'credit', 'card'],
        tails: [
          { tokens: ['right', 'on', 'this', 'screen'], zh: '您可以直接在這個螢幕上感應刷信用卡。' },
          { tokens: ['at', 'the', 'front', 'counter'], zh: '您可以在前方櫃台感應刷信用卡付款。' },
          { tokens: ['right', 'here', 'to', 'pay'], zh: '您可以直接在這邊感應信用卡結帳。' },
          { tokens: ['or', 'use', 'Apple', 'Pay', 'instead'], zh: '您可以感應刷信用卡，或改用 Apple Pay 付款。' },
          { tokens: ['once', 'you', 'check', 'the', 'total'], zh: '確認總金額無誤後，就可以感應刷信用卡付款。' },
          { tokens: ['right', 'beside', 'the', 'receipt', 'printer'], zh: '您可以直接在收據印表機旁邊感應刷卡。' },
          { tokens: ['whenever', 'you', 'are', 'ready'], zh: '準備好的時候，隨時可以感應刷信用卡付款。' },
          { tokens: ['to', 'complete', 'your', 'order', 'fast'], zh: '您可以感應刷信用卡，快速完成這筆訂單。' },
        ],
      },
      {
        prefix: ['Every', 'single', 'piece', 'here', 'is'],
        tails: [
          { tokens: ['handmade', 'by', 'local', 'artists'], zh: '這裡的每一件作品都是由在地藝術家手工製作的。' },
          { tokens: ['crafted', 'right', 'here', 'in', 'Taiwan'], zh: '這裡的每一件商品都是就在台灣本地精製的。' },
          { tokens: ['made', 'from', 'organic', 'cotton'], zh: '這裡的每一件都採用有機純棉材質製成。' },
          { tokens: ['packed', 'fresh', 'every', 'morning'], zh: '這裡的每一份都是每天早上新鮮打包好的。' },
          { tokens: ['checked', 'carefully', 'before', 'shipping'], zh: '這裡的每一件在出貨前都會經過仔細品檢。' },
          { tokens: ['limited', 'to', 'this', 'season'], zh: '這裡的每一件都是本季限定發售款式。' },
          { tokens: ['lightweight', 'and', 'easy', 'to', 'carry'], zh: '這裡的每一件都很輕量且方便攜帶。' },
          { tokens: ['backed', 'by', 'our', 'store', 'warranty'], zh: '這裡的每一件商品都享有我們門市的保固服務。' },
        ],
      },
      {
        prefix: ['Let', 'me', 'know', 'if', 'you', 'want'],
        tails: [
          { tokens: ['to', 'try', 'a', 'different', 'size'], zh: '如果您想試試其他尺寸，請隨時告訴我。' },
          { tokens: ['to', 'see', 'more', 'color', 'options'], zh: '如果您想看更多顏色款式，歡迎隨時告訴我。' },
          { tokens: ['a', 'free', 'sample', 'to', 'taste'], zh: '如果您想免費試吃看看樣品，請隨時告訴我。' },
          { tokens: ['me', 'to', 'check', 'the', 'stock'], zh: '如果您需要我幫您查一下庫存，隨時跟我說。' },
          { tokens: ['an', 'English', 'menu', 'or', 'catalog'], zh: '如果您需要英文菜單或商品目錄，請告訴我。' },
          { tokens: ['a', 'tax', 'receipt', 'for', 'work'], zh: '如果您需要開立報帳用的收據，請隨時告訴我。' },
          { tokens: ['to', 'compare', 'both', 'models', 'sideways'], zh: '如果您想把兩款拿來對比看看，歡迎告訴我。' },
          { tokens: ['another', 'style', 'from', 'our', 'shelf'], zh: '如果您想看看架上的其他款式，隨時告訴我。' },
        ],
      },
      {
        prefix: ['Thank', 'you', 'so', 'much', 'for'],
        tails: [
          { tokens: ['visiting', 'our', 'shop', 'today'], zh: '非常感謝您今天光臨我們的小店！' },
          { tokens: ['supporting', 'our', 'local', 'brand'], zh: '非常感謝您支持我們的在地品牌！' },
          { tokens: ['shopping', 'with', 'us', 'tonight'], zh: '非常感謝您今晚在我們這裡購物！' },
          { tokens: ['picking', 'up', 'our', 'tea', 'gift'], zh: '非常感謝您選購我們的茶葉禮盒！' },
          { tokens: ['stopping', 'by', 'our', 'booth'], zh: '非常感謝您今天特地來我們的攤位逛逛！' },
          { tokens: ['choosing', 'our', 'handmade', 'goods'], zh: '非常感謝您挑選我們的手工商品！' },
          { tokens: ['ordering', 'with', 'us', 'today'], zh: '非常感謝您今天跟我們訂購！' },
          { tokens: ['checking', 'out', 'our', 'new', 'line'], zh: '非常感謝您來參觀我們的新系列商品！' },
        ],
      },
    ];
    const openers = [
      { en: 'Hi!', zh: '嗨！' },
      { en: 'Sure,', zh: '好的，' },
      { en: 'By the way,', zh: '對了，' },
      { en: 'Here you go—', zh: '給您參考——' },
      { en: 'Of course,', zh: '當然，' },
      { en: 'Just so you know,', zh: '順帶一提，' },
      { en: 'Great choice!', zh: '很棒的選擇！' },
      { en: 'Actually,', zh: '其實，' },
      { en: 'Look,', zh: '您看，' },
      { en: 'Welcome!', zh: '歡迎光臨！' },
    ];
    return {
      id: 'sales-b1-builder',
      stageId: 'B1',
      topic: 'sales',
      exerciseType: 'builder',
      titleZh: '銷售接待與結帳英語句型重組',
      count: salesPatterns.length * 8 * openers.length, // 6 x 8 x 10 = 480
      build: (localIndex, globalIndex): BuilderExercise => {
        const [pIdx, tIdx, oIdx] = decodeCoords(localIndex, [salesPatterns.length, 8, openers.length]);
        const pattern = salesPatterns[pIdx];
        const tail = pattern.tails[tIdx];
        const opener = openers[oIdx];
        const expectedTokens = [...pattern.prefix, ...tail.tokens];
        return {
          id: `gen-${globalIndex}`,
          type: 'builder',
          instructionZh: '聆聽店員實戰句子，依語序重組正確英文句（不含開頭打招呼詞）',
          audioText: `${opener.en} ${expectedTokens.join(' ')}.`,
          translationZh: `${opener.zh}${tail.zh}`,
          listeningTipZh: `先聽句首關鍵詞「${expectedTokens.slice(0, 3).join(' ')}」，再把商品與優惠條件往後接。`,
          expectedTokens,
          scrambledTokens: scrambleTokensDeterministic(expectedTokens, globalIndex + 7),
          highlightWords: expectedTokens.slice(0, 3),
        };
      },
    };
  })(),

  // 27. B2 Sales: Wholesale / Bulk / Custom Orders (6 x 12 x 6 = 432)
  (() => {
    const openers = [
      { en: 'Hello,', zh: '您好，' },
      { en: 'Hi! I manage purchasing,', zh: '您好，我負責採購業務，' },
      { en: 'Good afternoon,', zh: '午安，' },
      { en: 'Quick business inquiry—', zh: '想快速洽詢一筆採購——' },
      { en: 'Nice booth!', zh: '你們攤位很棒！' },
      { en: 'We love your brand.', zh: '我們非常喜歡你們的品牌。' },
    ];
    const venues = [
      { en: 'our boutique in Sydney', zh: '我們雪梨的選品店' },
      { en: 'our coffee shop in Seattle', zh: '我們西雅圖的咖啡館' },
      { en: 'our museum gift shop in London', zh: '我們倫敦的博物館禮品店' },
      { en: 'an upcoming corporate event', zh: '即將舉辦的企業活動' },
      { en: 'a weekend pop-up store in Tokyo', zh: '東京的週末快閃店' },
      { en: 'our online lifestyle store', zh: '我們的線上生活風格選物店' },
    ];
    return {
      id: 'sales-b2-wholesale',
      stageId: 'B2',
      topic: 'sales',
      exerciseType: 'response',
      titleZh: '大宗採購、批發報價與商業洽談',
      count: openers.length * 12 * venues.length,
      build: (localIndex, globalIndex): ResponseExercise => {
        const [oIdx, pIdx, vIdx] = decodeCoords(localIndex, [openers.length, 12, venues.length]);
        const opener = openers[oIdx];
        const product = PRODUCTS[pIdx];
        const venue = venues[vIdx];
        return {
          id: `gen-${globalIndex}`,
          type: 'response',
          instructionZh: '聽國外買手詢問批發與客製訂單，選出或填空專業回覆',
          audioText: `${opener.en} We'd like to stock fifty ${product.plural} for ${venue.en}. What is your wholesale price and lead time?`,
          translationZh: `${opener.zh}我們想為${venue.zh}採購 50 個${product.zh}。請問批發價與交期大約多久？`,
          listeningTipZh: '注意「wholesale price」（批發價）與「lead time」（前置／交貨時間）兩個關鍵商務詞。',
          promptZh: `國外買手想為「${venue.zh}」批發 50 個「${product.zh}」，你該怎麼回應最專業？`,
          options: [
            { textEn: 'We offer a 30% wholesale discount for 50+ units, and lead time is about two weeks.', meaningZh: '50 件以上我們提供七折批發價，交期大約兩週。' },
            { textEn: 'Have you tried braised pork rice near the main train station?', meaningZh: '你在火車站附近吃過滷肉飯了嗎？' },
            { textEn: 'The fitting room is currently being cleaned, please wait a moment.', meaningZh: '試衣間目前正在清潔，請稍等一下。' },
            { textEn: 'Yes, it feels quite chilly outside after sunset.', meaningZh: '是的，日落後外面變得有點微涼。' },
          ],
          correctIndex: 0,
          replyBlankTemplate: 'Our wholesale ___ is two weeks for fifty units.',
          expectedBlankAnswer: 'lead time',
          acceptedReplies: [
            'lead time',
            'delivery',
            'discount',
            'We offer a 30% wholesale discount for 50+ units, and lead time is about two weeks.',
            'Two weeks',
          ],
          highlightWords: ['wholesale', 'lead time', product.plural],
        };
      },
    };
  })(),

  // 28. B2 Sales: Return Policy & Warranty comprehension (10 x 8 x 6 = 480)
  (() => {
    const policies = [
      { en: 'full refund within 14 days with original receipt', zh: '憑原收據 14 天內全額退款' },
      { en: 'free size exchange as long as tags remain attached', zh: '只要吊牌未拆皆可免費換尺寸' },
      { en: 'one-year warranty covering manufacturing defects', zh: '針對製造瑕疵提供一年保固' },
      { en: 'store credit if the item was bought on clearance', zh: '特價清倉商品僅提供門市購物金退換' },
      { en: 'immediate free replacement if damaged in shipping', zh: '若運送過程損壞立即免費補寄新品' },
      { en: 'tax-free claim available at the airport counter', zh: '可於機場櫃台辦理退稅手續' },
      { en: 'complimentary repair service for leather stitching', zh: '皮革車線提供免費維修服務' },
      { en: 'thirty-day trial with no restocking fee', zh: '三十天鑑賞試用且免整新費' },
      { en: 'digital invoice sent straight to your email', zh: '電子發票直接寄送到您的信箱' },
      { en: 'express replacement shipped out within 24 hours', zh: '24 小時內快速寄出替換品' },
    ];
    const frames = [
      { en: 'Please remember that all purchases include a', zh: '請記得所有購買都包含' },
      { en: 'Our store policy provides a', zh: '我們的門市政策提供' },
      { en: 'With this receipt, customers qualify for a', zh: '憑這張收據，顧客符合享有' },
      { en: 'Just to reassure you, every order comes with a', zh: '請您放心，每筆訂單都享有' },
      { en: 'Before checking out, note that we guarantee a', zh: '結帳前跟您說明，我們保證提供' },
      { en: 'In case anything happens, you are covered by a', zh: '萬一有任何狀況，您都受到這項保障：' },
    ];
    return {
      id: 'sales-b2-warranty',
      stageId: 'B2',
      topic: 'sales',
      exerciseType: 'choice',
      titleZh: '售後服務、保固與退換貨條款理解',
      count: policies.length * 8 * frames.length,
      build: (localIndex, globalIndex): ChoiceExercise => {
        const [polIdx, pIdx, fIdx] = decodeCoords(localIndex, [policies.length, 8, frames.length]);
        const policy = policies[polIdx];
        const product = PRODUCTS[pIdx];
        const frame = frames[fIdx];
        const otherPols = pickDistinct(policies, polIdx, 3, globalIndex).map((p) => p.zh);
        return {
          id: `gen-${globalIndex}`,
          type: 'choice',
          instructionZh: '聆聽售後說明，選出對顧客提供的保障條款',
          audioText: `For this ${product.singular}, ${frame.en.toLowerCase()} ${policy.en}.`,
          translationZh: `針對這款${product.zh}，${frame.zh}「${policy.zh}」。`,
          listeningTipZh: '聽清天數、條件（with receipt / tags attached）與保障內容。',
          questionZh: `對話中提到的售後保障或條款是什麼？`,
          options: [policy.zh, ...otherPols],
          correctIndex: 0,
          highlightWords: [product.singular, 'refund', 'warranty', 'exchange'],
        };
      },
    };
  })(),

  // 29. B2 Sales: Comparing two product tiers (6 x 12 x 6 = 432)
  (() => {
    const openers = [
      { en: 'I see two options here.', zh: '我看這裡有兩種選擇。' },
      { en: 'Help me decide—', zh: '請幫我決定一下——' },
      { en: 'Quick comparison:', zh: '想快速比較一下：' },
      { en: 'Between these two,', zh: '在這兩款之間，' },
      { en: 'Wait,', zh: '等一下，' },
      { en: 'I cannot decide!', zh: '我實在選不出來！' },
    ];
    const pairs = [
      { a: 'standard canvas bag', b: 'waterproof waxed tote', zhA: '標準帆布款', zhB: '防水打蠟款', need: 'rainy commutes', needZh: '下雨天通勤', rec: 'The waterproof waxed tote handles heavy rain effortlessly and lasts for years.' },
      { a: 'classic ceramic mug', b: 'double-wall insulated tumbler', zhA: '經典陶瓷杯', zhB: '雙層真空保溫杯', need: 'keeping coffee hot on a road trip', needZh: '公路旅行保溫咖啡', rec: 'Go with the insulated tumbler—it keeps drinks hot for over eight hours.' },
      { a: 'compact travel pouch', b: 'expandable tech organizer', zhA: '輕巧旅行袋', zhB: '可擴充線材收納包', need: 'carrying chargers and cables neatly', needZh: '整齊收納充電器與線材', rec: 'The expandable organizer has padded dividers built specifically for cables.' },
      { a: 'loose-leaf tea tin', b: 'pre-packed tea bag box', zhA: '散裝茶葉罐', zhB: '獨立茶包禮盒', need: 'making tea easily at the office', needZh: '在辦公室快速泡茶', rec: 'The tea bag box is super convenient for office desks with zero cleanup.' },
      { a: 'lightweight windbreaker', b: 'fleece-lined rain jacket', zhA: '輕量防風外套', zhB: '刷毛防雨外套', need: 'cold mountain hikes', needZh: '高山寒冷健行', rec: 'You will love the fleece-lined jacket for chilly mountain trails.' },
      { a: 'pocket notebook', b: 'hardcover sketch journal', zhA: '隨身筆記本', zhB: '精裝素描本', need: 'watercolor journaling on vacation', needZh: '旅行水彩速寫', rec: 'Choose the hardcover journal—its thick paper handles watercolor without bleeding.' },
      { a: 'minimalist cardholder', b: 'zippered travel wallet', zhA: '極簡卡夾', zhB: '拉鍊旅行長夾', need: 'holding passports and foreign bills', needZh: '收納護照與外幣鈔票', rec: 'The zippered travel wallet fits both your passport and boarding passes securely.' },
      { a: 'scented soy candle', b: 'reed diffuser bottle', zhA: '大豆香氛蠟燭', zhB: '擴香瓶組', need: 'safe 24-hour scent around pets', needZh: '家有寵物全天安全擴香', rec: 'The reed diffuser gives steady fragrance all day with no open flame.' },
      { a: 'linen scarf', b: 'merino wool wrap', zhA: '亞麻圍巾', zhB: '美麗諾羊毛披肩', need: 'cold airplane cabins', needZh: '搭機冷氣保暖', rec: 'The merino wool wrap stays super warm and doubles as a travel blanket.' },
      { a: 'bamboo coaster set', b: 'marble drink coasters', zhA: '竹製杯墊組', zhB: '大理石杯墊組', need: 'packing light in checked luggage', needZh: '行李減重好攜帶', rec: 'Pick the bamboo set—it looks warm and weighs almost nothing in your bag.' },
      { a: 'single espresso blend', b: 'sampler coffee gift box', zhA: '單品濃縮豆', zhB: '綜合風味掛耳禮盒', need: 'giving a gift to a coffee beginner', needZh: '送給剛接觸咖啡的朋友', rec: 'The sampler box lets them try four distinct flavors with zero gear needed.' },
      { a: 'basic cotton cap', b: 'UV-blocking hiking hat', zhA: '基本棉質鴨舌帽', zhB: '抗UV登山帽', need: 'sunny coastal walks', needZh: '海邊豔陽步道健行', rec: 'The UV-blocking hat gives full sun protection and dries fast.' },
    ];
    const suffixes = [
      { en: 'Which one makes more sense?', zh: '選哪一個比較合理？' },
      { en: 'Which would you pick?', zh: '你會挑哪一個？' },
      { en: 'What is the better value?', zh: '哪個CP值比較高？' },
      { en: 'Which fits me better?', zh: '哪個比較適合我？' },
      { en: 'Which do customers prefer?', zh: '客人通常比較喜歡哪一款？' },
      { en: 'Any advice?', zh: '有什麼建議嗎？' },
    ];
    return {
      id: 'sales-b2-compare',
      stageId: 'B2',
      topic: 'sales',
      exerciseType: 'response',
      titleZh: '商品比較分析與精準推薦成交',
      count: openers.length * pairs.length * suffixes.length,
      build: (localIndex, globalIndex): ResponseExercise => {
        const [oIdx, pairIdx, sIdx] = decodeCoords(localIndex, [openers.length, pairs.length, suffixes.length]);
        const opener = openers[oIdx];
        const pair = pairs[pairIdx];
        const suffix = suffixes[sIdx];
        return {
          id: `gen-${globalIndex}`,
          type: 'response',
          instructionZh: '聽客人比較兩款商品並說出需求，選出或填空最佳推薦說法',
          audioText: `${opener.en} Should I get the ${pair.a} or the ${pair.b} for ${pair.need}? ${suffix.en}`,
          translationZh: `${opener.zh}針對「${pair.needZh}」，我該買${pair.zhA}還是${pair.zhB}？${suffix.zh}`,
          listeningTipZh: `先聽出顧客真正的使用情境「for ${pair.need}」（${pair.needZh}），就能精準推薦對的款式！`,
          promptZh: `客人為了「${pair.needZh}」在猶豫兩款商品，你怎麼幫他做決定？`,
          options: [
            { textEn: pair.rec, meaningZh: `依「${pair.needZh}」需求精準推薦最適合的款式。` },
            { textEn: 'The MRT runs until midnight from Sunday to Thursday.', meaningZh: '捷運週日至週四營業到午夜十二點。' },
            { textEn: 'I went hiking near Sun Moon Lake with my coworkers.', meaningZh: '我跟同事去日月潭附近健行了。' },
            { textEn: 'No worries, we will catch up over coffee next week.', meaningZh: '別擔心，我們下週再約喝咖啡敘舊。' },
          ],
          correctIndex: 0,
          replyBlankTemplate: `For ${pair.need}, I definitely ___ the ${pair.b}.`,
          expectedBlankAnswer: 'recommend',
          acceptedReplies: ['recommend', 'suggest', 'prefer', pair.rec],
          highlightWords: [pair.a, pair.b, pair.need],
        };
      },
    };
  })(),

  // 30. C1 Sales: High-level Negotiation & Upselling (6 x 12 x 6 = 432)
  (() => {
    const openers = [
      { en: 'Look,', zh: '聽我說，' },
      { en: 'I appreciate the pitch, and', zh: '我很欣賞你們的提案，而且' },
      { en: 'To be candid,', zh: '坦白講，' },
      { en: 'Here is our situation:', zh: '我們目前的情況是這樣：' },
      { en: 'Before we sign off,', zh: '在我們簽約定案前，' },
      { en: 'Honestly,', zh: '老實說，' },
    ];
    const pitches = [
      {
        en: 'if we commit to a quarterly restock, can you lock in last year’s unit pricing and include co-branded packaging?',
        zh: '如果我們承諾每季固定補貨，你們能鎖定去年的單價並附帶聯名包裝嗎？',
        replyEn: 'Yes! With a quarterly commitment, we can lock in that unit price and waive the custom packaging fee.',
        replyZh: '沒問題！只要簽訂每季補貨，我們就鎖定原單價並免除客製包裝費。',
        blank: 'lock in',
      },
      {
        en: 'the craftsmanship stands out, though shipping costs to Europe eat into our retail margin.',
        zh: '工藝確實很出色，但寄到歐洲的運費壓縮了我們的零售毛利。',
        replyEn: 'I hear you—if we consolidate pallets monthly, your per-unit freight cost drops by nearly 25%.',
        replyZh: '我理解，如果我們改採每月合併貨盤出貨，您的單件運費能降近 25%。',
        blank: 'margin',
      },
      {
        en: 'our VIP shoppers love limited editions—do you have an exclusive colorway we could debut first?',
        zh: '我們的 VIP 客群很愛限量款，你們有可以讓我們首發的獨家配色嗎？',
        replyEn: 'Actually, we can reserve our limited terracotta batch exclusively for your launch for 60 days.',
        replyZh: '其實我們可以把限量的磚紅批次保留給貴店獨家首發 60 天。',
        blank: 'exclusive',
      },
      {
        en: 'we want to test demand with a small trial batch before scaling up to five locations.',
        zh: '我們想先用小批試賣測試市場反應，再擴大到五間分店。',
        replyEn: 'That makes total sense—let’s start with a 30-unit pilot kit and guarantee priority restock once it sells through.',
        replyZh: '非常合理！我們可以先從 30 件試賣組開始，售罄後保證優先供貨。',
        blank: 'pilot',
      },
      {
        en: 'customers often hesitate at the higher price tag unless they hear the story behind the maker.',
        zh: '除非讓客人聽見職人的背後故事，否則他們常會對高單價猶豫。',
        replyEn: 'Great point! Every box includes an English story card and QR video showing our Taiwan workshop.',
        replyZh: '說得好！每個包裝都附有英文故事卡與台灣工坊影片 QR code，幫您提升說服力。',
        blank: 'story',
      },
      {
        en: 'can you bundle the complementary gift box so our checkout team can offer a ready-to-gift upgrade?',
        zh: '你們能把禮盒組搭售進來，讓結帳人員直接推薦加購送禮組合嗎？',
        replyEn: 'Absolutely! Adding the gift upgrade boosts your average ticket size by 18% with almost zero extra shelf space.',
        replyZh: '當然！加購禮盒組幾乎不佔陳列空間，還能幫您把客單價拉高 18%。',
        blank: 'bundle',
      },
      {
        en: 'we need consistent restocks ahead of the holiday rush in November—can your workshop guarantee capacity?',
        zh: '十一月節慶檔期前我們需要穩定補貨，你們工坊能保證產能嗎？',
        replyEn: 'Yes, if we confirm your forecast by September, we allocate dedicated production slots in advance.',
        replyZh: '可以，只要九月前確認預估量，我們就會預先保留專屬產能。',
        blank: 'capacity',
      },
      {
        en: 'how do you handle defective units if a small percentage arrives damaged after customs?',
        zh: '如果清關後有極少數商品破損，你們如何處理瑕疵品？',
        replyEn: 'Simply send a quick photo within seven days and we credit your next invoice or ship replacements free.',
        replyZh: '只要七天內拍照回傳，我們會直接在下期帳單折抵或免費補寄。',
        blank: 'credit',
      },
      {
        en: 'could your team run a brief training call so our staff knows how to pitch these features naturally?',
        zh: '你們團隊能安排一次簡短培訓，教我們店員怎麼自然介紹這些賣點嗎？',
        replyEn: 'We’d love to! Let’s schedule a 20-minute walkthrough plus a one-page cheat sheet for your floor team.',
        replyZh: '很樂意！我們可以安排 20 分鐘線上介紹，並附上一頁銷售重點小抄給門市夥伴。',
        blank: 'training',
      },
      {
        en: 'if we pay fifty percent upfront and the rest upon delivery, does that speed up production?',
        zh: '如果我們先付五成訂金、貨到付尾款，能加快生產排程嗎？',
        replyEn: 'Yes, a 50/50 split moves your order straight to our priority queue and shaves five days off delivery.',
        replyZh: '可以，五五分期付款能直接排入優先產線，交期縮短五天。',
        blank: 'priority',
      },
      {
        en: 'do your products already meet eco-labeling standards for European retail chains?',
        zh: '你們的產品已經符合歐洲連鎖通路的環保標章規範了嗎？',
        replyEn: 'Yes, our materials are fully certified recyclable, and we provide full compliance sheets with every shipment.',
        replyZh: '是的，材料皆具備可回收認證，每次出貨都會附上完整合規文件。',
        blank: 'certified',
      },
      {
        en: 'what kind of repeat purchase rate are your current retail partners seeing?',
        zh: '你們目前的零售夥伴看到的回購率大概如何？',
        replyEn: 'Most partners see a 40% reorder rate within three months, especially on our gift bundles.',
        replyZh: '多數合作店鋪在三個月內有約 40% 的回購率，特別是禮盒組合表現最好。',
        blank: 'reorder',
      },
    ];
    const contexts = [
      { en: 'for our Q4 launch', zh: '針對我們第四季的新品上市，' },
      { en: 'across our flagship stores', zh: '在我們各間旗艦店中，' },
      { en: 'starting next quarter', zh: '從下一季開始，' },
      { en: 'for the holiday season', zh: '為了即將到來的節慶檔期，' },
      { en: 'for our overseas catalog', zh: '配合我們的海外商品目錄，' },
      { en: 'if we partner long-term', zh: '如果我們進行長期合作，' },
    ];
    return {
      id: 'sales-c1-negotiate',
      stageId: 'C1',
      topic: 'sales',
      exerciseType: 'response',
      titleZh: '高階商業談判、加購與成交策略',
      count: openers.length * pitches.length * contexts.length,
      build: (localIndex, globalIndex): ResponseExercise => {
        const [oIdx, pIdx, cIdx] = decodeCoords(localIndex, [openers.length, pitches.length, contexts.length]);
        const opener = openers[oIdx];
        const pitch = pitches[pIdx];
        const ctx = contexts[cIdx];
        return {
          id: `gen-${globalIndex}`,
          type: 'response',
          instructionZh: '聽國外採購或高階客戶談條件，選出或填空雙贏的成交回應',
          audioText: `${opener.en} ${ctx.en}, ${pitch.en}`,
          translationZh: `${opener.zh}${ctx.zh}${pitch.zh}`,
          listeningTipZh: '高階銷售聽力重點在於聽出「對方的核心條件與顧慮」，再用具體數據或方案交換承諾。',
          promptZh: `面對客戶提出「${pitch.zh}」，你會怎麼專業談判成交？`,
          options: [
            { textEn: pitch.replyEn, meaningZh: pitch.replyZh },
            { textEn: 'We actually met at a night market in Tainan two years ago.', meaningZh: '其實我們兩年前在台南的夜市見過面。' },
            { textEn: 'Sorry, the convenience store across the street is out of iced coffee.', meaningZh: '抱歉，對面超商的冰咖啡賣完了。' },
            { textEn: 'Go straight for two blocks and the post office is on your left.', meaningZh: '直走兩個街口，郵局就在你的左邊。' },
          ],
          correctIndex: 0,
          replyBlankTemplate: `Yes! We can make that work—let me confirm the ___ details.`,
          expectedBlankAnswer: pitch.blank,
          acceptedReplies: [pitch.blank, 'yes', pitch.replyEn],
          highlightWords: [pitch.blank],
        };
      },
    };
  })(),

  // 31. C1 Sales: High-level Buyer Signals comprehension (8 x 10 x 6 = 480)
  (() => {
    const situations = [
      { en: 'At an international trade expo', zh: '在國際貿易展上，' },
      { en: 'During a boutique buyer walkthrough', zh: '在帶精品買手參觀導覽時，' },
      { en: 'Over a follow-up video call', zh: '在後續視訊會議中，' },
      { en: 'At our pop-up showroom downtown', zh: '在市區的快閃展間裡，' },
      { en: 'While reviewing seasonal samples', zh: '在檢視本季樣品時，' },
      { en: 'After testing our product demo', zh: '在試用完我們的產品展示後，' },
      { en: 'Before finalizing a retail contract', zh: '在敲定零售合約之前，' },
      { en: 'During an airport duty-free pitch', zh: '在機場免稅店提案期間，' },
    ];
    const signals = [
      { en: 'the buyer is ready to move forward once minimum order quantities are lowered', zh: '只要降低最低起訂量，買家就準備好下單成交' },
      { en: 'the customer values sustainable packaging more than a slight discount', zh: '客戶重視永續環保包裝勝過微幅折扣' },
      { en: 'the store wants faster turnaround ahead of peak tourist season', zh: '店家希望趕在觀光旺季前加快交貨速度' },
      { en: 'the client needs English point-of-sale display cards for staff', zh: '客戶需要英文櫃台展示卡來協助店員推銷' },
      { en: 'the buyer is comparing our artisan quality against mass-market imports', zh: '買家正在比較我們的手作質感與大量進口品的差異' },
      { en: 'the shopper wants a premium gift upgrade for a corporate VIP', zh: '買家想為企業貴賓升級成高質感禮盒版本' },
      { en: 'the distributor prefers quarterly consignment over upfront bulk', zh: '經銷商偏好每季寄售勝過一次大量買斷' },
      { en: 'the customer worries about fragile customs transit', zh: '客戶擔心跨國清關運送時的碰撞風險' },
      { en: 'the client loves the scent profile and asks for private-label options', zh: '客戶非常喜歡香氣配方，詢問貼牌客製的可能性' },
      { en: 'the shopper is testing whether after-sales support covers overseas buyers', zh: '買家正在確認售後服務是否涵蓋海外消費者' },
    ];
    const endings = [
      { en: 'with clear enthusiasm.', zh: '表現出相當明顯的熱情' },
      { en: 'while taking detailed notes.', zh: '同時詳細地記錄筆記' },
      { en: 'after inspecting the finish.', zh: '在仔細檢視表面作工之後' },
      { en: 'before exchanging business cards.', zh: '在交換名片之前' },
      { en: 'in a very collaborative tone.', zh: '語氣非常友善且具合作意願' },
      { en: 'while nodding along carefully.', zh: '一邊仔細聽一邊頻頻點頭' },
    ];
    return {
      id: 'sales-c1-closing',
      stageId: 'C1',
      topic: 'sales',
      exerciseType: 'choice',
      titleZh: '解讀高階買家成交訊號與談判重點',
      count: situations.length * signals.length * endings.length,
      build: (localIndex, globalIndex): ChoiceExercise => {
        const [sitIdx, sigIdx, eIdx] = decodeCoords(localIndex, [situations.length, signals.length, endings.length]);
        const sit = situations[sitIdx];
        const sig = signals[sigIdx];
        const end = endings[eIdx];
        const otherSigs = pickDistinct(signals, sigIdx, 3, globalIndex).map((s) => s.zh);
        return {
          id: `gen-${globalIndex}`,
          type: 'choice',
          instructionZh: '聆聽高階商務銷售情境，選出買家真正的成交關鍵',
          audioText: `${sit.en}, it became clear that ${sig.en}, ${end.en}`,
          translationZh: `${sit.zh}對方${end.zh}，且明顯看出「${sig.zh}」。`,
          listeningTipZh: '高階銷售聽力要能聽懂「買家的真正門檻或動機」，才能開出正確成交條件。',
          questionZh: `根據這段商務聽力，買家最關鍵的需求是什麼？`,
          options: [sig.zh, ...otherSigs],
          correctIndex: 0,
          highlightWords: ['buyer', 'customer', 'client'],
        };
      },
    };
  })(),

  // ==========================================================================
  // PART 3: EVERYDAY AMERICAN SLANG (8 Blocks = 3,024+ Slang Exercises)
  // ==========================================================================

  // 32. A1 Chat Slang: Casual American Reactions & Replies (6 x 6 x 10 = 360)
  (() => {
    const openers = [
      { en: 'Hey!', zh: '嘿！' },
      { en: 'Yo,', zh: '喲，' },
      { en: 'Wait,', zh: '等一下，' },
      { en: 'Oh man,', zh: '天啊，' },
      { en: 'Hey buddy,', zh: '嘿老兄，' },
      { en: 'Quick thing—', zh: '問一下喔——' },
    ];
    const moments = [
      {
        en: "what's up? Wanna hang out later?",
        zh: '最近怎樣？等一下想不想出來晃晃？',
        tip: "「What's up?」問近況，「hang out」是出來晃晃聚聚，美國人常回 I'm down!（算我一份）。",
        prompt: '美國朋友問你要不要等一下出來晃晃，怎麼回最道地？',
        replyEn: "Not much! Sure, I'm down—just hit me up.",
        replyZh: '沒忙啥！好啊算我一份——到時再密我。',
        blankTpl: "Not much! Sure, I'm ___!",
        blankAns: 'down',
        accepted: ['down', 'in', 'sure', "I'm down", "Not much! Sure, I'm down—just hit me up."],
        kw: "what's up",
      },
      {
        en: "my bad, I didn't mean to bump into you!",
        zh: '我的錯，我不是故意撞到你的！',
        tip: '「my bad」是美式口語的「抱歉我搞砸了／我的錯」，對方道謝或道歉常回 No worries!。',
        prompt: '對方跟你說「My bad!」，怎麼回最自然親切？',
        replyEn: "No worries at all! You're totally good.",
        replyZh: '完全沒事啦！別放在心上。',
        blankTpl: 'No ___ at all!',
        blankAns: 'worries',
        accepted: ['worries', 'problem', 'biggie', 'no worries', "No worries at all! You're totally good."],
        kw: 'my bad',
      },
      {
        en: 'thanks a ton for walking me here!',
        zh: '超感謝你一路帶我走來這裡！',
        tip: '「thanks a ton」＝非常感謝；美式熱情回法是 You bet!（哪裡／沒問題）或 Anytime!。',
        prompt: '朋友跟你超熱情道謝，怎麼用美式口語回覆「不客氣」？',
        replyEn: 'You bet! Anytime, just let me know.',
        replyZh: '小事一樁！隨時有需要再跟我說。',
        blankTpl: 'You ___! Anytime.',
        blankAns: 'bet',
        accepted: ['bet', 'you bet', 'welcome', 'no worries', 'You bet! Anytime, just let me know.'],
        kw: 'you bet',
      },
      {
        en: 'for real? This whole meal is only five bucks?',
        zh: '真的假的？這樣整份餐點只要五塊錢？',
        tip: '「for real」是「真的嗎／真的假的」，「bucks」在美國口語就是「塊錢（美元）」。',
        prompt: '外國朋友驚訝這餐只要五塊錢，怎麼接話最像美國朋友？',
        replyEn: 'Yup, totally legit and super tasty too!',
        replyZh: '對啊，貨真價實而且超級好吃！',
        blankTpl: 'Yup, totally ___ and super tasty!',
        blankAns: 'legit',
        accepted: ['legit', 'real', 'true', 'yes', 'Yup, totally legit and super tasty!'],
        kw: 'for real',
      },
      {
        en: 'heads up, this street stall only takes cash.',
        zh: '先提醒你一下，這攤位只收現金喔。',
        tip: '「heads up」＝事先提醒、先通知你一聲，超實用口語！',
        prompt: '朋友好心提醒你這攤只收現金，怎麼道地回應？',
        replyEn: 'Gotcha, good thing I grabbed some cash earlier!',
        replyZh: '收到，幸好我剛才有先領現金！',
        blankTpl: '___, good thing I have some cash!',
        blankAns: 'Gotcha',
        accepted: ['gotcha', 'thanks', 'cool', 'got it', 'Gotcha, good thing I grabbed some cash earlier!'],
        kw: 'heads up',
      },
      {
        en: "I'm wiped out, so I'm gonna crash early tonight.",
        zh: '我累翻了，所以今晚打算早點倒頭就睡。',
        tip: '「wiped out」＝累癱了；「gonna」＝going to；「crash」在口語裡指「倒頭大睡」。',
        prompt: '朋友說他累癱要早點睡了，怎麼體貼接話？',
        replyEn: 'Sounds good, take it easy and get some rest!',
        replyZh: '好啊，別太累，好好休息！',
        blankTpl: 'Sounds good, take it ___ and rest up!',
        blankAns: 'easy',
        accepted: ['easy', 'chill', 'good', 'Sounds good, take it easy and get some rest!'],
        kw: 'crash',
      },
    ];
    const places = [
      { en: 'by the night market', zh: '在夜市旁邊，' },
      { en: 'outside the coffee shop', zh: '在咖啡店外面，' },
      { en: 'near the subway exit', zh: '在捷運出口附近，' },
      { en: 'downtown this afternoon', zh: '今天下午在市區，' },
      { en: 'after grabbing lunch', zh: '吃完午餐後，' },
      { en: 'right before sunset', zh: '日落前夕，' },
      { en: 'over by the riverside park', zh: '在河濱公園那邊，' },
      { en: 'while walking back', zh: '走回去的路上，' },
      { en: 'at the food court', zh: '在美食街裡，' },
      { en: 'before heading home', zh: '在回家之前，' },
    ];
    return {
      id: 'chat-a1-slang-greet',
      stageId: 'A1',
      topic: 'chat',
      exerciseType: 'response',
      titleZh: '美式日常俚語：隨性招呼與口語接話',
      count: openers.length * moments.length * places.length,
      build: (localIndex, globalIndex): ResponseExercise => {
        const [oIdx, mIdx, pIdx] = decodeCoords(localIndex, [openers.length, moments.length, places.length]);
        const opener = openers[oIdx];
        const m = moments[mIdx];
        const p = places[pIdx];
        return {
          id: `gen-${globalIndex}`,
          type: 'response',
          instructionZh: '聽美國人日常隨性聊天，選出或填空最地道的美式口語回答',
          audioText: `${opener.en} ${m.en}`,
          translationZh: `${p.zh}${opener.zh}${m.zh}`,
          listeningTipZh: m.tip,
          promptZh: m.prompt,
          options: [
            { textEn: m.replyEn, meaningZh: m.replyZh },
            { textEn: 'We provide a one-year warranty on every handmade bowl.', meaningZh: '每個手工碗我們都提供一年保固。' },
            { textEn: 'Please proceed to gate B12 with your boarding pass.', meaningZh: '請攜帶登機證前往 B12 登機門。' },
            { textEn: 'The wholesale price drops when you order fifty units.', meaningZh: '訂購五十件時批發價格會調降。' },
          ],
          correctIndex: 0,
          replyBlankTemplate: m.blankTpl,
          expectedBlankAnswer: m.blankAns,
          acceptedReplies: m.accepted,
          highlightWords: [m.kw],
        };
      },
    };
  })(),

  // 33. A2 Chat Slang: Everyday American Idioms Meaning (8 x 8 x 6 = 384)
  (() => {
    const idioms = [
      { en: 'grab a bite before the movie', zh: '在看電影前隨便吃點東西填飽肚子', key: 'grab a bite' },
      { en: 'take a rain check on dinner tonight', zh: '今晚的晚餐先改天再約', key: 'rain check' },
      { en: 'crash right after getting back to the hotel', zh: '一回到飯店就累到倒頭大睡', key: 'crash' },
      { en: 'chill out at a cozy coffee shop', zh: '在舒服的咖啡廳放空休息', key: 'chill out' },
      { en: 'catch up over iced tea this afternoon', zh: '今天下午邊喝冰茶邊敘舊聊近況', key: 'catch up' },
      { en: 'grab some hot soup that really hits the spot', zh: '喝碗熱湯吃起來超級對味滿足', key: 'hits the spot' },
      { en: 'check out that cool indie bookstore', zh: '去逛逛看看那間很酷的獨立書店', key: 'check out' },
      { en: 'play it by ear depending on the weather', zh: '到時候再看天氣情況做決定', key: 'play it by ear' },
    ];
    const subjects = [
      { en: "Honestly, I'm too beat to cook, so let's", zh: '老實說我累翻了不想煮，我們乾脆' },
      { en: "Hey, if you're free later, wanna", zh: '嘿，如果你等一下有空，想不想' },
      { en: 'After walking downtown all day, I just want to', zh: '在市區走了一整天，我只想' },
      { en: "No pressure, buddy—let's just", zh: '別有壓力啦朋友——我們就' },
      { en: 'Wait, before heading back, why not', zh: '等一下，在回去之前何不' },
      { en: "To be real with you, I'd love to", zh: '跟你說真的，我超想要' },
      { en: 'Once the rain clears up, maybe we can', zh: '等雨停了之後，也許我們可以' },
      { en: "Dude, I'm totally down to", zh: '老兄，我超樂意一起去' },
    ];
    const intros = [
      { en: 'Yo!', zh: '喲！' },
      { en: 'Listen,', zh: '跟你說，' },
      { en: 'Hey there,', zh: '嘿，' },
      { en: 'By the way,', zh: '對了，' },
      { en: 'Oh hey,', zh: '喔嘿，' },
      { en: 'So,', zh: '總之，' },
    ];
    return {
      id: 'chat-a2-slang-vibe',
      stageId: 'A2',
      topic: 'chat',
      exerciseType: 'choice',
      titleZh: '美式生活俚語聽懂外國朋友真正意思',
      count: idioms.length * subjects.length * intros.length,
      build: (localIndex, globalIndex): ChoiceExercise => {
        const [iIdx, sIdx, inIdx] = decodeCoords(localIndex, [idioms.length, subjects.length, intros.length]);
        const idiom = idioms[iIdx];
        const sub = subjects[sIdx];
        const intro = intros[inIdx];
        const otherZh = pickDistinct(idioms, iIdx, 3, globalIndex).map((x) => x.zh);
        return {
          id: `gen-${globalIndex}`,
          type: 'choice',
          instructionZh: '聽美國人聊天的常用俚語，選出說話者真正的意思',
          audioText: `${intro.en} ${sub.en} ${idiom.en}.`,
          translationZh: `${intro.zh}${sub.zh}${idiom.zh}。`,
          listeningTipZh: `核心美式俚語是「${idiom.key}」，不要照字面直翻，要聽出生活習慣的語意。`,
          questionZh: `說話者用「${idiom.key}」想表達什麼？`,
          options: [idiom.zh, ...otherZh],
          correctIndex: 0,
          highlightWords: [idiom.key],
        };
      },
    };
  })(),

  // 34. B1 Chat Slang: Catching Slang Keywords Dictation (8 x 8 x 6 = 384)
  (() => {
    const slangTerms = [
      { word: 'vibe', zh: '氛圍／調性', make: (s: string) => `This tiny coffee alley has such a chill vibe ${s}.`, makeZh: (sZh: string) => `${sZh}這條小咖啡巷的氛圍超級放鬆舒服。` },
      { word: 'legit', zh: '超道地／真心讚', make: (s: string) => `That beef noodle spot is legit amazing ${s}.`, makeZh: (sZh: string) => `${sZh}那間牛肉麵店真心好吃到爆。` },
      { word: 'bucks', zh: '塊錢（美元）', make: (s: string) => `I scored these concert tickets for twenty bucks ${s}.`, makeZh: (sZh: string) => `${sZh}我才花二十塊錢就買到這些演唱會門票。` },
      { word: 'beat', zh: '累癱了', make: (s: string) => `After hiking up the trail, I was completely beat ${s}.`, makeZh: (sZh: string) => `${sZh}爬完步道之後，我整個人徹底累癱了。` },
      { word: 'hang', zh: '出來晃／聚聚', make: (s: string) => `Feel free to swing by and hang with us ${s}.`, makeZh: (sZh: string) => `${sZh}有空隨時過來跟我們一起聚聚晃晃。` },
      { word: 'chill', zh: '放鬆隨和的', make: (s: string) => `Everyone at the meetup was super chill and friendly ${s}.`, makeZh: (sZh: string) => `${sZh}聚會上的每個人都超級隨和又友善。` },
      { word: 'sweet', zh: '超棒／太讚了', make: (s: string) => `Wait, free refills all afternoon? That is pretty sweet ${s}.`, makeZh: (sZh: string) => `${sZh}等一下，整個下午免費續杯？那也太讚了吧。` },
      { word: 'ditch', zh: '翹掉／放鴿子爽約', make: (s: string) => `Let us ditch work early and hit the night market ${s}.`, makeZh: (sZh: string) => `${sZh}我們早點溜班去逛夜市吧。` },
    ];
    const scenes = [
      { en: 'tonight', zh: '今晚' },
      { en: 'this weekend', zh: '這週末' },
      { en: 'last Friday', zh: '上週五' },
      { en: 'after work', zh: '下班後' },
      { en: 'in Taipei', zh: '在台北' },
      { en: 'downtown', zh: '在市區' },
      { en: 'on Saturday', zh: '週六時' },
      { en: 'yesterday', zh: '昨天' },
    ];
    const openers = [
      { en: 'Man,', zh: '老兄，' },
      { en: 'Honestly,', zh: '老實說，' },
      { en: 'Dude,', zh: '兄弟，' },
      { en: 'You know,', zh: '你知道嗎，' },
      { en: 'Seriously,', zh: '說真的，' },
      { en: 'Hey,', zh: '嘿，' },
    ];
    return {
      id: 'chat-b1-slang-dict',
      stageId: 'B1',
      topic: 'chat',
      exerciseType: 'dictation',
      titleZh: '美式口語俚語聽寫辨識',
      count: slangTerms.length * scenes.length * openers.length,
      build: (localIndex, globalIndex): DictationExercise => {
        const [tIdx, sIdx, oIdx] = decodeCoords(localIndex, [slangTerms.length, scenes.length, openers.length]);
        const term = slangTerms[tIdx];
        const scene = scenes[sIdx];
        const opener = openers[oIdx];
        const audioText = `${opener.en} ${term.make(scene.en)}`;
        const promptSentence = audioText.replace(new RegExp(`\\b${escapeRegExp(term.word)}\\b`, 'i'), '___');
        const distractors = pickDistinct(slangTerms, tIdx, 5, globalIndex).map((x) => x.word);
        return {
          id: `gen-${globalIndex}`,
          type: 'dictation',
          instructionZh: '仔細聽美國朋友的道地口語，選出或拼出漏掉的俚語單字',
          audioText,
          translationZh: `${opener.zh}${term.makeZh(scene.zh)}`,
          listeningTipZh: `美式口語「${term.word}」（${term.zh}）在日常聊天出現頻率極高，聽清前後語境就能馬上反應。`,
          promptSentence,
          expectedAnswer: term.word,
          wordBank: [term.word, ...distractors],
          highlightWords: [term.word],
        };
      },
    };
  })(),

  // 35. B2 Chat Slang: Deep Conversation & Hangout Idioms (10 x 6 x 6 = 360)
  (() => {
    const situations = [
      {
        q: "Hit me up on IG when you land—we'll shoot the breeze over coffee!",
        qZh: '你降落時在 IG 密我——我們邊喝咖啡邊隨意哈啦敘舊！',
        reply: "For sure! I'll shoot you a text as soon as I grab my bags.",
        replyZh: '沒問題！我一拿到行李就傳訊息給你。',
        blank: "For sure! I'll shoot you a ___ when I land.",
        ans: 'text',
        acc: ['text', 'message', 'dm', 'hit you up', "For sure! I'll shoot you a text as soon as I grab my bags."],
        kw: 'shoot the breeze',
      },
      {
        q: "Out of the blue, my old roommate flew into town—wanna join us tonight?",
        qZh: '超突然的，我以前室友飛來這座城市了——今晚要不要一起來？',
        reply: "No way, count me in! I'd love to catch up with you guys.",
        replyZh: '真的假的，算我一份！我超想跟你們聊聊敘舊。',
        blank: "No way, ___ me in!",
        ans: 'count',
        acc: ['count', 'im down', "I'm down", "No way, count me in! I'd love to catch up with you guys."],
        kw: 'out of the blue',
      },
      {
        q: "I've been binge-watching that mystery show all weekend—low-key obsessed!",
        qZh: '我整個週末都在狂追那部懸疑影集——老實說有點迷上了！',
        reply: 'Same here! Zero spoilers please, I just started season two.',
        replyZh: '我也是！拜託別爆雷，我剛開始看第二季。',
        blank: 'Same here! Zero ___ please!',
        ans: 'spoilers',
        acc: ['spoilers', 'spoiler', 'same', 'Same here! Zero spoilers please, I just started season two.'],
        kw: 'binge-watching',
      },
      {
        q: "Look, I'm totally wiped out after hiking. Mind if we call it a night?",
        qZh: '聽著，爬完山我徹底累趴了。今晚先散會回去休息好嗎？',
        reply: 'Not at all! Go crash and we will touch base tomorrow.',
        replyZh: '完全不介意！快回去睡吧，明天我們再聯繫。',
        blank: 'Go crash and we will touch ___ tomorrow.',
        ans: 'base',
        acc: ['base', 'touch base', 'not at all', 'Not at all! Go crash and we will touch base tomorrow.'],
        kw: 'call it a night',
      },
      {
        q: "My bad for ghosting your text yesterday—my phone literally died downtown!",
        qZh: '抱歉昨天已讀不回搞失蹤——我手機在市區真的完全沒電了！',
        reply: "Haha no sweat! I figured your battery gave out.",
        replyZh: '哈哈小事啦！我猜就是你手機沒電了。',
        blank: 'Haha no ___! All good.',
        ans: 'sweat',
        acc: ['sweat', 'worries', 'problem', 'Haha no sweat! I figured your battery gave out.'],
        kw: 'no sweat',
      },
      {
        q: "Put your wallet away—dinner tonight is totally on me!",
        qZh: '把錢包收起來——今晚的晚餐算我請客！',
        reply: "Are you for real? Thanks a million, next round's on me then!",
        replyZh: '真的假的？太感謝你了，那下一攤換我請！',
        blank: "Thanks a million, next ___'s on me!",
        ans: 'round',
        acc: ['round', 'coffee', 'meal', "Are you for real? Thanks a million, next round's on me then!"],
        kw: 'on me',
      },
      {
        q: "I'm kinda on the fence about driving up to Jiufen tomorrow—traffic might be nuts.",
        qZh: '我明天有點猶豫要不要開車上九份——交通可能會塞爆。',
        reply: "Good call—let's play it by ear or just hop on the train instead.",
        replyZh: '想得對——我們看情況再說，或乾脆改搭火車去就好。',
        blank: "Good call—let's play it by ___!",
        ans: 'ear',
        acc: ['ear', 'play it by ear', "Good call—let's play it by ear or just hop on the train instead."],
        kw: 'play it by ear',
      },
      {
        q: "Wait, spill the tea—how did the blind date turn out last night?",
        qZh: '等一下，快從實招來——昨晚相親到底結果怎麼樣？',
        reply: 'Actually, we really hit it off and talked until the café closed!',
        replyZh: '其實我們超級投緣，聊到咖啡店關門才走！',
        blank: 'Actually, we really ___ it off!',
        ans: 'hit',
        acc: ['hit', 'hit it off', 'Actually, we really hit it off and talked until the café closed!'],
        kw: 'hit it off',
      },
      {
        q: "Before I head back to Seattle, let's definitely touch base one more time.",
        qZh: '在我飛回西雅圖之前，我們一定要再碰頭聊一次。',
        reply: "For sure! Shoot me a message whenever you're free this week.",
        replyZh: '一定的！這週你有空隨時傳訊息給我。',
        blank: "For sure! ___ me a message anytime.",
        ans: 'Shoot',
        acc: ['shoot', 'send', 'drop', "For sure! Shoot me a message anytime."],
        kw: 'touch base',
      },
      {
        q: "Whoa, that mango shaved ice totally hit the spot in this crazy heat!",
        qZh: '哇，這麼熱的天氣來一碗芒果冰簡直爽到心坎裡！',
        reply: 'Right?! Told you it was legit—wait till you try their oolong tea.',
        replyZh: '對吧！就跟你說這家超道地——等你喝喝看他們家烏龍茶更驚豔。',
        blank: 'Right?! Told you it was ___!',
        ans: 'legit',
        acc: ['legit', 'awesome', 'amazing', 'Right?! Told you it was legit—wait till you try their oolong tea.'],
        kw: 'hit the spot',
      },
    ];
    const intros = [
      { en: 'Hey,', zh: '嘿，' },
      { en: 'Yo,', zh: '喲，' },
      { en: 'Listen,', zh: '跟你說，' },
      { en: 'So,', zh: '對了，' },
      { en: 'Honestly,', zh: '老實講，' },
      { en: 'Dude,', zh: '老兄，' },
    ];
    const tags = [
      { en: 'Just thought you should know.', zh: '只是想跟你說一聲。' },
      { en: 'What do you think?', zh: '你覺得咧？' },
      { en: 'Let me know!', zh: '跟我說一聲喔！' },
      { en: 'Sounds pretty fun, right?', zh: '聽起來滿好玩的對吧？' },
      { en: 'No pressure either way.', zh: '不管怎樣都別有壓力。' },
      { en: 'You up for it?', zh: '你有興趣嗎？' },
    ];
    return {
      id: 'chat-b2-slang-idioms',
      stageId: 'B2',
      topic: 'chat',
      exerciseType: 'response',
      titleZh: '美式社交高頻俚語實戰對話',
      count: situations.length * intros.length * tags.length,
      build: (localIndex, globalIndex): ResponseExercise => {
        const [sIdx, iIdx, tIdx] = decodeCoords(localIndex, [situations.length, intros.length, tags.length]);
        const sit = situations[sIdx];
        const intro = intros[iIdx];
        const tag = tags[tIdx];
        return {
          id: `gen-${globalIndex}`,
          type: 'response',
          instructionZh: '聽美國朋友滿口地道俚語的對話，選出或填空最接得上話的回應',
          audioText: `${intro.en} ${sit.q} ${tag.en}`,
          translationZh: `${intro.zh}${sit.qZh}${tag.zh}`,
          listeningTipZh: `這題的核心美式口語是「${sit.kw}」，記住它就能聽懂美國年輕人與上班族聊天！`,
          promptZh: `對方說了「${sit.qZh}」，你會怎麼接話最自然？`,
          options: [
            { textEn: sit.reply, meaningZh: sit.replyZh },
            { textEn: 'Our factory allocates dedicated production slots for Q4.', meaningZh: '我們工廠會為第四季保留專屬產線。' },
            { textEn: 'You can exchange these shoes within two weeks with receipt.', meaningZh: '憑收據兩週內都可以更換這雙鞋。' },
            { textEn: 'Turn left at the corner and walk past the pharmacy.', meaningZh: '在轉角左轉然後走過藥局。' },
          ],
          correctIndex: 0,
          replyBlankTemplate: sit.blank,
          expectedBlankAnswer: sit.ans,
          acceptedReplies: sit.acc,
          highlightWords: [sit.kw],
        };
      },
    };
  })(),

  // 36. A1 Sales Slang: Casual Shoppers & Browsing (6 x 12 x 5 = 360)
  (() => {
    const situations = [
      {
        buyer: (p: string) => `Thanks for asking, I'm just browsing these ${p} for now!`,
        buyerZh: (pZh: string) => `謝謝詢問，這批${pZh}我先隨便逛逛看看就好！`,
        reply: () => "All good! Take your time and holler if anything catches your eye.",
        replyZh: '完全沒問題！慢慢逛，看到有興趣的隨時喊我一聲。',
        blank: 'All good! Take your ___ and holler if you need me.',
        ans: 'time',
        acc: ['time', 'no worries', "All good! Take your time and holler if anything catches your eye."],
        kw: 'just browsing',
      },
      {
        buyer: (p: string) => `Wait, this ${p} is only ten bucks? What a total steal!`,
        buyerZh: (pZh: string) => `等一下，這個${pZh}才十塊錢？也太划算了吧！`,
        reply: () => "You bet! It's one of our crowd favorites—grab one before they're gone!",
        replyZh: '可不是嗎！這是我們的人氣王，賣完就沒囉！',
        blank: "You ___! It's one of our favorites.",
        ans: 'bet',
        acc: ['bet', 'you bet', "You bet! It's one of our crowd favorites—grab one before they're gone!"],
        kw: 'steal',
      },
      {
        buyer: (p: string) => `Hey, I'll take this ${p}. Can you break a fifty?`,
        buyerZh: (pZh: string) => `嘿，我要買這個${pZh}。請問五十元大鈔找得開嗎？`,
        reply: () => 'No sweat! Let me break that fifty and grab your change right now.',
        replyZh: '沒問題！我馬上幫您找開五十元。',
        blank: 'No ___! Let me break that fifty for you.',
        ans: 'sweat',
        acc: ['sweat', 'problem', 'worries', 'No sweat! Let me break that fifty and grab your change right now.'],
        kw: 'break a fifty',
      },
      {
        buyer: (p: string) => `Oh sweet, keep the change—love this ${p}!`,
        buyerZh: (pZh: string) => `喔太棒了，零錢不用找了——超喜歡這個${pZh}！`,
        reply: () => 'Aww, thanks a bunch! Appreciate you supporting our shop!',
        replyZh: '哇，太感謝您了！非常謝謝您支持我們的小店！',
        blank: 'Thanks a ___! Enjoy your item!',
        ans: 'bunch',
        acc: ['bunch', 'ton', 'lot', 'Aww, thanks a bunch! Appreciate you supporting our shop!'],
        kw: 'keep the change',
      },
      {
        buyer: (p: string) => `Mind if I snap a quick pic of this ${p} for my friend?`,
        buyerZh: (pZh: string) => `介意我拍一張這個${pZh}的照片傳給朋友看嗎？`,
        reply: () => 'Go right ahead! Feel free to tag us if you post it!',
        replyZh: '完全沒問題，拍吧！有發動態也歡迎標記我們！',
        blank: 'Go right ___! No problem at all.',
        ans: 'ahead',
        acc: ['ahead', 'go ahead', 'Go right ahead! Feel free to tag us if you post it!'],
        kw: 'snap a quick pic',
      },
      {
        buyer: (p: string) => `Heads up, I'm flying tonight—is this ${p} good for carry-on?`,
        buyerZh: (pZh: string) => `先說一下，我今晚要搭飛機——這個${pZh}適合帶上登機行李嗎？`,
        reply: () => "For sure! It's super lightweight and fits right in your backpack.",
        replyZh: '絕對可以！它超輕巧，直接塞進背包就能帶上機。',
        blank: "For ___! It fits right in your carry-on.",
        ans: 'sure',
        acc: ['sure', 'for sure', 'yes', "For sure! It's super lightweight and fits right in your backpack."],
        kw: 'for sure',
      },
    ];
    const openers = [
      { en: 'Hey there!', zh: '嗨你好！' },
      { en: 'Excuse me,', zh: '不好意思，' },
      { en: 'Quick question—', zh: '快速問一下——' },
      { en: 'Hi!', zh: '嗨！' },
      { en: 'Oh,', zh: '喔，' },
    ];
    return {
      id: 'sales-a1-slang-browse',
      stageId: 'A1',
      topic: 'sales',
      exerciseType: 'response',
      titleZh: '美式賣場俚語：招呼逛街客人與找錢互動',
      count: situations.length * 12 * openers.length,
      build: (localIndex, globalIndex): ResponseExercise => {
        const [sIdx, pIdx, oIdx] = decodeCoords(localIndex, [situations.length, 12, openers.length]);
        const sit = situations[sIdx];
        const product = PRODUCTS[pIdx];
        const opener = openers[oIdx];
        const noun = sIdx === 0 ? product.plural : product.singular;
        return {
          id: `gen-${globalIndex}`,
          type: 'response',
          instructionZh: '聽外國買家逛店時的自然口語，站在賣家角度選出最親切的回答',
          audioText: `${opener.en} ${sit.buyer(noun)}`,
          translationZh: `${opener.zh}${sit.buyerZh(product.zh)}`,
          listeningTipZh: `客人常講 just browsing（先逛逛）、bucks（塊錢）、steal（超划算）、break a bill（找開大鈔），聽懂就能自然互動。`,
          promptZh: `面對客人對「${product.zh}」的這句口語反應，身為賣家的你怎麼回最道地？`,
          options: [
            { textEn: sit.reply(), meaningZh: sit.replyZh },
            { textEn: 'Please proceed to gate B12 with your passport.', meaningZh: '請攜帶護照前往 B12 登機門。' },
            { textEn: 'Honestly, we just shot the breeze at a quiet café.', meaningZh: '老實說，我們只是在安靜咖啡廳閒聊而已。' },
            { textEn: 'The MRT stops running at midnight on weekdays.', meaningZh: '捷運平日晚上十二點停駛。' },
          ],
          correctIndex: 0,
          replyBlankTemplate: sit.blank,
          expectedBlankAnswer: sit.ans,
          acceptedReplies: sit.acc,
          highlightWords: [sit.kw, noun],
        };
      },
    };
  })(),

  // 37. A2 Sales Slang: Bargaining, Deals & Throwing In Freebies (6 x 12 x 6 = 432)
  (() => {
    const pitches = [
      {
        q: (p: string) => `These ${p} look awesome, though fifty bucks is kinda pricey. Can you cut me a deal?`,
        qZh: (pZh: string) => `這些${pZh}看起來超讚，不過五十塊有點小貴。能算我便宜點嗎？`,
        r: () => "Tell you what—grab two and I'll hook you up with 15% off!",
        rZh: '這樣好了——帶兩個我直接給你八五折優惠！',
        blank: "Grab two and I'll ___ you up with a discount!",
        ans: 'hook',
        acc: ['hook', 'hook you up', "Tell you what—grab two and I'll hook you up with 15% off!"],
        kw: 'cut me a deal',
      },
      {
        q: (p: string) => `If I snag three ${p} for gifts, can you throw in a freebie?`,
        qZh: (pZh: string) => `如果我帶三個${pZh}送禮，可以多送個小贈品嗎？`,
        r: () => "You bet! Grab three and I'll throw in a free keychain on the house.",
        rZh: '沒問題！帶三個我就免費招待你一個鑰匙圈。',
        blank: "Grab three and I'll ___ in a free keychain!",
        ans: 'throw',
        acc: ['throw', 'throw in', 'on the house', "You bet! Grab three and I'll throw in a free keychain on the house."],
        kw: 'throw in',
      },
      {
        q: (p: string) => `Are these ${p} legit handmade or just cheap tourist stuff?`,
        qZh: (pZh: string) => `這些${pZh}是正港手工做的，還是隨便賣觀光客的批發貨？`,
        r: () => '100% legit! Every piece is made right here in Taiwan—serious bang for your buck.',
        rZh: '百分之百真材實料！每件都在台灣本地製作，買到絕對物超所值。',
        blank: '100% ___! Serious bang for your buck.',
        ans: 'legit',
        acc: ['legit', 'handmade', '100% legit! Every piece is made right here in Taiwan—serious bang for your buck.'],
        kw: 'bang for your buck',
      },
      {
        q: (p: string) => `Whoa, why are only two ${p} left on the shelf?`,
        qZh: (pZh: string) => `哇，架上怎麼只剩下兩個${pZh}了？`,
        r: () => "They've been flying off the shelves all week! Better snag one before they sell out.",
        rZh: '這週賣到翻掉！建議您趁還沒賣光趕快收一個。',
        blank: "They've been ___ off the shelves all week!",
        ans: 'flying',
        acc: ['flying', 'flying off the shelves', "They've been flying off the shelves all week! Better snag one before they sell out."],
        kw: 'flying off the shelves',
      },
      {
        q: (p: string) => `Wait, is that gift box extra for this ${p}?`,
        qZh: (pZh: string) => `等一下，這個${pZh}的禮盒是要另外加錢嗎？`,
        r: () => "Nope, it's on the house today! Makes wrapping a breeze.",
        rZh: '不用喔，今天算店家免費招待！送禮超方便。',
        blank: "Nope, it's on the ___ today!",
        ans: 'house',
        acc: ['house', 'on the house', 'free', "Nope, it's on the house today! Makes wrapping a breeze."],
        kw: 'on the house',
      },
      {
        q: (p: string) => `I really dig this ${p}, mind holding it behind the counter for twenty minutes?`,
        qZh: (pZh: string) => `我超愛這個${pZh}，方便先幫我放櫃台後面保留二十分鐘嗎？`,
        r: () => 'No worries at all! I will stash it right here with your name on it.',
        rZh: '完全沒問題！我馬上寫上您的大名幫您留好。',
        blank: 'No ___ at all! I will hold it right here.',
        ans: 'worries',
        acc: ['worries', 'problem', 'sweat', 'No worries at all! I will stash it right here with your name on it.'],
        kw: 'dig',
      },
    ];
    const openers = [
      { en: 'Hey,', zh: '嘿，' },
      { en: 'Man,', zh: '老兄，' },
      { en: 'Quick check—', zh: '先問一下——' },
      { en: 'Honestly,', zh: '老實說，' },
      { en: 'Wait,', zh: '等一下，' },
      { en: 'Look,', zh: '你看，' },
    ];
    return {
      id: 'sales-a2-slang-deal',
      stageId: 'A2',
      topic: 'sales',
      exerciseType: 'response',
      titleZh: '美式殺價俚語與「加碼促銷」成交法',
      count: pitches.length * 12 * openers.length,
      build: (localIndex, globalIndex): ResponseExercise => {
        const [piIdx, prIdx, oIdx] = decodeCoords(localIndex, [pitches.length, 12, openers.length]);
        const p = pitches[piIdx];
        const product = PRODUCTS[prIdx];
        const opener = openers[oIdx];
        const noun = piIdx <= 3 ? product.plural : product.singular;
        return {
          id: `gen-${globalIndex}`,
          type: 'response',
          instructionZh: '聽外國客人用道地俚語殺價或問優惠，選出能促成成交的賣家回覆',
          audioText: `${opener.en} ${p.q(noun)}`,
          translationZh: `${opener.zh}${p.qZh(product.zh)}`,
          listeningTipZh: `遇到客人講「${p.kw}」，用美式銷售口語 hook you up / throw in / on the house 接招最拉近距離！`,
          promptZh: `客人跟你聊「${product.zh}」並問優惠，你怎麼用口語推進成交？`,
          options: [
            { textEn: p.r(), meaningZh: p.rZh },
            { textEn: 'We should take a rain check on hiking this Sunday.', meaningZh: '這週日去健行我們還是改天再約吧。' },
            { textEn: 'My old college friend texted me out of the blue.', meaningZh: '我的大學老友突然無預警傳訊息給我。' },
            { textEn: 'Did you check the weather forecast for tomorrow?', meaningZh: '你有看明天的氣象預報嗎？' },
          ],
          correctIndex: 0,
          replyBlankTemplate: p.blank,
          expectedBlankAnswer: p.ans,
          acceptedReplies: p.acc,
          highlightWords: [p.kw, noun],
        };
      },
    };
  })(),

  // 38. B1 Sales Slang: Retail Slang Dictation (8 x 8 x 6 = 384)
  (() => {
    const terms = [
      { word: 'steal', zh: '超划算撿便宜', make: (p: string, o: string) => `${o} Getting this ${p} for twelve bucks is a steal.`, makeZh: (pZh: string, oZh: string) => `${oZh}花十二塊買到這個${pZh}簡直賺翻了。` },
      { word: 'bucks', zh: '塊錢（美元）', make: (p: string, o: string) => `${o} Take both and I will drop it by ten bucks.`, makeZh: (pZh: string, oZh: string) => `${oZh}兩個一起帶的話，針對這款${pZh}我直接幫您折十塊。` },
      { word: 'pricey', zh: '偏貴的', make: (p: string, o: string) => `${o} It sounds pricey, yet this ${p} lasts for years.`, makeZh: (pZh: string, oZh: string) => `${oZh}聽起來好像偏貴，但這款${pZh}可以用好幾年。` },
      { word: 'freebie', zh: '免費小贈品', make: (p: string, o: string) => `${o} Every ${p} order today comes with a freebie.`, makeZh: (pZh: string, oZh: string) => `${oZh}今天買任何${pZh}訂單都有附送免費小贈品。` },
      { word: 'browsing', zh: '隨意逛逛', make: (p: string, o: string) => `${o} No rush if you are just browsing this ${p}.`, makeZh: (pZh: string, oZh: string) => `${oZh}如果這款${pZh}您只是先逛逛看看，完全沒關係。` },
      { word: 'snag', zh: '搶先入手／買下', make: (p: string, o: string) => `${o} Better snag that ${p} before it sells out.`, makeZh: (pZh: string, oZh: string) => `${oZh}趁這款${pZh}還沒賣光前趕快入手吧。` },
      { word: 'house', zh: '算店家請的（on the house）', make: (p: string, o: string) => `${o} Gift wrapping for this ${p} is on the house.`, makeZh: (pZh: string, oZh: string) => `${oZh}這個${pZh}的禮品包裝算我們免費招待的。` },
      { word: 'deal', zh: '划算交易／優惠價', make: (p: string, o: string) => `${o} Grab two and I can cut you a sweet deal on the ${p}.`, makeZh: (pZh: string, oZh: string) => `${oZh}買兩個的話，這組${pZh}我可以算您一個超甜優惠價。` },
    ];
    const openers = [
      { en: 'Hey,', zh: '嘿，' },
      { en: 'Actually,', zh: '其實，' },
      { en: 'Listen,', zh: '您聽我說，' },
      { en: 'Trust me,', zh: '相信我，' },
      { en: 'Honestly,', zh: '老實說，' },
      { en: 'Look,', zh: '您看，' },
    ];
    return {
      id: 'sales-b1-slang-dict',
      stageId: 'B1',
      topic: 'sales',
      exerciseType: 'dictation',
      titleZh: '美式商業與市集銷售俚語聽寫',
      count: terms.length * 8 * openers.length,
      build: (localIndex, globalIndex): DictationExercise => {
        const [tIdx, pIdx, oIdx] = decodeCoords(localIndex, [terms.length, 8, openers.length]);
        const term = terms[tIdx];
        const product = PRODUCTS[pIdx];
        const opener = openers[oIdx];
        const audioText = term.make(product.singular, opener.en);
        const promptSentence = audioText.replace(new RegExp(`\\b${escapeRegExp(term.word)}\\b`, 'i'), '___');
        const distractors = pickDistinct(terms, tIdx, 5, globalIndex).map((x) => x.word);
        return {
          id: `gen-${globalIndex}`,
          type: 'dictation',
          instructionZh: '聽道地銷售口語句子，選出或拼出關鍵俚語單字',
          audioText,
          translationZh: term.makeZh(product.zh, opener.zh),
          listeningTipZh: `口語單字「${term.word}」（${term.zh}）是賣東西跟外國客人拉近距離的利器。`,
          promptSentence,
          expectedAnswer: term.word,
          wordBank: [term.word, ...distractors],
          highlightWords: [term.word],
        };
      },
    };
  })(),

  // 39. C1 Sales Slang: High-Stakes Idiomatic Closing (10 x 6 x 6 = 360)
  (() => {
    const pitches = [
      {
        q: "Let's cut to the chase—what's your ballpark figure if we order 300 units?",
        qZh: '我們直接切入重點——如果下三百件，大概報價多少？',
        r: "At 300 units, it's a total no-brainer—we drop unit price by 30% and cover freight.",
        rZh: '三百件完全不用猶豫——單價降三成而且運費我們全包。',
        blank: "At 300 units, it's a total ___!",
        ans: 'no-brainer',
        acc: ['no-brainer', 'no brainer', "At 300 units, it's a total no-brainer—we drop unit price by 30% and cover freight."],
        kw: 'cut to the chase',
      },
      {
        q: "Don't beat around the bush—can your workshop actually hit our launch deadline?",
        qZh: '別拐彎抹角了——你們工坊到底能不能趕上我們的上市期限？',
        r: "Bottom line, yes—lock in the deposit this week and we guarantee on-time delivery.",
        rZh: '講白了，沒問題——這週付訂就保證準時交貨。',
        blank: '___ line, yes—we guarantee on-time delivery.',
        ans: 'Bottom',
        acc: ['bottom', 'bottom line', 'yes', "Bottom line, yes—lock in the deposit this week and we guarantee on-time delivery."],
        kw: 'beat around the bush',
      },
      {
        q: "We love the sample, though we're still on the fence before pulling the trigger.",
        qZh: '我們很喜歡樣品，但正式拍板下單前還有一點猶豫。',
        r: "Let me sweeten the deal—we'll throw in English retail display cards on the house.",
        rZh: '讓我再加碼——我們免費招待全套英文櫃台展示卡給您。',
        blank: 'Let me ___ the deal with free display cards.',
        ans: 'sweeten',
        acc: ['sweeten', 'sweeten the deal', "Let me sweeten the deal—we'll throw in English retail display cards on the house."],
        kw: 'pulling the trigger',
      },
      {
        q: "Having eco-certified packaging could be a total game changer for our European chain.",
        qZh: '具備環保認證的包裝，對我們歐洲連鎖通路會是翻盤級的賣點。',
        r: 'Exactly—our recyclable gift box helps your team crush Q4 sales without cutting corners.',
        rZh: '沒錯——我們的可回收禮盒完全不偷工減料，幫貴團隊第四季衝破銷售目標。',
        blank: 'Our packaging helps your team ___ Q4 sales!',
        ans: 'crush',
        acc: ['crush', 'win', 'boost', 'Exactly—our recyclable gift box helps your team crush Q4 sales without cutting corners.'],
        kw: 'game changer',
      },
      {
        q: "Can we touch base next Tuesday once I pitch this ballpark quote to my partners?",
        qZh: '等我把這份粗估報價提案給合夥人後，下週二再跟你碰頭確認好嗎？',
        r: "Sounds like a win-win—I'll hold priority stock slots until Tuesday afternoon.",
        rZh: '聽起來雙贏——我幫您把優先庫存名額留到週二下午。',
        blank: 'Sounds like a ___-win! I will hold the stock.',
        ans: 'win',
        acc: ['win', 'win-win', "Sounds like a win-win—I'll hold priority stock slots until Tuesday afternoon."],
        kw: 'touch base',
      },
      {
        q: "Why did your Taiwan mugs start flying off the shelves in Seattle last quarter?",
        qZh: '為什麼你們台灣馬克杯上季在西雅圖突然賣到翻掉？',
        r: 'Zero fluff—customers saw the artisan glaze in person and word of mouth blew up.',
        rZh: '不誇張，客人親眼看到職人的釉色質感，口碑就這樣傳開了。',
        blank: 'Word of mouth ___ up right away!',
        ans: 'blew',
        acc: ['blew', 'blew up', 'Zero fluff—customers saw the artisan glaze in person and word of mouth blew up.'],
        kw: 'flying off the shelves',
      },
      {
        q: "Give me the ballpark margin on the holiday gift set—no sugarcoating!",
        qZh: '給我節慶禮盒的大概毛利數字——別包裝美化，實話實說！',
        r: 'Straight up, retailers clear a solid 55% margin even with free shipping promos.',
        rZh: '坦白說，就算做免運活動，零售端依然能穩賺五成五毛利。',
        blank: '___ up, retailers clear a 55% margin!',
        ans: 'Straight',
        acc: ['straight', 'straight up', 'Straight up, retailers clear a solid 55% margin even with free shipping promos.'],
        kw: 'ballpark',
      },
      {
        q: "If we pull the trigger on exclusivity, do you promise not to sell to competitors nearby?",
        qZh: '如果我們拍板簽獨家，你們保證不會賣給附近的競爭對手嗎？',
        r: 'Hands down—you get strict zip-code exclusivity for twelve months.',
        rZh: '毫無疑問——您將享有整整十二個月的同區嚴格獨家經銷權。',
        blank: '___ down—you get full exclusivity for a year.',
        ans: 'Hands',
        acc: ['hands', 'hands down', 'Hands down—you get strict zip-code exclusivity for twelve months.'],
        kw: 'pull the trigger',
      },
      {
        q: "Look, shipping costs are eating us alive—got any wiggle room on unit pricing?",
        qZh: '聽著，運費快把我們吃垮了——單價還有沒有彈性調整空間？',
        r: 'We hear you—bundle forty units per crate and we chop unit freight nearly in half.',
        rZh: '我們理解——每箱裝滿四十件，我們直接幫您把單件運費砍半。',
        blank: 'We ___ unit freight nearly in half!',
        ans: 'chop',
        acc: ['chop', 'cut', 'drop', 'We hear you—bundle forty units per crate and we chop unit freight nearly in half.'],
        kw: 'wiggle room',
      },
      {
        q: "Circle back with your ops lead and let's seal the deal before the trade show wraps up.",
        qZh: '你跟營運主管確認好，我們在貿易展結束前就敲定簽約吧。',
        r: "You've got yourself a deal! I'll shoot over the final agreement tonight.",
        rZh: '成交！我今晚就把最終合約寄過去給您。',
        blank: "You've got yourself a ___!",
        ans: 'deal',
        acc: ['deal', "You've got yourself a deal! I'll shoot over the final agreement tonight."],
        kw: 'seal the deal',
      },
    ];
    const openers = [
      { en: 'Look,', zh: '聽我說，' },
      { en: 'Real talk—', zh: '說真的——' },
      { en: 'Honestly,', zh: '老實講，' },
      { en: 'Between us,', zh: '我們私下說，' },
      { en: 'Hey,', zh: '嘿，' },
      { en: 'Quick note:', zh: '快速跟你說：' },
    ];
    const contexts = [
      { en: 'for our Q4 launch.', zh: '針對我們第四季上市計畫。' },
      { en: 'ahead of the holiday rush.', zh: '趕在節慶搶購潮之前。' },
      { en: 'for our flagship boutiques.', zh: '給我們幾間旗艦選品店。' },
      { en: 'before Friday afternoon.', zh: '在週五下午之前。' },
      { en: 'across our online stores.', zh: '涵蓋我們線上商店通路。' },
      { en: 'if we partner long-term.', zh: '如果我們長期合作的話。' },
    ];
    return {
      id: 'sales-c1-slang-close',
      stageId: 'C1',
      topic: 'sales',
      exerciseType: 'response',
      titleZh: '美式商業談判俚語與高階成交接招',
      count: pitches.length * openers.length * contexts.length,
      build: (localIndex, globalIndex): ResponseExercise => {
        const [pIdx, oIdx, cIdx] = decodeCoords(localIndex, [pitches.length, openers.length, contexts.length]);
        const pitch = pitches[pIdx];
        const opener = openers[oIdx];
        const ctx = contexts[cIdx];
        return {
          id: `gen-${globalIndex}`,
          type: 'response',
          instructionZh: '聽美國買家用直白道地的商業俚語談條件，選出或填空高段位成交回答',
          audioText: `${opener.en} ${pitch.q} (${ctx.en.replace('.', '')})`,
          translationZh: `${opener.zh}${pitch.qZh}（${ctx.zh.replace('。', '')}）`,
          listeningTipZh: `留意美國商業俚語「${pitch.kw}」，用乾脆俐落的承諾配合讓步就能拿下大單！`,
          promptZh: `面對買手提出「${pitch.qZh}」，你怎麼順勢接招成交？`,
          options: [
            { textEn: pitch.r, meaningZh: pitch.rZh },
            { textEn: 'Honestly, we just crashed early after grabbing ramen.', meaningZh: '老實說，我們吃完拉麵後很早就睡了。' },
            { textEn: 'Turn left at the corner and walk past the bookstore.', meaningZh: '在轉角左轉然後走過那間書店。' },
            { textEn: 'The subway station is right across from the post office.', meaningZh: '地鐵站就在郵局正對面。' },
          ],
          correctIndex: 0,
          replyBlankTemplate: pitch.blank,
          expectedBlankAnswer: pitch.ans,
          acceptedReplies: pitch.acc,
          highlightWords: [pitch.kw],
        };
      },
    };
  })(),
];

// Assign contiguous global indices across all blocks
let runningStart = 0;
export const GENERATED_BLOCKS: TemplateBlock[] = rawBlocks.map((block) => {
  const withStart: TemplateBlock = {
    ...block,
    startIndex: runningStart,
  };
  runningStart += block.count;
  return withStart;
});

export const TOTAL_GENERATED_QUESTIONS = runningStart;

export function getBlockForGlobalIndex(globalIndex: number): TemplateBlock | null {
  if (!Number.isInteger(globalIndex) || globalIndex < 0 || globalIndex >= TOTAL_GENERATED_QUESTIONS) {
    return null;
  }
  let low = 0;
  let high = GENERATED_BLOCKS.length - 1;
  while (low <= high) {
    const mid = (low + high) >> 1;
    const block = GENERATED_BLOCKS[mid];
    if (globalIndex < block.startIndex) {
      high = mid - 1;
    } else if (globalIndex >= block.startIndex + block.count) {
      low = mid + 1;
    } else {
      return block;
    }
  }
  return null;
}

export function getGeneratedExerciseByIndex(globalIndex: number): {
  exercise: Exercise;
  block: TemplateBlock;
} | null {
  const block = getBlockForGlobalIndex(globalIndex);
  if (!block) return null;
  const localIndex = globalIndex - block.startIndex;
  return {
    exercise: block.build(localIndex, globalIndex),
    block,
  };
}
