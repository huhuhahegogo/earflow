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

export type InfiniteTopic = Exclude<ConversationTopic, 'all'>;

/**
 * Deterministic 32-bit PRNG (Mulberry32) so any seed produces an identical
 * exercise on demand — enabling Mistake Review lookup (`findExerciseById`)
 * without storing generated exercises in localStorage.
 */
function createSeededRng(seed: number): () => number {
  let state = (seed >>> 0) || 1;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Bijective 32-bit mixer so sequential cursors (0, 1, 2...) jump across the entire combinatorial space. */
export function mixInfiniteSeed(cursor: number, salt = 0): number {
  let x = (Math.imul(cursor + 1, 0x9e3779b1) ^ Math.imul(salt + 17, 0x85ebca6b)) >>> 0;
  x = Math.imul(x ^ (x >>> 16), 0x7feb352d) >>> 0;
  x = Math.imul(x ^ (x >>> 15), 0x846ca68b) >>> 0;
  return ((x ^ (x >>> 16)) >>> 0) || 1;
}

function pick<T>(list: readonly T[], rng: () => number): T {
  return list[Math.floor(rng() * list.length)];
}

function pickManyDistinct<T>(
  list: readonly T[],
  exclude: T,
  count: number,
  rng: () => number
): T[] {
  const pool = list.filter((item) => item !== exclude);
  const out: T[] = [];
  const used = new Set<number>();
  while (out.length < count && used.size < pool.length) {
    const idx = Math.floor(rng() * pool.length);
    if (!used.has(idx)) {
      used.add(idx);
      out.push(pool[idx]);
    }
  }
  return out;
}

function scrambleDeterministic(tokens: readonly string[], rng: () => number): string[] {
  const copy = [...tokens];
  if (copy.length <= 1) return copy;
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  if (copy.join(' ') === tokens.join(' ')) {
    [copy[0], copy[copy.length - 1]] = [copy[copy.length - 1], copy[0]];
  }
  return copy;
}

function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

// ============================================================================
// Rich Compositional Building Blocks (Multi-Layer Combinatorial Space > 10^12)
// ============================================================================

const CASUAL_OPENERS = [
  { en: 'Hey,', zh: '嘿，' },
  { en: 'Quick question—', zh: '快速問一下——' },
  { en: 'By the way,', zh: '對了，' },
  { en: 'Honestly,', zh: '老實說，' },
  { en: 'You know what,', zh: '你知道嗎，' },
  { en: 'Before we head out,', zh: '在我們出門之前，' },
  { en: 'Just so you know,', zh: '先跟你說一聲，' },
  { en: 'Funny enough,', zh: '說來也巧，' },
  { en: 'Wait a second—', zh: '等一下——' },
  { en: 'Now that you mention it,', zh: '既然你提到了，' },
  { en: 'Actually,', zh: '其實，' },
  { en: 'Guess what—', zh: '你猜怎麼著——' },
] as const;

const SALES_OPENERS = [
  { en: 'Hi there!', zh: '哈囉您好！' },
  { en: 'Welcome in!', zh: '歡迎光臨！' },
  { en: 'Good afternoon!', zh: '午安！' },
  { en: 'Excuse me,', zh: '不好意思，' },
  { en: 'Quick question for you—', zh: '想快速請教您——' },
  { en: 'Thanks for stopping by!', zh: '謝謝您進來逛逛！' },
  { en: 'Hey, I was just checking—', zh: '嘿，我剛好想確認一下——' },
  { en: 'Before I check out,', zh: '在我結帳之前，' },
  { en: 'Actually, I have a quick question:', zh: '其實我有個小問題想問：' },
  { en: 'Just checking—', zh: '確認一下——' },
] as const;

const SPEAKERS = [
  'Alex', 'Maya', 'Jordan', 'Chloe', 'Ethan', 'Hannah', 'Lucas', 'Grace',
  'Noah', 'Sofia', 'Ryan', 'Olivia', 'Dylan', 'Claire', 'Owen', 'Nora',
  'Caleb', 'Tessa', 'Miles', 'Zoe', 'Liam', 'Aria', 'Ben', 'Elena',
] as const;

const TIME_SLOTS = [
  { en: 'at 9:15', zh: '九點十五分' },
  { en: 'at 10:30', zh: '十點半' },
  { en: 'around noon', zh: '中午左右' },
  { en: 'at 1:45', zh: '一點四十五分' },
  { en: 'at 3:20', zh: '三點二十分' },
  { en: 'around 4:30', zh: '四點半左右' },
  { en: 'at 6:15', zh: '六點十五分' },
  { en: 'at 7:40', zh: '七點四十分' },
  { en: 'after 8:00', zh: '八點之後' },
  { en: 'before 5:30', zh: '五點半之前' },
] as const;

const DAY_SLOTS = [
  { en: 'later today', zh: '今天晚點' },
  { en: 'tomorrow morning', zh: '明天早上' },
  { en: 'tomorrow evening', zh: '明天晚上' },
  { en: 'this Friday', zh: '這週五' },
  { en: 'this Saturday', zh: '這週六' },
  { en: 'on Sunday afternoon', zh: '週日下午' },
  { en: 'next Tuesday', zh: '下週二' },
  { en: 'next Thursday', zh: '下週四' },
  { en: 'early next week', zh: '下週初' },
  { en: 'over the long weekend', zh: '連假期間' },
] as const;

const CHAT_VENUES = [
  { en: 'the riverside bike trail', zh: '河濱單車道' },
  { en: 'that new ramen bar downtown', zh: '市區新開的拉麵吧' },
  { en: 'the indie bookstore near the station', zh: '車站附近的獨立書店' },
  { en: 'a quiet coffee roaster in Da-an', zh: '大安區一間安靜的烘豆咖啡館' },
  { en: 'the weekend craft market', zh: '週末手作市集' },
  { en: 'the rooftop jazz lounge', zh: '頂樓爵士酒館' },
  { en: 'the coastal hiking trail', zh: '海岸健行步道' },
  { en: 'a family-run dumpling shop', zh: '家庭式經營的水餃店' },
  { en: 'the night market food lane', zh: '夜市美食街' },
  { en: 'the modern art gallery', zh: '現代美術館' },
  { en: 'a cozy board-game café', zh: '溫馨的桌遊咖啡店' },
  { en: 'the botanical garden', zh: '植物園' },
  { en: 'a traditional tea house in the hills', zh: '山上的傳統茶館' },
  { en: 'the outdoor movie screening', zh: '戶外電影放映會' },
] as const;

const CHAT_DRINKS_FOODS = [
  { en: 'iced oolong latte', zh: '冰烏龍拿鐵' },
  { en: 'spicy beef noodle soup', zh: '麻辣牛肉麵' },
  { en: 'fresh mango shaved ice', zh: '新鮮芒果冰' },
  { en: 'crispy scallion pancakes', zh: '酥脆蔥油餅' },
  { en: 'brown sugar boba milk', zh: '黑糖珍珠鮮奶' },
  { en: 'pan-fried pork buns', zh: '生煎包' },
  { en: 'cold-brew tonic', zh: '冰滴通寧咖啡' },
  { en: 'sesame cold noodles', zh: '麻醬涼麵' },
  { en: 'matcha cream puffs', zh: '抹茶泡芙' },
  { en: 'braised pork rice', zh: '滷肉飯' },
  { en: 'charcoal-grilled corn', zh: '炭烤玉米' },
  { en: 'steamed soup dumplings', zh: '小籠湯包' },
  { en: 'roasted sweet potato', zh: '烤地瓜' },
  { en: 'taro milk smoothie', zh: '芋頭鮮奶冰沙' },
] as const;

const CHAT_TWISTS = [
  { en: 'the line was already wrapping around the corner', zh: '排隊人潮已經繞到轉角了' },
  { en: 'it suddenly started pouring outside', zh: '外面突然下起傾盆大雨' },
  { en: 'my phone battery dropped to four percent', zh: '我的手機電量掉到只剩百分之四' },
  { en: 'they had just sold out of the last batch', zh: '他們剛把最後一批賣完' },
  { en: 'the train was delayed by twenty minutes', zh: '火車誤點了二十分鐘' },
  { en: 'we accidentally bumped into our old classmate', zh: '我們意外巧遇了老同學' },
  { en: 'the chef gave us a free side dish to try', zh: '主廚免費請我們試吃了一道小菜' },
  { en: 'the street musicians started playing right next to us', zh: '街頭藝人剛好在我們旁邊開始演奏' },
  { en: 'they switched to a cash-only counter that evening', zh: '他們那天晚上改成只收現金' },
  { en: 'we got the very last window table', zh: '我們搶到了最後一張靠窗座位' },
] as const;

const CHAT_TOPICS_ADVANCED = [
  { en: 'working remotely from different time zones', zh: '跨時區遠距工作' },
  { en: 'switching to a four-day workweek', zh: '改採週休三日制度' },
  { en: 'learning a third language through podcasts', zh: '透過 Podcast 學第三語言' },
  { en: 'taking solo trips without a rigid itinerary', zh: '不排死行程的獨旅' },
  { en: 'cutting down screen time before bed', zh: '睡前減少滑手機時間' },
  { en: 'cooking weeknight dinners from scratch', zh: '平日晚上自己從頭做晚餐' },
  { en: 'supporting neighborhood independent shops', zh: '支持社區獨立小店' },
  { en: 'commuting by bike instead of driving', zh: '改騎單車通勤而不開車' },
  { en: 'balancing side projects with full-time work', zh: '兼顧副業與正職工作' },
  { en: 'moving to a slower-paced coastal town', zh: '搬到步調較慢的海邊小鎮' },
] as const;

const SALES_ITEMS = [
  { singular: 'ceramic pour-over dripper', plural: 'ceramic pour-over drippers', zh: '陶瓷手沖濾杯', basePrice: 38 },
  { singular: 'waterproof commuter backpack', plural: 'waterproof commuter backpacks', zh: '防潑水通勤後背包', basePrice: 86 },
  { singular: 'organic linen overshirt', plural: 'organic linen overshirts', zh: '有機亞麻襯衫外套', basePrice: 68 },
  { singular: 'insulated titanium tumbler', plural: 'insulated titanium tumblers', zh: '鈦金屬保溫杯', basePrice: 45 },
  { singular: 'hand-stitched leather cardholder', plural: 'hand-stitched leather cardholders', zh: '手工縫製皮革卡夾', basePrice: 42 },
  { singular: 'hinoki wood aroma diffuser', plural: 'hinoki wood aroma diffusers', zh: '檜木擴香組', basePrice: 54 },
  { singular: 'lightweight packable rain jacket', plural: 'lightweight packable rain jackets', zh: '輕量收納防風雨衣', basePrice: 95 },
  { singular: 'small-batch oolong tea gift set', plural: 'small-batch oolong tea gift sets', zh: '小批精焙烏龍茶禮盒', basePrice: 36 },
  { singular: 'woven cotton canvas tote', plural: 'woven cotton canvas totes', zh: '厚磅編織帆布托特包', basePrice: 29 },
  { singular: 'merino wool travel beanie', plural: 'merino wool travel beanies', zh: '美麗諾羊毛旅行毛帽', basePrice: 32 },
  { singular: 'minimalist desk lamp', plural: 'minimalist desk lamps', zh: '極簡設計桌燈', basePrice: 74 },
  { singular: 'bamboo bento lunchbox', plural: 'bamboo bento lunchboxes', zh: '竹蓋便當盒', basePrice: 26 },
  { singular: 'polarized clip-on sunglasses', plural: 'polarized clip-on sunglasses', zh: '偏光前掛太陽眼鏡', basePrice: 58 },
  { singular: 'artisan soy wax candle', plural: 'artisan soy wax candles', zh: '手工大豆香氛蠟燭', basePrice: 28 },
  { singular: 'embroidered baseball cap', plural: 'embroidered baseball caps', zh: '刺繡棒球帽', basePrice: 34 },
  { singular: 'foldable travel umbrella', plural: 'foldable travel umbrellas', zh: '輕量摺疊傘', basePrice: 24 },
] as const;

const SALES_COLORS = [
  { en: 'matte black', zh: '霧面黑' },
  { en: 'sage green', zh: '鼠尾草綠' },
  { en: 'warm sand', zh: '暖沙色' },
  { en: 'deep navy', zh: '深海藍' },
  { en: 'charcoal gray', zh: '炭灰色' },
  { en: 'terracotta red', zh: '磚紅色' },
  { en: 'cream white', zh: '奶油白' },
  { en: 'espresso brown', zh: '濃縮咖啡棕' },
] as const;

const SALES_PERKS = [
  { en: 'free gift wrapping with a handwritten card', zh: '免費禮品包裝與手寫卡片' },
  { en: 'a complimentary canvas dust bag', zh: '免費附贈帆布防塵袋' },
  { en: 'free express shipping to your hotel', zh: '免費快遞寄送到您的飯店' },
  { en: 'a two-year repair warranty', zh: '兩年免費維修保固' },
  { en: 'a 15% bundle discount on the second piece', zh: '第二件享八五折組合優惠' },
  { en: 'a tax-free refund form at checkout', zh: '結帳時開立免稅退稅單' },
  { en: 'a 30-day no-questions-asked exchange', zh: '三十天內無條件換貨服務' },
  { en: 'free monogram engraving on the spot', zh: '現場免費客製燙字刻名' },
] as const;

const SALES_OBJECTIONS = [
  { en: 'whether it will fit inside a carry-on suitcase', zh: '放不放得進登機箱' },
  { en: 'if the color fades after a few washes', zh: '洗幾次之後會不會褪色' },
  { en: 'whether it is too fragile for an international flight', zh: '帶上國際班機會不會太易碎' },
  { en: 'if the price already includes local tax', zh: '價格是否已經含稅' },
  { en: 'how long overseas delivery takes to the States', zh: '海外寄送到美國要花多久' },
  { en: 'whether you accept contactless tap-to-pay', zh: '是否支援感應式刷卡付款' },
  { en: 'if I can swap sizes if it does not fit my brother', zh: '如果我哥哥穿不下能不能換尺寸' },
  { en: 'whether a bulk order of twenty units gets wholesale pricing', zh: '訂購二十件能否享有批發價' },
] as const;

const DICTATION_CHAT_WORDS = [
  {
    word: 'recommend',
    zh: '推薦',
    distractors: ['remember', 'recognize', 'recover', 'reserve', 'receive'],
    makeSentence: (venue: string, food: string, time: string) => ({
      en: `Everyone I met ${time} told me they recommend the ${food} near ${venue}.`,
      zh: `我${time}遇到的每個人都說他們很推薦${venue}附近的${food}。`,
    }),
  },
  {
    word: 'crowded',
    zh: '擁擠的',
    distractors: ['cloudy', 'counted', 'covered', 'crafted', 'quiet'],
    makeSentence: (venue: string, _food: string, time: string) => ({
      en: `Let's head to ${venue} ${time} before it gets too crowded.`,
      zh: `我們${time}就去${venue}吧，免得等一下太擁擠。`,
    }),
  },
  {
    word: 'schedule',
    zh: '行程表',
    distractors: ['station', 'session', 'special', 'section', 'shoulder'],
    makeSentence: (venue: string, _food: string, time: string) => ({
      en: `Let me double-check my schedule so we can meet at ${venue} ${time}.`,
      zh: `讓我再確認一下行程表，這樣我們就能${time}約在${venue}見面。`,
    }),
  },
  {
    word: 'spontaneous',
    zh: '隨興臨時的',
    distractors: ['suspicious', 'simultaneous', 'spacious', 'serious', 'generous'],
    makeSentence: (venue: string, _food: string, time: string) => ({
      en: `It was a totally spontaneous decision to stop by ${venue} ${time}.`,
      zh: `${time}順路去${venue}完全是個隨興臨時的決定。`,
    }),
  },
  {
    word: 'atmosphere',
    zh: '氣氛',
    distractors: ['afternoon', 'attitude', 'apartment', 'adventure', 'audience'],
    makeSentence: (venue: string, _food: string, time: string) => ({
      en: `The atmosphere at ${venue} feels way more relaxed ${time}.`,
      zh: `${venue}的氣氛在${time}感覺輕鬆愜意多了。`,
    }),
  },
  {
    word: 'unforgettable',
    zh: '難忘的',
    distractors: ['uncomfortable', 'unbelievable', 'understandable', 'unavailable', 'unusual'],
    makeSentence: (venue: string, food: string, _time: string) => ({
      en: `Sharing ${food} after visiting ${venue} made the whole evening unforgettable.`,
      zh: `逛完${venue}後一起分享${food}，讓整個夜晚變得超難忘。`,
    }),
  },
  {
    word: 'flexible',
    zh: '有彈性的',
    distractors: ['familiar', 'friendly', 'fragile', 'frequent', 'formal'],
    makeSentence: (venue: string, _food: string, time: string) => ({
      en: `My plans are pretty flexible, so meeting near ${venue} ${time} works for me.`,
      zh: `我的行程還蠻有彈性的，所以${time}約在${venue}附近我都方便。`,
    }),
  },
  {
    word: 'neighborhood',
    zh: '社區街區',
    distractors: ['nightlife', 'notebook', 'network', 'natural', 'nearby'],
    makeSentence: (venue: string, food: string, _time: string) => ({
      en: `This whole neighborhood smells amazing because of the ${food} right beside ${venue}.`,
      zh: `因為${venue}旁邊就在賣${food}，整個街區都超香的。`,
    }),
  },
] as const;

const DICTATION_SALES_WORDS = [
  {
    word: 'warranty',
    zh: '保固',
    distractors: ['warning', 'warehouse', 'voucher', 'receipt', 'quantity'],
    makeSentence: (item: string, color: string, price: number) => ({
      en: `This ${color} ${item} is $${price} and includes a full two-year warranty.`,
      zh: `這款${color}${item}售價 ${price} 美元，並附帶完整的兩年保固。`,
    }),
  },
  {
    word: 'discount',
    zh: '折扣',
    distractors: ['display', 'deposit', 'delivery', 'distance', 'receipt'],
    makeSentence: (item: string, _color: string, price: number) => ({
      en: `If you grab two of the ${item}, I can take a 15% discount off the $${price} price.`,
      zh: `如果您帶兩個${item}，我可以在 ${price} 美元的定價上再給您八五折。`,
    }),
  },
  {
    word: 'receipt',
    zh: '收據',
    distractors: ['refund', 'reserve', 'return', 'request', 'replace'],
    makeSentence: (item: string, color: string, _price: number) => ({
      en: `Please keep your receipt in case you want to exchange the ${color} ${item} later.`,
      zh: `請保留您的收據，方便之後若想更換這款${color}${item}時使用。`,
    }),
  },
  {
    word: 'handcrafted',
    zh: '手工製作的',
    distractors: ['hardcover', 'headquartered', 'highlighted', 'imported', 'handmade'],
    makeSentence: (item: string, color: string, price: number) => ({
      en: `Every ${color} ${item} is handcrafted locally and sells for $${price}.`,
      zh: `每一個${color}${item}都是在當地手工製作，售價 ${price} 美元。`,
    }),
  },
  {
    word: 'shipping',
    zh: '寄送運費',
    distractors: ['shopping', 'wrapping', 'slipping', 'showing', 'billing'],
    makeSentence: (item: string, _color: string, price: number) => ({
      en: `Orders over $${price} qualify for free international shipping on the ${item}.`,
      zh: `購買這款${item}滿 ${price} 美元即可享免費國際寄送。`,
    }),
  },
  {
    word: 'exchange',
    zh: '換貨',
    distractors: ['express', 'expense', 'example', 'extend', 'explain'],
    makeSentence: (item: string, color: string, _price: number) => ({
      en: `You have thirty days to exchange the ${color} ${item} for another size.`,
      zh: `您有三十天可以將這款${color}${item}更換成其他尺寸。`,
    }),
  },
  {
    word: 'durable',
    zh: '耐用的',
    distractors: ['delicate', 'double', 'direct', 'digital', 'daily'],
    makeSentence: (item: string, color: string, price: number) => ({
      en: `Travelers love our $${price} ${color} ${item} because the material is super durable.`,
      zh: `旅客都很喜歡我們 ${price} 美元的${color}${item}，因為材質非常耐用。`,
    }),
  },
  {
    word: 'wholesale',
    zh: '批發價',
    distractors: ['warehouse', 'worldwide', 'weekend', 'welcome', 'website'],
    makeSentence: (item: string, _color: string, price: number) => ({
      en: `For boutique orders of the ${item}, we can quote a wholesale rate starting at $${price}.`,
      zh: `如果是選物店採購這款${item}，我們可以從 ${price} 美元起提供批發報價。`,
    }),
  },
] as const;

// ============================================================================
// Infinite Generators by Exercise Type & Topic
// ============================================================================

function buildInfiniteChatResponse(
  id: string,
  stageId: StageId,
  rng: () => number
): ResponseExercise {
  const opener = pick(CASUAL_OPENERS, rng);
  const venue = pick(CHAT_VENUES, rng);
  const food = pick(CHAT_DRINKS_FOODS, rng);
  const day = pick(DAY_SLOTS, rng);
  const time = pick(TIME_SLOTS, rng);
  const twist = pick(CHAT_TWISTS, rng);
  const topicAdv = pick(CHAT_TOPICS_ADVANCED, rng);
  const mins = 5 + Math.floor(rng() * 8) * 5; // 5..40 mins

  const variant = Math.floor(rng() * 4);

  if (variant === 0) {
    // Spontaneous invite + time/venue
    const audioText = `${opener.en} I'm heading over to ${venue.en} ${day.en} ${time.en} for some ${food.en}. Want to tag along?`;
    const translationZh = `${opener.zh}我${day.zh}${time.zh}要去${venue.zh}買點${food.zh}，你要一起跟來嗎？`;
    return {
      id,
      type: 'response',
      topic: 'chat',
      instructionZh: '聽外國朋友的即興邀約，選出或填空寫出最自然的英文回應',
      audioText,
      translationZh,
      listeningTipZh: `「Want to tag along?」是超道地的美式邀約口語，意思是「要不要一起跟來？」，留意地點 ${venue.en} 與時間 ${time.en}。`,
      promptZh: `對方約你${day.zh}${time.zh}一起去${venue.zh}吃${food.zh}，你怎麼回最自然？`,
      options: [
        { textEn: `Count me in! I'll meet you right outside ${venue.en}.`, meaningZh: `算我一份！我直接在${venue.zh}外面跟你會合。` },
        { textEn: 'We accept both contactless cards and cash at checkout.', meaningZh: '我們結帳時感應刷卡跟現金都可以收。' },
        { textEn: 'Please keep your warranty card inside the gift box.', meaningZh: '請將您的保固卡收在禮盒裡面。' },
        { textEn: 'Our warehouse ships overseas orders every Tuesday.', meaningZh: '我們倉庫每週二寄出海外訂單。' },
      ],
      correctIndex: 0,
      replyBlankTemplate: 'Count me ___! See you there.',
      expectedBlankAnswer: 'in',
      acceptedReplies: ['in', 'count me in', "sure, i'd love to", 'sounds great', 'yes'],
      highlightWords: ['tag along', venue.en, food.en],
    };
  }

  if (variant === 1) {
    // Asking local food/spot advice with real twist
    const audioText = `${opener.en} I tried going to ${venue.en} earlier, and ${twist.en}! Got any backup spot for ${food.en} within ${mins} minutes?`;
    const translationZh = `${opener.zh}我剛剛想去${venue.zh}，結果${twist.zh}！你有沒有 ${mins} 分鐘內能到的備案，可以吃到${food.zh}？`;
    return {
      id,
      type: 'response',
      topic: 'chat',
      instructionZh: '聽對方描述臨時狀況並請你推薦備案，選出或填空回應',
      audioText,
      translationZh,
      listeningTipZh: `先聽懂突發狀況「${twist.en}」，再抓關鍵請求「backup spot（備案地點）」與時間限制 ${mins} minutes。`,
      promptZh: `對方遇到突發狀況想找 ${mins} 分鐘內吃「${food.zh}」的備案，你會怎麼接話？`,
      options: [
        { textEn: `No worries! I know a hidden gem ten minutes away with amazing ${food.en}.`, meaningZh: `別擔心！我知道十分鐘路程外有一間隱藏好店，${food.zh}超讚。` },
        { textEn: 'If you order twenty units, I can offer wholesale pricing.', meaningZh: '如果您訂購二十件，我可以給您批發價。' },
        { textEn: 'Your carry-on bag looks light enough for the overhead bin.', meaningZh: '您的登機箱看起來夠輕，可以放上方行李架。' },
        { textEn: 'Let me print out the tax-free receipt right now.', meaningZh: '我現在就幫您列印退稅收據。' },
      ],
      correctIndex: 0,
      replyBlankTemplate: 'No ___! I know another great spot nearby.',
      expectedBlankAnswer: 'worries',
      acceptedReplies: ['worries', 'problem', 'no worries', 'no problem', 'sure'],
      highlightWords: ['backup spot', food.en, `${mins} minutes`],
    };
  }

  if (variant === 2 && (stageId === 'B1' || stageId === 'B2' || stageId === 'C1')) {
    // Deeper lifestyle / opinion chat
    const audioText = `${opener.en} Lately I've been seriously thinking about ${topicAdv.en}. Have you ever considered trying something like that?`;
    const translationZh = `${opener.zh}最近我一直在認真考慮「${topicAdv.zh}」。你有想過要試試看類似的事嗎？`;
    return {
      id,
      type: 'response',
      topic: 'chat',
      instructionZh: '聽外國朋友分享生活想法與提問，選出或填空接續深入聊天',
      audioText,
      translationZh,
      listeningTipZh: `「Lately I've been seriously thinking about...」代表最近認真在想某件事，重點片語是 ${topicAdv.en}。`,
      promptZh: `朋友跟你聊到「${topicAdv.zh}」並問你有沒有想過，怎麼回應最自然？`,
      options: [
        { textEn: "Honestly, I've thought about it too—it sounds refreshing if you plan it right.", meaningZh: '老實說我也想過耶，只要規劃好感覺會很讓人煥然一新。' },
        { textEn: 'This insulated tumbler keeps drinks cold for twelve hours.', meaningZh: '這個保溫杯可以保冰十二個小時。' },
        { textEn: 'The fitting room is right behind the display shelf.', meaningZh: '試衣間就在展示架正後方。' },
        { textEn: 'You can scan the barcode to apply the member coupon.', meaningZh: '您可以掃描條碼套用會員折價券。' },
      ],
      correctIndex: 0,
      replyBlankTemplate: "Honestly, I've ___ about it too!",
      expectedBlankAnswer: 'thought',
      acceptedReplies: ['thought', 'yes', 'definitely', "i've thought about it too", 'sounds great'],
      highlightWords: ['seriously thinking', topicAdv.en],
    };
  }

  // Friendly check-in + wait/schedule coordination
  const audioText = `${opener.en} I'm running about ${mins} minutes behind because ${twist.en}. Should I still meet you at ${venue.en} ${time.en}?`;
  const translationZh = `${opener.zh}我大概會晚個 ${mins} 分鐘，因為${twist.zh}。我還是${time.zh}在${venue.zh}跟你碰面嗎？`;
  return {
    id,
    type: 'response',
    topic: 'chat',
    instructionZh: '聽朋友傳來的會合更新，選出或填空回應時間安排',
    audioText,
    translationZh,
    listeningTipZh: `「running ${mins} minutes behind」是母語人士說「會晚 ${mins} 分鐘到」的最常見表達。`,
    promptZh: `朋友說會晚 ${mins} 分鐘並確認要不要照原定地點碰面，你會怎麼回？`,
    options: [
      { textEn: `Take your time! I'll grab us a table at ${venue.en} and wait for you.`, meaningZh: `慢慢來別急！我先在${venue.zh}幫我們佔位子等你。` },
      { textEn: 'All handmade mugs are 15% off through Sunday.', meaningZh: '所有手工馬克杯到週日止都打八五折。' },
      { textEn: 'Could you confirm the shipping address on this invoice?', meaningZh: '可以請您確認這張發票上的寄送地址嗎？' },
      { textEn: 'That color is currently out of stock in extra large.', meaningZh: '那個顏色目前加大碼缺貨中。' },
    ],
    correctIndex: 0,
    replyBlankTemplate: 'Take your ___! No rush at all.',
    expectedBlankAnswer: 'time',
    acceptedReplies: ['time', 'take your time', 'no rush', 'no worries', 'sure'],
    highlightWords: ['running', 'behind', venue.en],
  };
}

function buildInfiniteSalesResponse(
  id: string,
  _stageId: StageId,
  rng: () => number
): ResponseExercise {
  const opener = pick(SALES_OPENERS, rng);
  const item = pick(SALES_ITEMS, rng);
  const color = pick(SALES_COLORS, rng);
  const perk = pick(SALES_PERKS, rng);
  const objection = pick(SALES_OBJECTIONS, rng);
  const qty = 2 + Math.floor(rng() * 5); // 2..6
  const priceDelta = (Math.floor(rng() * 7) - 3) * 2; // -6..+6
  const unitPrice = Math.max(18, item.basePrice + priceDelta);
  const discountPct = pick([10, 15, 20, 25] as const, rng);

  const variant = Math.floor(rng() * 3);

  if (variant === 0) {
    // Customer asks about color/quantity deal
    const audioText = `${opener.en} I really like this ${color.en} ${item.singular}. If I pick up ${qty} of them as gifts, is there any bundle deal?`;
    const translationZh = `${opener.zh}我超喜歡這款${color.zh}${item.zh}。如果我一次帶 ${qty} 個當伴手禮，有組合優惠嗎？`;
    return {
      id,
      type: 'response',
      topic: 'sales',
      instructionZh: '聽外國客人詢問多件購買優惠，選出或填空寫出專業又親切的銷售回應',
      audioText,
      translationZh,
      listeningTipZh: `聽出客人想買的品項「${color.en} ${item.singular}」、數量 ${qty} 個，以及關鍵詞「bundle deal（組合優惠）」。`,
      promptZh: `外國客人想一次買 ${qty} 個「${color.zh}${item.zh}」並問有沒有折扣，你怎麼回應最能成交？`,
      options: [
        { textEn: `Absolutely! For ${qty} pieces, I can offer ${discountPct}% off plus ${perk.en}.`, meaningZh: `沒問題！買 ${qty} 件我可以給您 ${100 - discountPct} 折，再加送${perk.zh}。` },
        { textEn: 'The riverside bike trail gets super windy after sunset.', meaningZh: '河濱單車道在日落之後風會變得超大。' },
        { textEn: "I'm running ten minutes behind because of the rain.", meaningZh: '因為下雨的關係我大概會晚十分鐘。' },
        { textEn: 'Have you ever tried spicy beef noodle soup at the night market?', meaningZh: '你在夜市吃過麻辣牛肉麵嗎？' },
      ],
      correctIndex: 0,
      replyBlankTemplate: `Absolutely! I can offer ${discountPct}% ___ for ${qty} pieces.`,
      expectedBlankAnswer: 'off',
      acceptedReplies: ['off', 'discount', 'absolutely', `i can offer ${discountPct}% off`, 'sure'],
      highlightWords: [item.singular, 'bundle deal', `${qty}`],
    };
  }

  if (variant === 1) {
    // Customer raises a specific concern/objection
    const audioText = `${opener.en} I'm tempted by the $${unitPrice} ${color.en} ${item.singular}, I'm just wondering ${objection.en}.`;
    const translationZh = `${opener.zh}我對這個 ${unitPrice} 美元的${color.zh}${item.zh}很心動，只是想確認一下${objection.zh}。`;
    return {
      id,
      type: 'response',
      topic: 'sales',
      instructionZh: '聽外國買家的購買顧慮，選出或填空化解疑慮並推動成交',
      audioText,
      translationZh,
      listeningTipZh: `「I'm tempted by...」表示客人其實很心動，只要正面回答「${objection.en}」就能順利成交。`,
      promptZh: `客人對 ${unitPrice} 美元的「${item.zh}」很心動但擔心「${objection.zh}」，你該怎麼安撫？`,
      options: [
        { textEn: `Great question—you're completely covered, and it even comes with ${perk.en}.`, meaningZh: `問得很好——這點完全沒問題，而且還附帶${perk.zh}。` },
        { textEn: 'My friends and I usually grab ramen on Friday nights.', meaningZh: '我跟朋友星期五晚上通常都會去吃拉麵。' },
        { textEn: 'Turn left at the bookstore and walk past two traffic lights.', meaningZh: '在書店左轉然後走過兩個紅綠燈。' },
        { textEn: 'Honestly, my phone battery is almost dead right now.', meaningZh: '老實說我手機現在快沒電了。' },
      ],
      correctIndex: 0,
      replyBlankTemplate: "Great question—you're completely ___!",
      expectedBlankAnswer: 'covered',
      acceptedReplies: ['covered', 'fine', 'safe', 'no worries', 'great question'],
      highlightWords: [`$${unitPrice}`, item.singular],
    };
  }

  // Customer comparing budget / asking for recommendation
  const audioText = `${opener.en} I'm looking for a gift under $${unitPrice + 15} for a coworker. Would you recommend the ${color.en} ${item.singular}?`;
  const translationZh = `${opener.zh}我在幫同事挑一個 ${unitPrice + 15} 美元以內的禮物。你會推薦這款${color.zh}${item.zh}嗎？`;
  return {
    id,
    type: 'response',
    topic: 'sales',
    instructionZh: '聽客人的送禮預算與詢問，選出或填空做出有說服力的推薦',
    audioText,
    translationZh,
    listeningTipZh: `抓住預算上限「under $${unitPrice + 15}」以及客人在問的品項「${color.en} ${item.singular}」。`,
    promptZh: `客人預算 $${unitPrice + 15} 以內想送同事禮物並問起「${item.zh}」，你會怎麼介紹？`,
    options: [
      { textEn: `Definitely! It's our bestseller at $${unitPrice}, and we include ${perk.en}.`, meaningZh: `超推薦！這是我們的熱銷款只要 ${unitPrice} 美元，而且還附${perk.zh}。` },
      { textEn: 'The train to the coast leaves from platform three.', meaningZh: '開往海岸的火車從第三月台發車。' },
      { textEn: 'It poured all afternoon so we stayed inside the café.', meaningZh: '整個下午都在下大雨，所以我們就待在咖啡廳裡。' },
      { textEn: 'I just moved to this neighborhood two months ago.', meaningZh: '我兩個月前才剛搬來這個社區。' },
    ],
    correctIndex: 0,
    replyBlankTemplate: `Definitely! It's our ___ at $${unitPrice}.`,
    expectedBlankAnswer: 'bestseller',
    acceptedReplies: ['bestseller', 'best seller', 'favorite', 'top pick', 'definitely'],
    highlightWords: [`$${unitPrice + 15}`, item.singular, 'recommend'],
  };
}

function buildInfiniteChoice(
  id: string,
  topic: InfiniteTopic,
  _stageId: StageId,
  rng: () => number
): ChoiceExercise {
  if (topic === 'chat') {
    const speaker = pick(SPEAKERS, rng);
    const venue = pick(CHAT_VENUES, rng);
    const food = pick(CHAT_DRINKS_FOODS, rng);
    const day = pick(DAY_SLOTS, rng);
    const time = pick(TIME_SLOTS, rng);
    const twist = pick(CHAT_TWISTS, rng);

    const askMode = Math.floor(rng() * 3);
    if (askMode === 0) {
      const distractors = pickManyDistinct(CHAT_VENUES, venue, 3, rng).map((v) => v.zh);
      return {
        id,
        type: 'choice',
        topic: 'chat',
        instructionZh: '仔細聽對話內容，選出他們最後約定或前往的地點',
        audioText: `${speaker} texted me ${day.en} saying we should check out ${venue.en} ${time.en} and grab some ${food.en}.`,
        translationZh: `${speaker} ${day.zh}傳訊息給我，說我們應該${time.zh}去逛逛${venue.zh}順便買點${food.zh}。`,
        listeningTipZh: `先聽誰傳訊息（${speaker}），再抓動詞片語「check out」後方的地點名稱 ${venue.en}。`,
        questionZh: `${speaker} 提議大家要去哪裡？`,
        options: [venue.zh, ...distractors],
        correctIndex: 0,
        highlightWords: [speaker, venue.en, food.en],
      };
    }

    if (askMode === 1) {
      const distractors = pickManyDistinct(CHAT_DRINKS_FOODS, food, 3, rng).map((f) => f.zh);
      return {
        id,
        type: 'choice',
        topic: 'chat',
        instructionZh: '聽外國朋友分享美食體驗，選出他特別點了什麼',
        audioText: `After walking around ${venue.en} ${day.en}, ${speaker} and I split an order of ${food.en} right ${time.en}.`,
        translationZh: `${day.zh}逛完${venue.zh}後，我跟 ${speaker} 剛好在${time.zh}一起分食了一份${food.zh}。`,
        listeningTipZh: `「split an order of...」是「一起合點分食一份⋯⋯」的意思，後面緊接食物名稱 ${food.en}。`,
        questionZh: `說話者和 ${speaker} 一起分食了什麼？`,
        options: [food.zh, ...distractors],
        correctIndex: 0,
        highlightWords: ['split an order', food.en],
      };
    }

    const distractors = pickManyDistinct(CHAT_TWISTS, twist, 3, rng).map((t) => t.zh);
    return {
      id,
      type: 'choice',
      topic: 'chat',
      instructionZh: '聽外國朋友講述生活小插曲，選出當時發生了什麼意外狀況',
      audioText: `${speaker} and I planned to visit ${venue.en} ${day.en}, but right when we got there, ${twist.en}.`,
      translationZh: `我跟 ${speaker} 原本計畫${day.zh}去${venue.zh}，但我們一到那裡，${twist.zh}。`,
      listeningTipZh: `注意轉折詞「but right when we got there, ...」之後才是真正發生的突發狀況。`,
      questionZh: `他們抵達${venue.zh}時發生了什麼事？`,
      options: [twist.zh, ...distractors],
      correctIndex: 0,
      highlightWords: [venue.en, 'right when'],
    };
  }

  // Sales comprehension
  const item = pick(SALES_ITEMS, rng);
  const color = pick(SALES_COLORS, rng);
  const perk = pick(SALES_PERKS, rng);
  const qty = 2 + Math.floor(rng() * 5);
  const unitPrice = Math.max(18, item.basePrice + (Math.floor(rng() * 7) - 3) * 2);
  const askMode = Math.floor(rng() * 3);

  if (askMode === 0) {
    const distractors = pickManyDistinct(SALES_PERKS, perk, 3, rng).map((p) => p.zh);
    return {
      id,
      type: 'choice',
      topic: 'sales',
      instructionZh: '聽店員介紹商品與附加服務，選出隨單附贈的優惠或服務',
      audioText: `Our ${color.en} ${item.singular} is $${unitPrice} today, and every purchase automatically includes ${perk.en}.`,
      translationZh: `我們這款${color.zh}${item.zh}今天售價 ${unitPrice} 美元，而且每筆消費都會自動附贈${perk.zh}。`,
      listeningTipZh: `先聽品項與價格 $${unitPrice}，重點考題藏在「automatically includes...」後面的附加服務。`,
      questionZh: `購買這款${item.zh}會自動附帶哪一項服務或優惠？`,
      options: [perk.zh, ...distractors],
      correctIndex: 0,
      highlightWords: [`$${unitPrice}`, item.singular, 'includes'],
    };
  }

  if (askMode === 1) {
    const distractors = pickManyDistinct(SALES_COLORS, color, 3, rng).map((c) => c.zh);
    return {
      id,
      type: 'choice',
      topic: 'sales',
      instructionZh: '聽買家詢問款式與顏色，選出買家最後決定要買的顏色',
      audioText: `I'll take ${qty} of the ${item.plural} in ${color.en}—can you pack them separately as gifts?`,
      translationZh: `我要帶 ${qty} 個${color.zh}的${item.zh}——可以幫我分開當作禮物包裝嗎？`,
      listeningTipZh: `注意「in ${color.en}」表示指定的顏色款式，以及結尾要求「pack them separately」。`,
      questionZh: `客人決定買哪一種顏色的${item.zh}？`,
      options: [color.zh, ...distractors],
      correctIndex: 0,
      highlightWords: [`${qty}`, color.en, item.plural],
    };
  }

  const wrongPrices = [unitPrice - 8, unitPrice + 10, unitPrice + 22].map((p) => `${Math.max(10, p)} 美元`);
  return {
    id,
    type: 'choice',
    topic: 'sales',
    instructionZh: '聽清楚店員報價與商品資訊，選出正確的單價',
    audioText: `This limited ${color.en} ${item.singular} goes for $${unitPrice}, and we only have ${qty} left on the shelf.`,
    translationZh: `這款限量的${color.zh}${item.zh}售價 ${unitPrice} 美元，架上只剩下 ${qty} 個了。`,
    listeningTipZh: `「goes for $${unitPrice}」是口語常見的「售價為 ${unitPrice} 美元」，別和庫存數量 ${qty} 搞混。`,
    questionZh: `這款${color.zh}${item.zh}的單價是多少？`,
    options: [`${unitPrice} 美元`, ...wrongPrices],
    correctIndex: 0,
    highlightWords: ['goes for', `$${unitPrice}`, `${qty} left`],
  };
}

function buildInfiniteDictation(
  id: string,
  topic: InfiniteTopic,
  _stageId: StageId,
  rng: () => number
): DictationExercise {
  if (topic === 'chat') {
    const entry = pick(DICTATION_CHAT_WORDS, rng);
    const venue = pick(CHAT_VENUES, rng);
    const food = pick(CHAT_DRINKS_FOODS, rng);
    const day = pick(DAY_SLOTS, rng);
    const built = entry.makeSentence(venue.en, food.en, day.en);
    const zhSentence = entry.makeSentence(venue.zh, food.zh, day.zh).zh;
    const promptSentence = built.en.replace(new RegExp(`\\b${escapeRegExp(entry.word)}\\b`, 'i'), '___');
    return {
      id,
      type: 'dictation',
      topic: 'chat',
      instructionZh: '仔細聽自然生活對話，選出或拼出漏掉的關鍵單字',
      audioText: built.en,
      translationZh: zhSentence,
      listeningTipZh: `聚焦聽這句話的核心關鍵字「${entry.word}」（${entry.zh}）的重音與尾音。`,
      promptSentence,
      expectedAnswer: entry.word,
      wordBank: [entry.word, ...entry.distractors],
      highlightWords: [entry.word],
    };
  }

  const entry = pick(DICTATION_SALES_WORDS, rng);
  const item = pick(SALES_ITEMS, rng);
  const color = pick(SALES_COLORS, rng);
  const price = Math.max(20, item.basePrice + (Math.floor(rng() * 7) - 3) * 2);
  const built = entry.makeSentence(item.singular, color.en, price);
  const zhSentence = entry.makeSentence(item.zh, color.zh, price).zh;
  const promptSentence = built.en.replace(new RegExp(`\\b${escapeRegExp(entry.word)}\\b`, 'i'), '___');
  return {
    id,
    type: 'dictation',
    topic: 'sales',
    instructionZh: '仔細聽銷售接待對話，選出或拼出關鍵商務單字',
    audioText: built.en,
    translationZh: zhSentence,
    listeningTipZh: `注意銷售對話中常出現的實用詞「${entry.word}」（${entry.zh}）。`,
    promptSentence,
    expectedAnswer: entry.word,
    wordBank: [entry.word, ...entry.distractors],
    highlightWords: [entry.word],
  };
}

function buildInfiniteBuilder(
  id: string,
  topic: InfiniteTopic,
  _stageId: StageId,
  rng: () => number
): BuilderExercise {
  if (topic === 'chat') {
    const speaker = pick(SPEAKERS, rng);
    const food = pick(CHAT_DRINKS_FOODS, rng);
    const day = pick(DAY_SLOTS, rng);
    const time = pick(TIME_SLOTS, rng);
    const shortVenue = pick(
      [
        { en: 'the night market', zh: '夜市' },
        { en: 'the station', zh: '車站' },
        { en: 'the coffee shop', zh: '咖啡店' },
        { en: 'the riverside park', zh: '河濱公園' },
        { en: 'the bookstore', zh: '書店' },
        { en: 'the art museum', zh: '美術館' },
        { en: 'the tea house', zh: '茶館' },
        { en: 'the ramen bar', zh: '拉麵吧' },
        { en: 'the craft market', zh: '手作市集' },
        { en: 'the bakery', zh: '麵包店' },
      ] as const,
      rng
    );
    const mins = pick(['five', 'ten', 'fifteen', 'twenty', 'thirty', 'forty'] as const, rng);
    const frames = [
      {
        tokens: ['Let', 'us', 'grab', ...food.en.split(' '), ...day.en.split(' ')],
        audio: `Let us grab ${food.en} ${day.en}.`,
        zh: `我們${day.zh}一起去吃${food.zh}吧。`,
      },
      {
        tokens: [speaker, 'will', 'meet', 'us', 'at', ...shortVenue.en.split(' '), ...time.en.split(' ')],
        audio: `${speaker} will meet us at ${shortVenue.en} ${time.en}.`,
        zh: `${speaker} 會在${time.zh}於${shortVenue.zh}跟我們會合。`,
      },
      {
        tokens: ['Do', 'you', 'want', 'to', 'try', ...food.en.split(' '), ...day.en.split(' ')],
        audio: `Do you want to try ${food.en} ${day.en}?`,
        zh: `你${day.zh}想不想試試看${food.zh}？`,
      },
      {
        tokens: ['I', 'can', 'text', speaker, 'about', ...shortVenue.en.split(' '), ...day.en.split(' ')],
        audio: `I can text ${speaker} about ${shortVenue.en} ${day.en}.`,
        zh: `我${day.zh}可以傳訊息問 ${speaker} 關於${shortVenue.zh}的事。`,
      },
      {
        tokens: [speaker, 'is', 'running', mins, 'minutes', 'late', 'for', ...shortVenue.en.split(' ')],
        audio: `${speaker} is running ${mins} minutes late for ${shortVenue.en}.`,
        zh: `${speaker} 去${shortVenue.zh}大概會遲到 ${mins} 分鐘。`,
      },
    ];
    const chosen = pick(frames, rng);
    return {
      id,
      type: 'builder',
      topic: 'chat',
      instructionZh: '仔細聽完整英文句子，依正確語序點選重組',
      audioText: chosen.audio,
      translationZh: chosen.zh,
      listeningTipZh: '先抓出主詞與動詞核心，再把地點或時間補齊在句尾。',
      expectedTokens: chosen.tokens,
      scrambledTokens: scrambleDeterministic(chosen.tokens, rng),
      highlightWords: chosen.tokens.slice(0, 3),
    };
  }

  const shortItem = pick(
    [
      { singular: 'mug', plural: 'mugs', zh: '馬克杯' },
      { singular: 'backpack', plural: 'backpacks', zh: '後背包' },
      { singular: 'shirt', plural: 'shirts', zh: '襯衫' },
      { singular: 'tumbler', plural: 'tumblers', zh: '保溫杯' },
      { singular: 'wallet', plural: 'wallets', zh: '短夾' },
      { singular: 'jacket', plural: 'jackets', zh: '外套' },
      { singular: 'tote', plural: 'totes', zh: '托特包' },
      { singular: 'beanie', plural: 'beanies', zh: '毛帽' },
      { singular: 'lamp', plural: 'lamps', zh: '桌燈' },
      { singular: 'candle', plural: 'candles', zh: '香氛蠟燭' },
      { singular: 'cap', plural: 'caps', zh: '棒球帽' },
      { singular: 'umbrella', plural: 'umbrellas', zh: '摺疊傘' },
    ] as const,
    rng
  );
  const color = pick(SALES_COLORS, rng);
  const qty = pick(['two', 'three', 'four', 'five', 'six', 'eight'] as const, rng);
  const discount = pick(['ten', 'fifteen', 'twenty', 'twenty-five', 'thirty'] as const, rng);
  const size = pick(
    [
      { en: 'small', zh: '小碼' },
      { en: 'medium', zh: '中碼' },
      { en: 'large', zh: '大碼' },
      { en: 'extra large', zh: '加大碼' },
    ] as const,
    rng
  );
  const day = pick(DAY_SLOTS, rng);
  const frames = [
    {
      tokens: ['We', 'have', qty, ...color.en.split(' '), shortItem.plural, 'left'],
      audio: `We have ${qty} ${color.en} ${shortItem.plural} left.`,
      zh: `我們${color.zh}${shortItem.zh}只剩下 ${qty} 個了。`,
    },
    {
      tokens: ['I', 'can', 'offer', discount, 'percent', 'off', 'this', ...color.en.split(' '), shortItem.singular],
      audio: `I can offer ${discount} percent off this ${color.en} ${shortItem.singular}.`,
      zh: `這款${color.zh}${shortItem.zh}我可以給您折抵 ${discount}% 的優惠。`,
    },
    {
      tokens: ['Would', 'you', 'like', 'gift', 'wrapping', 'for', 'these', qty, shortItem.plural],
      audio: `Would you like gift wrapping for these ${qty} ${shortItem.plural}?`,
      zh: `這 ${qty} 個${shortItem.zh}需要幫您做禮品包裝嗎？`,
    },
    {
      tokens: ['Can', 'I', 'try', 'this', ...color.en.split(' '), shortItem.singular, 'in', ...size.en.split(' ')],
      audio: `Can I try this ${color.en} ${shortItem.singular} in ${size.en}?`,
      zh: `我可以試試看這款${color.zh}${shortItem.zh}的${size.zh}嗎？`,
    },
    {
      tokens: ['We', 'can', 'ship', qty, shortItem.plural, ...day.en.split(' ')],
      audio: `We can ship ${qty} ${shortItem.plural} ${day.en}.`,
      zh: `我們可以在${day.zh}寄出這 ${qty} 個${shortItem.zh}。`,
    },
  ];
  const chosen = pick(frames, rng);
  return {
    id,
    type: 'builder',
    topic: 'sales',
    instructionZh: '仔細聽實用銷售句型，依正確順序點選重組',
    audioText: chosen.audio,
    translationZh: chosen.zh,
    listeningTipZh: '留意英文銷售常用開頭（Would you like / I can offer / We have / We can ship）。',
    expectedTokens: chosen.tokens,
    scrambledTokens: scrambleDeterministic(chosen.tokens, rng),
    highlightWords: chosen.tokens.slice(0, 3),
  };
}

// ============================================================================
// Public Infinite Generator API + Reversible ID Encoding
// ============================================================================

const TYPE_CODES: readonly ExerciseType[] = ['response', 'choice', 'dictation', 'builder'];

export function buildInfiniteExerciseId(
  stageId: StageId,
  topic: InfiniteTopic,
  exerciseType: ExerciseType,
  seed: number
): string {
  return `inf-${stageId}-${topic}-${exerciseType}-${seed >>> 0}`;
}

export interface ParsedInfiniteId {
  stageId: StageId;
  topic: InfiniteTopic;
  exerciseType: ExerciseType;
  seed: number;
}

export function parseInfiniteExerciseId(id: string): ParsedInfiniteId | null {
  const match = /^inf-(A1|A2|B1|B2|C1)-(chat|sales)-(response|choice|dictation|builder)-(\d+)$/.exec(id);
  if (!match) return null;
  const seed = Number(match[4]);
  if (!Number.isSafeInteger(seed) || seed < 0) return null;
  return {
    stageId: match[1] as StageId,
    topic: match[2] as InfiniteTopic,
    exerciseType: match[3] as ExerciseType,
    seed,
  };
}

export function generateInfiniteExercise(options: {
  stageId: StageId;
  topic: InfiniteTopic;
  exerciseType?: ExerciseType;
  seed: number;
}): {
  stageId: StageId;
  topic: InfiniteTopic;
  titleZh: string;
  exercise: Exercise;
} {
  const safeSeed = (options.seed >>> 0) || 1;
  const rng = createSeededRng(safeSeed);
  const exerciseType =
    options.exerciseType ?? TYPE_CODES[Math.floor(rng() * TYPE_CODES.length)];
  const id = buildInfiniteExerciseId(options.stageId, options.topic, exerciseType, safeSeed);

  let exercise: Exercise;
  if (exerciseType === 'response') {
    exercise =
      options.topic === 'chat'
        ? buildInfiniteChatResponse(id, options.stageId, rng)
        : buildInfiniteSalesResponse(id, options.stageId, rng);
  } else if (exerciseType === 'choice') {
    exercise = buildInfiniteChoice(id, options.topic, options.stageId, rng);
  } else if (exerciseType === 'dictation') {
    exercise = buildInfiniteDictation(id, options.topic, options.stageId, rng);
  } else {
    exercise = buildInfiniteBuilder(id, options.topic, options.stageId, rng);
  }

  return {
    stageId: options.stageId,
    topic: options.topic,
    titleZh: options.topic === 'sales' ? '無限即時銷售實戰' : '無限即時對話實戰',
    exercise,
  };
}

export function resolveInfiniteExerciseById(id: string): {
  stageId: StageId;
  lessonTitleZh: string;
  exercise: Exercise;
} | null {
  const parsed = parseInfiniteExerciseId(id);
  if (!parsed) return null;
  const built = generateInfiniteExercise(parsed);
  return {
    stageId: built.stageId,
    lessonTitleZh: built.titleZh,
    exercise: built.exercise,
  };
}
