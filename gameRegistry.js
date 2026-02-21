// Game Registry - defines all 10 mini-games and their server-side data generators

function randomInt(min, max) {
    return Math.floor(Math.random() * (max - min + 1)) + min;
}

function shuffle(arr) {
    return [...arr].sort(() => Math.random() - 0.5);
}

const GAMES = {
    speed_math: {
        id: 'speed_math',
        name: 'سرعة الحساب',
        icon: '🧮',
        description: 'احسب أسرع من الجميع!',
        generateRound() {
            const questions = [];
            for (let i = 0; i < 10; i++) {
                const a = randomInt(1, 20);
                const b = randomInt(1, 20);
                const ops = ['+', '-', '*'];
                const op = ops[randomInt(0, 2)];
                let answer;
                if (op === '+') answer = a + b;
                else if (op === '-') answer = a - b;
                else answer = a * b;
                questions.push({ a, b, op, answer });
            }
            return { questions };
        },
    },

    trivia: {
        id: 'trivia',
        name: 'معلومات عامة',
        icon: '🧠',
        description: 'اختبر معلوماتك!',
        generateRound() {
            const pool = [
                { q: 'ما هي عاصمة فرنسا؟', options: ['برلين', 'باريس', 'روما', 'مدريد'], answer: 1 },
                { q: 'كم عدد أيام السنة الكبيسة؟', options: ['364', '365', '366', '367'], answer: 2 },
                { q: 'ما هو أكبر كوكب في المجموعة الشمسية؟', options: ['زحل', 'المريخ', 'المشتري', 'أورانوس'], answer: 2 },
                { q: 'من هو مخترع الهاتف؟', options: ['إديسون', 'بيل', 'تيسلا', 'نيوتن'], answer: 1 },
                { q: 'ما هي أسرع حيوان برّي؟', options: ['الأسد', 'الفهد', 'النمر', 'الذئب'], answer: 1 },
                { q: 'كم عدد ألوان قوس قزح؟', options: ['5', '6', '7', '8'], answer: 2 },
                { q: 'ما هو أطول نهر في العالم؟', options: ['الأمازون', 'النيل', 'الكونغو', 'الميسيسيبي'], answer: 1 },
                { q: 'كم عدد أضلاع المثلث؟', options: ['2', '3', '4', '5'], answer: 1 },
                { q: 'ما هو أصغر قارة في العالم؟', options: ['أوروبا', 'أستراليا', 'أنتاركتيكا', 'أمريكا الجنوبية'], answer: 1 },
                { q: 'ما هي لغة البرمجة التي تستخدم Python كاسم؟', options: ['ثعبان', 'أفعى', 'تنين', 'ضفدع'], answer: 0 },
            ];
            return { questions: shuffle(pool).slice(0, 5) };
        },
    },

    memory_grid: {
        id: 'memory_grid',
        name: 'لعبة الذاكرة',
        icon: '🃏',
        description: 'تذكّر مواضع البطاقات!',
        generateRound() {
            const emojis = ['🍎', '🍊', '🍋', '🍇', '🍓', '🍉', '🍑', '🥝'];
            const pairs = [...emojis, ...emojis];
            return { cards: shuffle(pairs).map((emoji, i) => ({ id: i, emoji, flipped: false, matched: false })) };
        },
    },

    reaction_click: {
        id: 'reaction_click',
        name: 'سرعة الردّ',
        icon: '⚡',
        description: 'اضغط عند ظهور الهدف!',
        generateRound() {
            const delays = Array.from({ length: 5 }, () => randomInt(1000, 4000));
            return { delays };
        },
    },

    logic_puzzle: {
        id: 'logic_puzzle',
        name: 'لغز منطقي',
        icon: '🔮',
        description: 'فكّر وحلّ اللغز!',
        generateRound() {
            const puzzles = [
                { q: 'أنا دائماً أمامك لكن لا يمكنك رؤيتي. ما أنا؟', answer: 'المستقبل', hint: 'يتعلق بالزمن' },
                { q: 'كلما أخذت منه، كلما كبر. ما هو؟', answer: 'الحفرة', hint: 'شيء في الأرض' },
                { q: 'ما الشيء الذي له أسنان لكن لا يعضّ؟', answer: 'المشط', hint: 'يُستخدم للشعر' },
                { q: 'ما الشيء الذي يمشي على أربع في الصباح وعلى اثنتين في الظهر وعلى ثلاث في المساء؟', answer: 'الإنسان', hint: 'لغز أبو الهول' },
                { q: 'ما الشيء الذي كلما ملأته خفّ وزنه؟', answer: 'البالون', hint: 'يطير في الهواء' },
            ];
            return { puzzle: puzzles[randomInt(0, puzzles.length - 1)] };
        },
    },

    word_scramble: {
        id: 'word_scramble',
        name: 'الكلمة المشوّشة',
        icon: '🔤',
        description: 'رتّب الحروف لتكوّن الكلمة!',
        generateRound() {
            const words = ['برتقال', 'كمبيوتر', 'مدرسة', 'سيارة', 'طائرة', 'مستشفى', 'جامعة', 'مطبخ'];
            const word = words[randomInt(0, words.length - 1)];
            const scrambled = shuffle(word.split('')).join('');
            return { word, scrambled };
        },
    },

    color_match: {
        id: 'color_match',
        name: 'تطابق الألوان',
        icon: '🎨',
        description: 'طابق اللون مع اسمه!',
        generateRound() {
            const colors = [
                { name: 'أحمر', hex: '#ef4444' },
                { name: 'أزرق', hex: '#3b82f6' },
                { name: 'أخضر', hex: '#22c55e' },
                { name: 'أصفر', hex: '#eab308' },
                { name: 'بنفسجي', hex: '#a855f7' },
                { name: 'برتقالي', hex: '#f97316' },
                { name: 'وردي', hex: '#ec4899' },
                { name: 'سماوي', hex: '#06b6d4' },
            ];
            const rounds = [];
            for (let i = 0; i < 8; i++) {
                const correct = colors[randomInt(0, colors.length - 1)];
                const wrong = shuffle(colors.filter((c) => c.name !== correct.name)).slice(0, 3);
                rounds.push({
                    displayColor: correct.hex,
                    options: shuffle([correct, ...wrong]).map((c) => c.name),
                    answer: correct.name,
                });
            }
            return { rounds };
        },
    },

    pattern_rec: {
        id: 'pattern_rec',
        name: 'التعرف على الأنماط',
        icon: '🔢',
        description: 'أكمل النمط الرقمي!',
        generateRound() {
            const patterns = [];
            for (let i = 0; i < 5; i++) {
                const start = randomInt(1, 10);
                const step = randomInt(2, 5);
                const seq = [start, start + step, start + 2 * step, start + 3 * step];
                const answer = start + 4 * step;
                patterns.push({ sequence: seq, answer });
            }
            return { patterns };
        },
    },

    typing_speed: {
        id: 'typing_speed',
        name: 'سرعة الكتابة',
        icon: '⌨️',
        description: 'اكتب النص بأسرع ما يمكن!',
        generateRound() {
            const texts = [
                'البرمجة فن وعلم في آن واحد',
                'التكنولوجيا تغير العالم كل يوم',
                'العقل السليم في الجسم السليم',
                'من جد وجد ومن زرع حصد',
                'الوقت من ذهب فلا تضيعه',
            ];
            return { text: texts[randomInt(0, texts.length - 1)] };
        },
    },

    odd_one_out: {
        id: 'odd_one_out',
        name: 'الدخيل',
        icon: '🕵️',
        description: 'اختر الكلمة التي لا تنتمي للمجموعة!',
        generateRound() {
            const sets = [
                { items: ['تفاح', 'موز', 'سيارة', 'برتقال'], odd: 2, reason: 'ليست فاكهة' },
                { items: ['كلب', 'قطة', 'سمكة', 'طاولة'], odd: 3, reason: 'ليست حيواناً' },
                { items: ['أحمر', 'أزرق', 'كبير', 'أخضر'], odd: 2, reason: 'ليس لوناً' },
                { items: ['باريس', 'لندن', 'طوكيو', 'نيل'], odd: 3, reason: 'ليست مدينة' },
                { items: ['جمع', 'طرح', 'ضرب', 'كتابة'], odd: 3, reason: 'ليست عملية حسابية' },
            ];
            return { rounds: shuffle(sets).slice(0, 5) };
        },
    },
};

function getGameList() {
    return Object.values(GAMES).map(({ id, name, icon, description }) => ({ id, name, icon, description }));
}

function generateRoundData(gameId) {
    const game = GAMES[gameId];
    if (!game) return null;
    return game.generateRound();
}

module.exports = { GAMES, getGameList, generateRoundData };
