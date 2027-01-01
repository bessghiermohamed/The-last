import 'dotenv/config';
import express, { type Request, type Response } from 'express';
import { GoogleGenAI } from '@google/genai';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createServer as createViteServer } from 'vite';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const isProd = process.env.NODE_ENV === 'production';

function getGeminiClient(): GoogleGenAI | null {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    return null;
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
  });
}

function clampInt(val: unknown, min: number, max: number, fallback = 0): number {
  const num = Number(val);
  if (!Number.isFinite(num)) return fallback;
  return Math.max(min, Math.min(max, Math.round(num)));
}

const VALID_STATS = new Set(['str', 'agi', 'vit', 'int', 'per', 'wil']);
const VALID_CHARACTERS = new Set([
  'lian',
  'warden',
  'karim',
  'oracle',
  'nadia',
  'zayd',
  'salma',
  'rashid',
  'layla',
  'faris',
  'youssef',
  'mira',
]);

const VALID_FACTIONS = new Set(['guild', 'market', 'academy', 'wardens']);
const VALID_REGIONS = new Set([
  'metro_rift',
  'guild_district',
  'shadow_market',
  'crimson_temple',
  'sunken_harbor',
  'frost_outpost',
  'star_academy',
  'gray_throne',
]);

function parseSpawnQuest(raw: unknown): Record<string, unknown> | undefined {
  if (!raw || typeof raw !== 'object') return undefined;
  const q = raw as Record<string, unknown>;
  const title = typeof q.title === 'string' ? q.title.trim().slice(0, 60) : '';
  const summary = typeof q.summary === 'string' ? q.summary.trim().slice(0, 180) : '';
  const objectiveLabel =
    typeof q.objectiveLabel === 'string'
      ? q.objectiveLabel.trim().slice(0, 140)
      : typeof q.objective === 'string'
      ? q.objective.trim().slice(0, 140)
      : '';
  if (title.length < 3 || summary.length < 5 || objectiveLabel.length < 3) return undefined;
  const validRanks = new Set(['E', 'D', 'C', 'B', 'A', 'S']);
  const rank = typeof q.rank === 'string' && validRanks.has(q.rank) ? q.rank : 'D';
  const factionId = typeof q.factionId === 'string' && VALID_FACTIONS.has(q.factionId) ? q.factionId : 'guild';
  return {
    title,
    summary,
    rank,
    objectiveLabel,
    target: clampInt(q.target, 1, 3, 2),
    xp: clampInt(q.xp, 25, 220, 85),
    gold: clampInt(q.gold, 20, 260, 80),
    shards: clampInt(q.shards, 0, 8, 2),
    factionId,
  };
}

const SPAWN_QUEST_SCHEMA = {
  type: 'object',
  properties: {
    title: { type: 'string', description: 'Short Arabic hunting/story quest title (3-6 words)' },
    summary: { type: 'string', description: 'Brief 1-2 sentence Arabic mission summary' },
    rank: { type: 'string', enum: ['E', 'D', 'C', 'B', 'A'] },
    objectiveLabel: { type: 'string', description: 'Concrete Arabic player objective' },
    target: { type: 'integer', description: 'Steps required between 1 and 3' },
    xp: { type: 'integer', description: 'XP reward between 40 and 200' },
    gold: { type: 'integer', description: 'Gold reward between 35 and 220' },
    shards: { type: 'integer', description: 'Shard reward between 1 and 6' },
    factionId: { type: 'string', enum: ['guild', 'market', 'academy', 'wardens'] },
  },
  required: ['title', 'summary', 'objectiveLabel'],
};

const NPC_CHAT_SCHEMA = {
  type: 'object',
  properties: {
    reply: {
      type: 'string',
      description: 'In-character natural Arabic reply (2-4 crisp sentences)',
    },
    mood: {
      type: 'string',
      description: 'Short 1-2 word Arabic mood state (e.g. متفائل، حذر، ممتن، غامض)',
    },
    affinityDelta: { type: 'integer', description: 'Trust change between -10 and 15' },
    xpDelta: { type: 'integer', description: 'Small insight XP reward between 5 and 35' },
    goldDelta: { type: 'integer', description: 'Optional small gift/tip gold between 0 and 40' },
    shardsDelta: { type: 'integer', description: 'Optional rare shard gift between 0 and 2' },
    factionId: {
      type: 'string',
      enum: ['guild', 'market', 'academy', 'wardens', 'none'],
      description: 'Optional faction whose reputation changed',
    },
    factionDelta: { type: 'integer', description: 'Faction reputation change between -5 and 10' },
    hint: { type: 'string', description: 'Optional brief world rumor or practical tip in Arabic' },
    spawnQuest: {
      ...SPAWN_QUEST_SCHEMA,
      description: 'Optional real active hunting/investigation quest when the conversation naturally leads to a mission',
    },
    suggestions: {
      type: 'array',
      items: { type: 'string' },
      description: 'Exactly 3 short natural Arabic follow-up questions/replies for the player',
    },
  },
  required: ['reply', 'mood', 'suggestions'],
};

const AI_TURN_SCHEMA = {
  type: 'object',
  properties: {
    speaker: { type: 'string', description: 'Short Arabic speaker name or narrator title' },
    characterId: {
      type: 'string',
      enum: [
        'lian',
        'warden',
        'karim',
        'oracle',
        'nadia',
        'zayd',
        'salma',
        'rashid',
        'layla',
        'faris',
        'youssef',
        'mira',
        'none',
      ],
      description: 'Which known character is speaking, or none for narrator',
    },
    title: { type: 'string', description: 'Evocative 2-5 word Arabic scene title' },
    narrative: {
      type: 'array',
      items: { type: 'string' },
      description: '2-3 concise dramatic Arabic manhwa prose paragraphs',
    },
    systemNote: { type: 'string', description: 'Optional short floating System notification in Arabic' },
    xpDelta: { type: 'integer', description: 'XP reward between 10 and 120' },
    goldDelta: { type: 'integer', description: 'Gold change between -40 and 140' },
    shardsDelta: { type: 'integer', description: 'Optional shard change between 0 and 4' },
    hpDelta: { type: 'integer', description: 'HP change between -28 and 35' },
    mpDelta: { type: 'integer', description: 'MP change between -20 and 30' },
    factionId: {
      type: 'string',
      enum: ['guild', 'market', 'academy', 'wardens', 'none'],
      description: 'Optional faction whose reputation changed',
    },
    factionDelta: { type: 'integer', description: 'Faction reputation change between -8 and 15' },
    statBonusKey: {
      type: 'string',
      enum: ['str', 'agi', 'vit', 'int', 'per', 'wil', 'none'],
      description: 'Optional single stat that grew by +1, or none',
    },
    affinityTargetId: {
      type: 'string',
      enum: [
        'lian',
        'warden',
        'karim',
        'oracle',
        'nadia',
        'zayd',
        'salma',
        'rashid',
        'layla',
        'faris',
        'youssef',
        'mira',
        'none',
      ],
      description: 'Optional character whose trust changed',
    },
    affinityDelta: { type: 'integer', description: 'Trust change between -15 and 20' },
    spawnQuest: {
      ...SPAWN_QUEST_SCHEMA,
      description: 'Optional real active quest spawned when the player discovers a lead, rumor, or contract',
    },
    choices: {
      type: 'array',
      items: { type: 'string' },
      description: 'Exactly 3 crisp Arabic follow-up player action ideas',
    },
  },
  required: ['speaker', 'title', 'narrative', 'choices'],
};

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '64kb' }));

  app.get('/api/health', (_req: Request, res: Response) => {
    const aiConfigured = Boolean(
      process.env.GEMINI_API_KEY && process.env.GEMINI_API_KEY !== 'MY_GEMINI_API_KEY'
    );
    res.json({ ok: true, aiConfigured });
  });

  app.post('/api/story/turn', async (req: Request, res: Response) => {
    try {
      const body = req.body as Record<string, unknown> | null;
      if (!body || typeof body !== 'object') {
        res.status(400).json({ error: 'بيانات الطلب غير صالحة.' });
        return;
      }

      const playerAction = typeof body.playerAction === 'string' ? body.playerAction.trim() : '';
      if (playerAction.length < 2 || playerAction.length > 260) {
        res.status(400).json({ error: 'يرجى كتابة فعل قصير واضح (من 2 إلى 260 حرفاً).' });
        return;
      }

      const ai = getGeminiClient();
      if (!ai) {
        res.status(503).json({
          error: 'مفتاح الذكاء الاصطناعي غير مضبوط حالياً في الخادم (GEMINI_API_KEY). يمكنك متابعة القصة الأساسية بحرية.',
        });
        return;
      }

      const playerName = typeof body.playerName === 'string' ? body.playerName.slice(0, 24) : 'طارق';
      const chapterTitle = typeof body.chapterTitle === 'string' ? body.chapterTitle.slice(0, 80) : 'الفصل الأول';
      const sceneTitle = typeof body.sceneTitle === 'string' ? body.sceneTitle.slice(0, 80) : 'داخل الصدع';
      const contextSummary = typeof body.contextSummary === 'string' ? body.contextSummary.slice(0, 600) : '';
      const rank = typeof body.rank === 'string' ? body.rank.slice(0, 2) : 'E';
      const level = clampInt(body.level, 1, 99, 1);

      const prompt = [
        `أنت كاتب رواية تفاعلية عربية بأسلوب مانهوا تصنيف النظام (مثل Solo Leveling و Omniscient Reader).`,
        `الشخصيات المعروفة في العالم (يمكن استخدامها عند الملاءمة):`,
        `- lian: المشرفة ليان (قائدة عمليات البوابات في النقابة)`,
        `- zayd: زيد قائد الرمح (مقاتل الطليعة الأمامية)`,
        `- karim: كريم تاجر الشظايا (سمسار السوق السفلي)`,
        `- nadia: ناديا الكيميائية (طبيبة وجرّاحة الصيادين)`,
        `- rashid: راشد صانع النصال (حداد الرون الأسطوري)`,
        `- mira: ميرا راسمة الخرائط (مهندسة مسارات الهولوغرام)`,
        `- salma: سلمى مؤرخة الشقوق (أمينة أرشيف الرون بالأكاديمية)`,
        `- faris: فارس مدرب النخبة (أستاذ المبارزة بالأكاديمية)`,
        `- layla: ليلى طيف السطوح (كشافة استطلاع ليلية)`,
        `- youssef: القبطان يوسف (حارس ميناء الأطلال الغارقة)`,
        `- oracle: الصدى الصامت (صوت غامض خلف حواف النوافذ العائمة)`,
        `- warden: وكيل العرش الرمادي (المشرف التنفيذي لبروتوكول العرش)`,
        ``,
        `الحالة الحالية:`,
        `- الصياد: ${playerName} | الرتبة: ${rank} | المستوى: ${level}`,
        `- الفصل: ${chapterTitle} | المشهد: ${sceneTitle}`,
        `- ملخص السياق: ${contextSummary}`,
        `- الفعل الحر الذي اختاره اللاعب: «${playerAction}»`,
        ``,
        `اكتب نتيجة درامية ممتعة ومقنعة باللغة العربية الفصحى العصرية (فقرتان أو ثلاث قصيرة)، وقدّم إشعاراً قصيراً من النظام، وغيّر نقاط الخبرة/الصحة/الطاقة/الشظايا/المودة/سمعة الفصائل بشكل متوازن. إذا كشف فعل اللاعب عن خطر أو سر أو صفقة حقيقية، أضف مهمة جديدة في spawnQuest بمكافآت واقعية. ثم اقترح 3 خيارات متابعة قصيرة.`,
      ].join('\n');

      const interaction = await ai.interactions.create({
        model: 'gemini-helium',
        input: prompt,
        system_instruction:
          'Respond strictly in valid Arabic JSON following the requested schema. Keep prose atmospheric, crisp, and faithful to Korean System manhwa fiction. Never break character.',
        generation_config: {
          thinking_level: 'low',
        },
        response_format: {
          type: 'text',
          mime_type: 'application/json',
          schema: AI_TURN_SCHEMA,
        },
        store: false,
      });

      const rawText = interaction.output_text?.trim();
      if (!rawText) {
        res.status(502).json({ error: 'لم يصل رد من محرك القصة الذكي، حاول مجدداً.' });
        return;
      }

      const parsed = JSON.parse(rawText) as Record<string, unknown>;
      const rawCharacterId = typeof parsed.characterId === 'string' ? parsed.characterId : 'none';
      const rawStat = typeof parsed.statBonusKey === 'string' ? parsed.statBonusKey : 'none';
      const rawAffinityId = typeof parsed.affinityTargetId === 'string' ? parsed.affinityTargetId : 'none';
      const narrative = Array.isArray(parsed.narrative)
        ? parsed.narrative.filter((p): p is string => typeof p === 'string' && p.trim().length > 0).slice(0, 4)
        : [];
      const choices = Array.isArray(parsed.choices)
        ? parsed.choices.filter((c): c is string => typeof c === 'string' && c.trim().length > 0).slice(0, 3)
        : [];

      if (narrative.length === 0) {
        res.status(502).json({ error: 'تعذر قراءة صياغة المشهد الجديد، حاول إعادة المحاولة.' });
        return;
      }

      const rawFactionId = typeof parsed.factionId === 'string' ? parsed.factionId : 'none';
      const spawnQuest = parseSpawnQuest(parsed.spawnQuest);

      res.json({
        speaker: typeof parsed.speaker === 'string' ? parsed.speaker.slice(0, 40) : 'إشعار النظام',
        characterId: VALID_CHARACTERS.has(rawCharacterId) ? rawCharacterId : undefined,
        title: typeof parsed.title === 'string' ? parsed.title.slice(0, 60) : 'منعطف جديد في الصدع',
        narrative,
        systemNote: typeof parsed.systemNote === 'string' ? parsed.systemNote.slice(0, 180) : undefined,
        xpDelta: clampInt(parsed.xpDelta, 0, 120, 35),
        goldDelta: clampInt(parsed.goldDelta, -40, 140, 0),
        shardsDelta: clampInt(parsed.shardsDelta, 0, 4, 0),
        hpDelta: clampInt(parsed.hpDelta, -28, 35, 0),
        mpDelta: clampInt(parsed.mpDelta, -20, 30, 0),
        factionId: VALID_FACTIONS.has(rawFactionId) ? rawFactionId : undefined,
        factionDelta: VALID_FACTIONS.has(rawFactionId) ? clampInt(parsed.factionDelta, -8, 15, 0) : 0,
        statBonusKey: VALID_STATS.has(rawStat) ? rawStat : undefined,
        affinityTargetId: VALID_CHARACTERS.has(rawAffinityId) ? rawAffinityId : undefined,
        affinityDelta: clampInt(parsed.affinityDelta, -15, 20, 0),
        spawnQuest,
        choices:
          choices.length > 0
            ? choices
            : ['أتقدم بحذر وأراقب الشاشة العائمة', 'أتحاور مع الشخصية القريبة مني', 'أعود إلى مسار القصة الرئيسي'],
      });
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      console.error('AI story turn error:', msg);
      if (msg.includes('API_KEY_INVALID') || msg.includes('PERMISSION_DENIED') || msg.includes('403')) {
        res.status(403).json({
          error: 'تحقق من مفتاح API في إعدادات المشروع (Settings > Secrets) لتفعيل القصة المرنة بالذكاء الاصطناعي.',
        });
        return;
      }
      if (msg.includes('RESOURCE_EXHAUSTED') || msg.includes('429')) {
        res.status(429).json({
          error: 'تم تجاوز حد الطلبات المؤقت لمحرك الذكاء الاصطناعي. انتظر لحظة ثم أعد المحاولة.',
        });
        return;
      }
      res.status(502).json({
        error: 'تعذّر الاتصال بمحرك القصة الذكي مؤقتاً. يمكنك متابعة المسار الأساسي أو المحاولة لاحقاً.',
      });
    }
  });

  app.post('/api/npc/chat', async (req: Request, res: Response) => {
    try {
      const body = req.body as Record<string, unknown> | null;
      if (!body || typeof body !== 'object') {
        res.status(400).json({ error: 'بيانات المحادثة غير صالحة.' });
        return;
      }

      const npcId = typeof body.npcId === 'string' ? body.npcId.trim() : '';
      const message = typeof body.message === 'string' ? body.message.trim() : '';
      if (!VALID_CHARACTERS.has(npcId)) {
        res.status(400).json({ error: 'الشخصية المطلوبة غير معروفة.' });
        return;
      }
      if (message.length < 1 || message.length > 260) {
        res.status(400).json({ error: 'يرجى كتابة رسالة قصيرة واضحة (حتى 260 حرفاً).' });
        return;
      }

      const ai = getGeminiClient();
      if (!ai) {
        res.status(503).json({
          error: 'مفتاح الذكاء الاصطناعي غير مضبوط حالياً في الخادم (GEMINI_API_KEY).',
        });
        return;
      }

      const npcName = typeof body.npcName === 'string' ? body.npcName.slice(0, 40) : npcId;
      const npcRole = typeof body.npcRole === 'string' ? body.npcRole.slice(0, 60) : '';
      const npcFaction = typeof body.npcFaction === 'string' ? body.npcFaction.slice(0, 60) : '';
      const npcBio = typeof body.npcBio === 'string' ? body.npcBio.slice(0, 260) : '';
      const regionName = typeof body.regionName === 'string' ? body.regionName.slice(0, 60) : '';
      const weatherLabel = typeof body.weatherLabel === 'string' ? body.weatherLabel.slice(0, 40) : '';
      const timeLabel = typeof body.timeLabel === 'string' ? body.timeLabel.slice(0, 24) : '';
      const activity = typeof body.activity === 'string' ? body.activity.slice(0, 80) : '';
      const affinity = clampInt(body.affinity, 0, 100, 35);
      const playerName = typeof body.playerName === 'string' ? body.playerName.slice(0, 24) : 'طارق';
      const playerRank = typeof body.playerRank === 'string' ? body.playerRank.slice(0, 2) : 'E';
      const history = Array.isArray(body.history)
        ? body.history
            .slice(-6)
            .map((h) => {
              if (!h || typeof h !== 'object') return '';
              const item = h as Record<string, unknown>;
              const who = item.sender === 'player' ? playerName : npcName;
              const txt = typeof item.text === 'string' ? item.text.slice(0, 200) : '';
              return txt ? `${who}: ${txt}` : '';
            })
            .filter(Boolean)
            .join('\n')
        : '';

      const prompt = [
        `تقمّص شخصية «${npcName}» في عالم مانهوا تصنيف النظام «نظام الصحوة».`,
        `- الدور: ${npcRole} | الفصيل: ${npcFaction}`,
        `- النبذة: ${npcBio}`,
        `- الموقع الحالي: ${regionName} | النشاط الحالي: ${activity}`,
        `- الوقت والطقس: ${timeLabel} · ${weatherLabel}`,
        `- علاقتك مع الصياد «${playerName}» (الرتبة ${playerRank}): ${affinity}%`,
        history ? `\nسجل الحديث القريب:\n${history}` : '',
        `\nرسالة اللاعب الآن: «${message}»`,
        `\nأجب بصوت الشخصية وطبيعتها الخاصة باللغة العربية الفصحى الحيّة (2 إلى 4 جمل ممتعة ومرتبطة بالمكان والطقس والأخبار)، مع تحديث مزاجك وتغير طفيف متوازن في المودة أو الشظايا أو سمعة الفصيل. إذا طلب اللاعب مهمة أو قادت المحادثة بشكل طبيعي لعقد صيد أو طلب مساعدة، ضمّن spawnQuest. ثم أضف 3 اقتراحات قصيرة لمتابعة الحوار.`,
      ].join('\n');

      const interaction = await ai.interactions.create({
        model: 'gemini-helium',
        input: prompt,
        system_instruction:
          'Respond strictly in valid Arabic JSON following the requested schema. Stay 100% in-character for the specified NPC in a vibrant Korean System manhwa world. Never mention AI or breaking character.',
        generation_config: {
          thinking_level: 'low',
        },
        response_format: {
          type: 'text',
          mime_type: 'application/json',
          schema: NPC_CHAT_SCHEMA,
        },
        store: false,
      });

      const rawText = interaction.output_text?.trim();
      if (!rawText) {
        res.status(502).json({ error: 'لم يصل رد من الشخصية حالياً، حاول مرة أخرى.' });
        return;
      }

      const parsed = JSON.parse(rawText) as Record<string, unknown>;
      const reply = typeof parsed.reply === 'string' ? parsed.reply.trim().slice(0, 700) : '';
      if (!reply) {
        res.status(502).json({ error: 'تعذر قراءة رد الشخصية، حاول إعادة المحاولة.' });
        return;
      }

      const suggestions = Array.isArray(parsed.suggestions)
        ? parsed.suggestions
            .filter((s): s is string => typeof s === 'string' && s.trim().length > 0)
            .slice(0, 3)
        : [];

      const rawFactionId = typeof parsed.factionId === 'string' ? parsed.factionId : 'none';
      const spawnQuest = parseSpawnQuest(parsed.spawnQuest);

      res.json({
        reply,
        mood: typeof parsed.mood === 'string' ? parsed.mood.slice(0, 24) : 'متيقظ',
        affinityDelta: clampInt(parsed.affinityDelta, -10, 15, 2),
        xpDelta: clampInt(parsed.xpDelta, 0, 35, 10),
        goldDelta: clampInt(parsed.goldDelta, 0, 40, 0),
        shardsDelta: clampInt(parsed.shardsDelta, 0, 2, 0),
        factionId: VALID_FACTIONS.has(rawFactionId) ? rawFactionId : undefined,
        factionDelta: VALID_FACTIONS.has(rawFactionId) ? clampInt(parsed.factionDelta, -5, 10, 0) : 0,
        hint: typeof parsed.hint === 'string' ? parsed.hint.slice(0, 160) : undefined,
        spawnQuest,
        suggestions:
          suggestions.length > 0
            ? suggestions
            : ['أخبرني المزيد عن هذه المنطقة', 'ما أحدث شائعة سمعتها؟', 'شكراً لك، سأعود لاحقاً'],
      });
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      console.error('NPC chat error:', msg);
      if (msg.includes('API_KEY_INVALID') || msg.includes('PERMISSION_DENIED') || msg.includes('403')) {
        res.status(403).json({
          error: 'تحقق من مفتاح API في إعدادات المشروع لتفعيل الحوار الحر مع الشخصيات.',
        });
        return;
      }
      if (msg.includes('RESOURCE_EXHAUSTED') || msg.includes('429')) {
        res.status(429).json({
          error: 'تم تجاوز حد الطلبات المؤقت، انتظر لحظة ثم أعد المحاولة.',
        });
        return;
      }
      res.status(502).json({
        error: 'تعذّر الاتصال بالشخصية مؤقتاً. يمكنك استخدام التحية السريعة أو المحاولة لاحقاً.',
      });
    }
  });

  if (isProd) {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  } else {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Server listening on http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Fatal server startup error:', err);
  process.exit(1);
});
