/**
 * WeatherSense — script.js
 * Дипломный проект: «Веб-приложение прогноза погоды с адаптивным звуковым
 * сопровождением и динамическими фоновыми сценами»
 *
 * @author    Хамчиева Милана Маулитгириевна, ИСиТ-22
 * @version   2.0.0
 * @year      2026
 *
 * Архитектура модулей:
 *  ├── CONFIG         — константы, словари данных
 *  ├── WeatherScene   — Canvas API: анимированные фоновые сцены
 *  ├── AudioManager   — управление фоновым звуком (Web Audio)
 *  ├── FavoritesStore — избранные города (localStorage)
 *  ├── WeatherAPI     — запросы к OpenWeatherMap API
 *  ├── UI             — обновление DOM, доступность (ARIA)
 *  └── App            — инициализация, маршрутизация событий
 */

'use strict';

/* =========================================================================
   CONFIG — константы и словари
   ========================================================================= */

const CONFIG = {
    /** Ключ доступа к OpenWeatherMap API */
    API_KEY: '73f25bed152700b47f6c2a8d8a39e339',

    /** Базовый URL прогноза погоды на 5 суток (3-часовые интервалы) */
    BASE_URL: 'https://api.openweathermap.org/data/2.5/forecast?',

    /** Базовый URL обратного геокодирования (координаты → город) */
    GEO_URL: 'https://api.openweathermap.org/geo/1.0/reverse?',

    /**
     * Соответствие русских описаний погоды ключам приложения.
     * Часть описаний OpenWeatherMap содержит подстроки этих ключей,
     * поэтому используется поиск через String.prototype.includes().
     */
    WEATHER_KEYS: [
        'гроза', 'снег', 'дождь', 'небольшой дождь',
        'пасмурно', 'облачно', 'переменная облачность', 'ясно'
    ],

    /** Цитаты к каждому типу погоды */
    QUOTES: {
        'ясно':                ['Солнце светит ярко, день обещает быть прекрасным.',
                                'Погода — отличная, настроение — ещё лучше.'],
        'переменная облачность':['Облака и солнце чередуются, как в хорошей истории.',
                                 'День немного переменчивый, но приятный.'],
        'облачно':             ['Облака плывут по небу — спокойно и задумчиво.',
                                 'Серебристые облака придают дню особый уют.'],
        'пасмурно':            ['Небо затянуто, но это повод для горячего чая.',
                                 'Пасмурно — самое время для хорошей книги.'],
        'небольшой дождь':     ['Лёгкий дождь освежает воздух.',
                                 'Капли на стекле рисуют узоры.'],
        'дождь':               ['Дождь стучит по крышам, мир становится чище.',
                                 'Под дождём думается особенно хорошо.'],
        'снег':                ['Снег укрывает мир мягким одеялом.',
                                 'Зима расставила свои белые флажки.'],
        'гроза':               ['Гроза — зрелищная природная феерия.',
                                 'Молнии чертят небо, как гигантский карандаш.']
    },

    /** Рекомендации по одежде */
    ADVICE: {
        'ясно':                'Наденьте солнечные очки 🕶️',
        'переменная облачность':'Возьмите лёгкую куртку 🧥',
        'облачно':             'Захватите кофту 🧥',
        'пасмурно':            'Оденьтесь потеплее 🧣',
        'небольшой дождь':     'Возьмите зонт ☂️',
        'дождь':               'Непременно зонт и резиновые сапоги ☂️',
        'снег':                'Наденьте шапку и тёплые ботинки 🧣',
        'гроза':               'Оставайтесь в помещении 🏠'
    },

    /** Эмодзи-иконки */
    ICONS: {
        'ясно':                '☀️',
        'переменная облачность':'🌤️',
        'облачно':             '☁️',
        'пасмурно':            '🌫️',
        'небольшой дождь':     '🌦️',
        'дождь':               '🌧️',
        'снег':                '🌨️',
        'гроза':               '⛈️'
    },

    /** Пути к звуковым файлам */
    SOUNDS: {
        'ясно':                'sounds/clear.mp3',
        'переменная облачность':'sounds/partly_cloudy.mp3',
        'облачно':             'sounds/cloudy.mp3',
        'пасмурно':            'sounds/overcast.mp3',
        'небольшой дождь':     'sounds/light_rain.mp3',
        'дождь':               'sounds/rain.mp3',
        'снег':                'sounds/snow.mp3',
        'гроза':               'sounds/thunder.mp3'
    },

    /** Тип погоды → data-weather атрибут на <body> (для CSS-стилей и Canvas) */
    WEATHER_SCENE: {
        'ясно':                'clear',
        'переменная облачность':'partly-cloudy',
        'облачно':             'cloudy',
        'пасмурно':            'overcast',
        'небольшой дождь':     'light-rain',
        'дождь':               'rain',
        'снег':                'snow',
        'гроза':               'thunder'
    },

    /** Читаемые названия звуков для аудиопанели */
    SOUND_NAMES: {
        'ясно':                'Летний день',
        'переменная облачность':'Переменная облачность',
        'облачно':             'Облачная погода',
        'пасмурно':            'Пасмурный день',
        'небольшой дождь':     'Лёгкий дождь',
        'дождь':               'Дождь',
        'снег':                'Снегопад',
        'гроза':               'Гроза'
    }
};


/* =========================================================================
   WeatherScene — Canvas API: анимированные фоновые сцены
   =========================================================================
   Архитектура:
    - Каждый тип погоды имеет свой набор «частиц» (Particle[]).
    - Метод setWeather() меняет тип и пересоздаёт частицы.
    - Метод start() запускает цикл requestAnimationFrame.
    - prefers-reduced-motion: анимация не запускается, только статичный фон.
   ========================================================================= */

class WeatherScene {
    /**
     * @param {HTMLCanvasElement} canvas
     */
    constructor(canvas) {
        this.canvas  = canvas;
        this.ctx     = canvas.getContext('2d');
        this.width   = 0;
        this.height  = 0;
        this.rafId   = null;
        this.type    = 'default';
        this.particles = [];

        /** Флаг: пользователь предпочитает уменьшенное движение (WCAG 2.3.3) */
        this.reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

        /** Параметры грозы */
        this._lightning = { active: false, alpha: 0, timer: 0 };
        /** Время суток (0-23) и скорость ветра — передаются из прогноза */
        this.localHour  = 12;
        this.windSpeed  = 3;
        /** Данные аудиовизуализатора (заполняется AudioManager) */
        this.analyserData = null;

        this._resize();
        window.addEventListener('resize', () => this._resize());
    }

    /** Подстраиваем размер canvas под окно с учётом devicePixelRatio */
    _resize() {
        const dpr = Math.min(window.devicePixelRatio ?? 1, 2);
        this.width  = window.innerWidth;
        this.height = window.innerHeight;
        this.canvas.width  = this.width  * dpr;
        this.canvas.height = this.height * dpr;
        this.canvas.style.width  = this.width  + 'px';
        this.canvas.style.height = this.height + 'px';
        this.ctx.scale(dpr, dpr);
        if (!this.reducedMotion) this._createParticles();
    }

    /**
     * Меняет тип погоды и пересоздаёт частицы.
     * @param {string} type — одно из значений CONFIG.WEATHER_SCENE
     */
    setWeather(type, localHour = 12, windSpeed = 3) {
        this.type      = type;
        this.localHour = localHour;
        this.windSpeed = windSpeed;
        this.stop();
        this._createParticles();
        if (!this.reducedMotion) this.start();
        else this._drawStatic();
    }

    /** Создаёт частицы для текущего типа */
    _createParticles() {
        this.particles = [];
        const count = this._particleCount();
        for (let i = 0; i < count; i++) {
            this.particles.push(this._makeParticle(true));
        }
    }

    /** Количество частиц зависит от типа погоды и размера экрана */
    _particleCount() {
        const base = Math.floor(this.width / 8);
        const map = {
            'rain':         Math.min(base, 220),
            'light-rain':   Math.min(base, 120),
            'thunder':      Math.min(base, 250),
            'snow':         Math.min(Math.floor(base * 0.6), 150),
            'clear':        80,
            'partly-cloudy':5,
            'cloudy':       6,
            'overcast':     7,
            'default':      0
        };
        return map[this.type] ?? 0;
    }

    /**
     * Создаёт одну частицу.
     * @param {boolean} randomY — если true, позиция Y случайна по всему экрану
     *                            (для начальной инициализации, чтобы не все сразу сверху)
     */
    _makeParticle(randomY = false) {
        const t = this.type;

        if (t === 'rain' || t === 'light-rain' || t === 'thunder') {
            const heavy = (t === 'rain' || t === 'thunder');
            return {
                x:       Math.random() * this.width,
                y:       randomY ? Math.random() * this.height : -10,
                len:     heavy ? (8 + Math.random() * 14) : (5 + Math.random() * 8),
                speed:   heavy ? (10 + Math.random() * 8)  : (4  + Math.random() * 4),
                angle:   heavy ? 0.35 : 0.2,           // угол наклона (рад)
                alpha:   0.35 + Math.random() * 0.45,
                width:   heavy ? (0.8 + Math.random() * 0.8) : 0.5
            };
        }

        if (t === 'snow') {
            return {
                x:       Math.random() * this.width,
                y:       randomY ? Math.random() * this.height : -10,
                r:       1.5 + Math.random() * 4,
                speed:   0.6 + Math.random() * 1.2,
                drift:   (Math.random() - 0.5) * 0.5,
                alpha:   0.4 + Math.random() * 0.5,
                phase:   Math.random() * Math.PI * 2  // для синусоидального покачивания
            };
        }

        if (t === 'clear') {
            // Блики-пылинки
            return {
                x:       Math.random() * this.width,
                y:       Math.random() * this.height,
                r:       0.5 + Math.random() * 1.5,
                speedX:  (Math.random() - 0.5) * 0.3,
                speedY: -(0.1 + Math.random() * 0.3),
                alpha:   Math.random() * 0.5,
                maxAlpha:0.3 + Math.random() * 0.4,
                phase:   Math.random() * Math.PI * 2,
                life:    0, maxLife: 200 + Math.random() * 300
            };
        }

        if (t === 'partly-cloudy' || t === 'cloudy' || t === 'overcast') {
            // Облака
            const big = (t === 'overcast');
            return {
                x:       randomY ? Math.random() * this.width : this.width + 200,
                y:       20 + Math.random() * (this.height * 0.45),
                w:       (big ? 280 : 180) + Math.random() * 150,
                h:       (big ? 60  : 45)  + Math.random() * 30,
                speed:   (big ? 0.12 : 0.2) + Math.random() * 0.15,
                alpha:   (big ? 0.15 : 0.12) + Math.random() * 0.1
            };
        }

        return {};
    }

    /** Запускает анимационный цикл */
    start() {
        this.stop();
        const loop = () => {
            this._draw();
            this.rafId = requestAnimationFrame(loop);
        };
        this.rafId = requestAnimationFrame(loop);
    }

    /** Останавливает анимационный цикл */
    stop() {
        if (this.rafId) {
            cancelAnimationFrame(this.rafId);
            this.rafId = null;
        }
    }

    /** Рисует один кадр */
    _draw() {
        const ctx = this.ctx;
        ctx.clearRect(0, 0, this.width, this.height);

        // Фоновый градиент неба
        this._drawSky();

        // Частицы
        const t = this.type;

        if (t === 'rain' || t === 'light-rain' || t === 'thunder') {
            this._drawRain();
        } else if (t === 'snow') {
            this._drawSnow();
        } else if (t === 'clear') {
            this._drawClearParticles();
            this._drawSunRays();
        } else if (t === 'partly-cloudy' || t === 'cloudy' || t === 'overcast') {
            this._drawClouds();
        }

        // Молния при грозе
        if (t === 'thunder') this._drawLightning();

        // Деревья (все типы погоды, кроме default)
        if (t !== 'default') this._drawTrees();

        // Аудиовизуализатор (рисуется всегда пока есть тип погоды)
        if (this.type !== 'default') this._drawVisualizer();
    }

    /** Статичный фон для режима reduced-motion */
    _drawStatic() {
        this._draw();
    }

    /** Рисует градиентное небо с учётом типа погоды И времени суток */
    _drawSky() {
        const ctx  = this.ctx;
        const grad = ctx.createLinearGradient(0, 0, 0, this.height);
        const h    = this.localHour; // 0-23 по местному времени

        // Для облачных типов время суток не меняет палитру принципиально,
        // но для ясного неба даём полный цикл: ночь→рассвет→день→закат→ночь
        const isClear    = this.type === 'clear' || this.type === 'partly-cloudy';
        const isOvercast = this.type === 'thunder' || this.type === 'rain' ||
                           this.type === 'overcast' || this.type === 'light-rain';

        let stops;

        if (isOvercast) {
            // Тёмные сцены — только слегка светлее днём
            const bright = (h >= 9 && h < 18) ? 0.12 : 0;
            const base = {
                'rain':       [['#0d1a28',0],['#1e3345',0.5],['#3a5568',1]],
                'light-rain': [['#1a2e42',0],['#2d5070',0.5],['#5a7a90',1]],
                'overcast':   [['#1a2430',0],['#3a4e5e',0.5],['#697a86',1]],
                'thunder':    [['#05080f',0],['#0e1525',0.4],['#1a2540',0.7],['#0d0d15',1]],
                'cloudy':     [['#2a3a4e',0],['#4a6070',0.5],['#7a9aaa',1]],
                'snow':       [['#2a3550',0],['#4a6585',0.5],['#b0cce0',1]],
            };
            stops = base[this.type] ?? base['cloudy'];
        } else if (h >= 22 || h < 5) {
            // Ночь
            stops = [['#010310',0],['#050d2a',0.4],['#0a1535',0.7],['#060e20',1]];
        } else if (h >= 5 && h < 7) {
            // Рассвет
            stops = [['#1a1040',0],['#7b3f6e',0.3],['#e8762a',0.65],['#f5c97a',1]];
        } else if (h >= 7 && h < 10) {
            // Раннее утро
            stops = [['#1a3a6e',0],['#3a82c4',0.35],['#f0a050',0.75],['#fdd89a',1]];
        } else if (h >= 10 && h < 16) {
            // День
            stops = isClear
                ? [['#0a2a70',0],['#1a6bbf',0.3],['#4aaae8',0.65],['#87ceeb',1]]
                : [['#1a3050',0],['#2e5a80',0.4],['#6a9ab0',1]];
        } else if (h >= 16 && h < 19) {
            // Закат
            stops = [['#0d1a40',0],['#7a2d6e',0.25],['#e85c20',0.55],['#f5a030',0.8],['#fce080',1]];
        } else {
            // Сумерки (19-22)
            stops = [['#050b20',0],['#1a2550',0.35],['#3a4a7a',0.65],['#6a5a80',1]];
        }

        stops.forEach(([color, pos]) => grad.addColorStop(pos, color));
        ctx.fillStyle = grad;
        ctx.fillRect(0, 0, this.width, this.height);
    }

    /** Анимирует капли дождя */
    _drawRain() {
        const ctx = this.ctx;
        for (let i = 0; i < this.particles.length; i++) {
            const p = this.particles[i];
            ctx.save();
            ctx.strokeStyle = `rgba(174, 214, 241, ${p.alpha})`;
            ctx.lineWidth = p.width;
            ctx.beginPath();
            ctx.moveTo(p.x, p.y);
            ctx.lineTo(p.x + Math.sin(p.angle) * p.len, p.y + Math.cos(p.angle) * p.len);
            ctx.stroke();
            ctx.restore();

            // Обновляем позицию
            p.x += Math.sin(p.angle) * p.speed * 0.6;
            p.y += p.speed;

            // Сброс при выходе за нижний/правый край
            if (p.y > this.height + p.len || p.x > this.width + p.len) {
                Object.assign(p, this._makeParticle(false));
            }
        }
    }

    /** Анимирует снежинки */
    _drawSnow() {
        const ctx = this.ctx;
        for (let i = 0; i < this.particles.length; i++) {
            const p = this.particles[i];
            p.phase += 0.015;

            ctx.save();
            ctx.globalAlpha = p.alpha;
            ctx.fillStyle = '#e8f4ff';
            ctx.beginPath();
            ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
            ctx.fill();
            ctx.restore();

            p.y += p.speed;
            p.x += Math.sin(p.phase) * 0.8 + p.drift;

            if (p.y > this.height + p.r * 2) {
                Object.assign(p, this._makeParticle(false));
            }
        }
    }

    /** Рисует лучи солнца (для «ясно») */
    _drawSunRays() {
        const ctx = this.ctx;
        const cx = this.width * 0.72;
        const cy = this.height * 0.15;
        const time = performance.now() * 0.0003;

        for (let i = 0; i < 12; i++) {
            const angle = (i / 12) * Math.PI * 2 + time;
            const r1 = 60 + Math.sin(time * 2 + i) * 8;
            const r2 = 110 + Math.sin(time * 1.5 + i) * 15;
            const alpha = 0.06 + Math.sin(time + i * 0.5) * 0.02;

            ctx.save();
            ctx.strokeStyle = `rgba(255, 210, 100, ${alpha})`;
            ctx.lineWidth = 3 + Math.sin(time + i) * 1.5;
            ctx.beginPath();
            ctx.moveTo(cx + Math.cos(angle) * r1, cy + Math.sin(angle) * r1);
            ctx.lineTo(cx + Math.cos(angle) * r2, cy + Math.sin(angle) * r2);
            ctx.stroke();
            ctx.restore();
        }

        // Само солнце — желтоватый круг с мягким glow
        const grd = ctx.createRadialGradient(cx, cy, 0, cx, cy, 55);
        grd.addColorStop(0,   'rgba(255, 230, 100, 0.55)');
        grd.addColorStop(0.5, 'rgba(255, 180, 50,  0.20)');
        grd.addColorStop(1,   'rgba(255, 140, 20,  0)');
        ctx.beginPath();
        ctx.arc(cx, cy, 55, 0, Math.PI * 2);
        ctx.fillStyle = grd;
        ctx.fill();
    }

    /** Рисует блики-пылинки (для «ясно») */
    _drawClearParticles() {
        const ctx = this.ctx;
        const time = performance.now() * 0.001;

        for (let i = 0; i < this.particles.length; i++) {
            const p = this.particles[i];
            p.life++;
            p.phase += 0.02;
            const a = p.alpha * (0.5 + 0.5 * Math.sin(p.phase));

            ctx.save();
            ctx.globalAlpha = a;
            ctx.fillStyle = '#ffe082';
            ctx.beginPath();
            ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
            ctx.fill();
            ctx.restore();

            p.x += p.speedX;
            p.y += p.speedY;

            if (p.life > p.maxLife || p.y < -10 || p.x < -10 || p.x > this.width + 10) {
                Object.assign(p, this._makeParticle(true));
            }
        }
    }

    /** Рисует облака (для «облачно», «переменная облачность», «пасмурно») */
    _drawClouds() {
        const ctx = this.ctx;

        for (let i = 0; i < this.particles.length; i++) {
            const p = this.particles[i];

            ctx.save();
            ctx.globalAlpha = p.alpha;
            ctx.fillStyle = '#c8d8e8';

            // Облако из нескольких окружностей
            const cx = p.x;
            const cy = p.y;
            const hw = p.w / 2;
            const hh = p.h / 2;

            ctx.beginPath();
            ctx.ellipse(cx,        cy,        hw * 0.6, hh * 0.8, 0, 0, Math.PI * 2);
            ctx.ellipse(cx + hw * 0.35, cy - hh * 0.2, hw * 0.55, hh * 0.75, 0, 0, Math.PI * 2);
            ctx.ellipse(cx - hw * 0.35, cy - hh * 0.1, hw * 0.50, hh * 0.65, 0, 0, Math.PI * 2);
            ctx.ellipse(cx + hw * 0.65, cy + hh * 0.1, hw * 0.40, hh * 0.55, 0, 0, Math.PI * 2);
            ctx.ellipse(cx - hw * 0.60, cy + hh * 0.15,hw * 0.38, hh * 0.50, 0, 0, Math.PI * 2);
            ctx.fill();
            ctx.restore();

            p.x -= p.speed;

            if (p.x + p.w < -50) {
                p.x = this.width + p.w / 2 + 50;
                p.y = 20 + Math.random() * (this.height * 0.45);
            }
        }
    }

    /** Рисует качающиеся деревья. Амплитуда = скорость ветра из API */
    _drawTrees() {
        const ctx   = this.ctx;
        const t     = performance.now() * 0.001;
        const wind  = Math.min(this.windSpeed / 15, 1); // нормируем 0..1
        const count = Math.round(4 + this.width / 260);
        const baseY = this.height;

        for (let i = 0; i < count; i++) {
            const x      = (this.width / (count + 1)) * (i + 1);
            const h      = 90 + (i % 3) * 30;       // высота дерева
            const phase  = i * 1.3;
            const sway   = Math.sin(t * 0.8 + phase) * wind * 18; // наклон верхушки
            const alpha  = 0.55 + (i % 2) * 0.12;

            ctx.save();
            ctx.globalAlpha = alpha;

            // Ствол
            ctx.strokeStyle = '#2d1f0e';
            ctx.lineWidth   = 5 + (i % 3) * 2;
            ctx.lineCap     = 'round';
            ctx.beginPath();
            ctx.moveTo(x, baseY);
            // Кубическая кривая: ствол отклоняется к верхушке по ветру
            ctx.bezierCurveTo(
                x + sway * 0.2, baseY - h * 0.4,
                x + sway * 0.6, baseY - h * 0.7,
                x + sway,       baseY - h
            );
            ctx.stroke();

            // Крона — три эллипса разного размера со смещением по ветру
            const foliageColor = this.type === 'snow'
                ? 'rgba(220,235,255,0.7)'
                : (this.localHour >= 19 || this.localHour < 6)
                    ? 'rgba(20,40,20,0.85)'
                    : 'rgba(30,80,30,0.75)';

            ctx.fillStyle = foliageColor;
            [[0, 0, 28, 22], [14, -10, 22, 18], [-14, -8, 22, 18]].forEach(([dx, dy, rw, rh]) => {
                ctx.beginPath();
                ctx.ellipse(x + sway + dx, baseY - h + dy, rw, rh, 0, 0, Math.PI * 2);
                ctx.fill();
            });

            // Снег на кроне
            if (this.type === 'snow') {
                ctx.fillStyle = 'rgba(240,248,255,0.55)';
                ctx.beginPath();
                ctx.ellipse(x + sway, baseY - h - 5, 20, 8, 0, 0, Math.PI * 2);
                ctx.fill();
            }

            ctx.restore();
        }
    }

    /** Рисует аудиовизуализатор — анимированная синусоида (без Web Audio API) */
    _drawVisualizer() {
        const ctx  = this.ctx;
        const W    = this.width;
        const barH = 38;
        const y0   = this.height - barH - 4;
        const t    = performance.now() * 0.002;

        const colors = {
            'clear': ['#ffe082','#ffa726'], 'snow': ['#b3e5fc','#4fc3f7'],
            'thunder': ['#ce93d8','#9c27b0'], 'rain': ['#81d4fa','#0288d1'],
            'light-rain': ['#80deea','#00acc1'], 'partly-cloudy': ['#fff9c4','#f9a825'],
            'cloudy': ['#b0bec5','#607d8b'], 'overcast': ['#90a4ae','#455a64']
        };
        const [c1, c2] = colors[this.type] ?? ['#4fc3f7','#0288d1'];
        const wGrad = ctx.createLinearGradient(0, 0, W, 0);
        wGrad.addColorStop(0, c1); wGrad.addColorStop(0.5, c2); wGrad.addColorStop(1, c1);

        ctx.save();
        ctx.globalAlpha = 0.5;
        ctx.strokeStyle = wGrad;
        ctx.lineWidth   = 1.5;
        ctx.beginPath();
        for (let x = 0; x <= W; x += 2) {
            const amp = barH * 0.35 * (0.6 + 0.4 * Math.sin(t * 0.7));
            const y   = y0 + amp * Math.sin((x / W) * Math.PI * 8 + t)
                           + amp * 0.4 * Math.sin((x / W) * Math.PI * 14 + t * 1.3);
            x === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y);
        }
        ctx.stroke();
        ctx.restore();
    }

    /** Рисует эффект молнии при грозе */
    _drawLightning() {
        const ctx = this.ctx;
        const ln  = this._lightning;

        ln.timer++;
        // Примерно раз в 3–5 секунд (при 60fps)
        if (ln.timer > 180 + Math.random() * 120) {
            ln.active = true;
            ln.alpha  = 1;
            ln.timer  = 0;
            this._lightningPoints = this._makeLightningPath();
        }

        if (ln.active) {
            // Вспышка-оверлей
            ctx.save();
            ctx.fillStyle = `rgba(200, 220, 255, ${ln.alpha * 0.15})`;
            ctx.fillRect(0, 0, this.width, this.height);
            ctx.restore();

            // Сам зигзаг молнии
            if (this._lightningPoints && ln.alpha > 0.3) {
                ctx.save();
                ctx.strokeStyle = `rgba(220, 230, 255, ${ln.alpha})`;
                ctx.lineWidth = 1.5 + ln.alpha * 2;
                ctx.shadowColor = 'rgba(180, 210, 255, 0.9)';
                ctx.shadowBlur = 15;
                ctx.beginPath();
                this._lightningPoints.forEach((pt, idx) =>
                    idx === 0 ? ctx.moveTo(pt.x, pt.y) : ctx.lineTo(pt.x, pt.y)
                );
                ctx.stroke();
                ctx.restore();
            }

            ln.alpha -= 0.07;
            if (ln.alpha <= 0) ln.active = false;
        }
    }

    /** Генерирует случайный зигзаг молнии */
    _makeLightningPath() {
        const pts = [];
        let x = this.width * (0.3 + Math.random() * 0.4);
        let y = 0;
        pts.push({ x, y });
        while (y < this.height * 0.65) {
            x += (Math.random() - 0.5) * 80;
            y += 30 + Math.random() * 40;
            pts.push({ x, y });
        }
        return pts;
    }
}


/* =========================================================================
   AudioManager — управление фоновым звуком
   ========================================================================= */

const AudioManager = {
    /** @type {HTMLAudioElement} */
    _el: null,

    /** @type {boolean} */
    _enabled: true,

    /** @type {string|null} */
    _currentKey: null,

    /** @param {HTMLAudioElement} el */
    init(el) {
        this._el = el;
        // Восстанавливаем сохранённые настройки
        this._enabled = (localStorage.getItem('soundEnabled') ?? 'true') === 'true';
        const savedVol = parseFloat(localStorage.getItem('volume') ?? '0.4');
        this._el.volume = savedVol;

        // Синхронизируем слайдер с сохранённым значением
        const slider = document.getElementById('volumeSlider');
        if (slider) {
            slider.value = savedVol;
            slider.setAttribute('aria-valuenow', savedVol);
        }

        // Синхронизируем кнопку звука
        const btn = document.getElementById('soundToggle');
        if (btn) {
            btn.setAttribute('aria-pressed', this._enabled ? 'true' : 'false');
            btn.setAttribute(
                'aria-label',
                this._enabled
                    ? 'Звук включён, нажмите для отключения'
                    : 'Звук отключён, нажмите для включения'
            );
            btn.querySelector('.ctrl-icon').textContent = this._enabled ? '🔊' : '🔇';
        }
    },

    /**
     * Воспроизводит фоновый звук для указанного ключа погоды.
     * @param {string} key — ключ из CONFIG.SOUNDS
     */
    play(key) {
        if (!this._enabled) return;
        const src = CONFIG.SOUNDS[key];
        if (!src || key === this._currentKey) return;

        this._currentKey = key;
        this._el.src = src;
        this._el.volume = parseFloat(document.getElementById('volumeSlider')?.value ?? 0.4);
        this._el.play().catch(err => {
            console.info('[AudioManager] Автовоспроизведение заблокировано браузером:', err.message);
        });

        // Обновляем статус в аудиопанели (ARIA aria-live)
        const statusEl = document.getElementById('audioStatusText');
        if (statusEl) {
            statusEl.textContent = `▶ ${CONFIG.SOUND_NAMES[key] ?? key}`;
            statusEl.classList.add('is-playing');
        }
    },

    /** Ставит звук на паузу */
    pause() {
        this._el?.pause();
        const statusEl = document.getElementById('audioStatusText');
        if (statusEl) {
            statusEl.textContent = 'На паузе';
            statusEl.classList.remove('is-playing');
        }
    },

    /** Переключает включение/выключение */
    toggle() {
        this._enabled = !this._enabled;
        localStorage.setItem('soundEnabled', this._enabled);
        const btn = document.getElementById('soundToggle');

        if (this._enabled) {
            btn.setAttribute('aria-pressed', 'true');
            btn.setAttribute('aria-label', 'Звук включён, нажмите для отключения');
            btn.querySelector('.ctrl-icon').textContent = '🔊';
            // Сбрасываем _currentKey чтобы play() не пропустил уже установленный трек
            if (this._currentKey) { const k = this._currentKey; this._currentKey = null; this.play(k); }
        } else {
            btn.setAttribute('aria-pressed', 'false');
            btn.setAttribute('aria-label', 'Звук отключён, нажмите для включения');
            btn.querySelector('.ctrl-icon').textContent = '🔇';
            this.pause();
        }
    },

    /**
     * Устанавливает громкость.
     * @param {number} val — от 0 до 1
     */
    setVolume(val) {
        if (this._el) this._el.volume = val;
        localStorage.setItem('volume', val);
        // Обновляем ARIA значение для скринридеров
        const slider = document.getElementById('volumeSlider');
        if (slider) slider.setAttribute('aria-valuenow', val);
    }
};


/* =========================================================================
   FavoritesStore — сохранение избранных городов
   ========================================================================= */

const FavoritesStore = {
    KEY: 'favoriteCities',

    /** @returns {string[]} */
    getAll() {
        try {
            return JSON.parse(localStorage.getItem(this.KEY) ?? '[]');
        } catch {
            return [];
        }
    },

    /** @param {string[]} cities */
    _save(cities) {
        localStorage.setItem(this.KEY, JSON.stringify(cities));
    },

    /**
     * @param {string} city
     * @returns {boolean} true, если город добавлен (не дублировался)
     */
    add(city) {
        const normalized = city.trim();
        if (!normalized) return false;
        const cities = this.getAll();
        if (cities.includes(normalized)) return false;
        cities.push(normalized);
        this._save(cities);
        return true;
    },

    /** @param {string} city */
    remove(city) {
        const cities = this.getAll().filter(c => c !== city);
        this._save(cities);
    }
};


/* =========================================================================
   WeatherAPI — работа с OpenWeatherMap API
   ========================================================================= */

const WeatherAPI = {
    /**
     * Запрашивает прогноз погоды по названию города.
     * @param {string} city
     * @param {'metric'|'imperial'} units
     * @returns {Promise<Object>}
     */
    async forecast(city, units) {
        const url = `${CONFIG.BASE_URL}appid=${CONFIG.API_KEY}&q=${encodeURIComponent(city)}&units=${units}&lang=ru`;
        const response = await fetch(url);

        if (!response.ok) {
            if (response.status === 404) {
                throw new Error('Город не найден. Проверьте название или попробуйте ввести его латиницей.');
            }
            if (response.status === 401) {
                throw new Error('Ошибка авторизации API. Обратитесь к администратору.');
            }
            throw new Error(`Ошибка сервера: ${response.status}`);
        }

        const data = await response.json();
        if (data.cod !== '200') {
            throw new Error('Не удалось получить корректные данные о погоде.');
        }
        return data;
    },

    /**
     * Определяет город по координатам (обратное геокодирование).
     * @param {number} lat
     * @param {number} lon
     * @returns {Promise<string>} — название города
     */
    async cityFromCoords(lat, lon) {
        const url = `${CONFIG.GEO_URL}lat=${lat}&lon=${lon}&limit=1&appid=${CONFIG.API_KEY}`;
        const response = await fetch(url);
        if (!response.ok) throw new Error('Не удалось определить город по координатам.');
        const data = await response.json();
        if (!data.length) throw new Error('Город не найден по вашим координатам.');
        // Возвращаем русское название, если есть, иначе английское
        return data[0].local_names?.ru ?? data[0].name;
    }
};


/* =========================================================================
   UI — обновление DOM, доступность
   ========================================================================= */

const UI = {
    /** @type {HTMLElement} */
    weatherInfo: null,

    /** @type {HTMLElement} */
    loadingStatus: null,

    /** @type {HTMLElement} */
    cityError: null,

    /** @type {HTMLElement} */
    favoritesList: null,

    /** @type {HTMLElement} */
    favoritesSection: null,

    /** Инициализируем ссылки на элементы */
    init() {
        this.weatherInfo      = document.getElementById('weatherInfo');
        this.loadingStatus    = document.getElementById('loadingStatus')   ?? { textContent:'', classList:{add:()=>{},remove:()=>{}} };
        this.cityError        = document.getElementById('cityError')       ?? { textContent:'' };
        this.favoritesList    = document.getElementById('favoritesList');
        this.favoritesSection = document.getElementById('favoritesSection');
    },

    /**
     * Показывает статус загрузки.
     * @param {string} msg
     */
    showLoading(msg) {
        this.loadingStatus.textContent = msg;
        this.loadingStatus.classList.add('is-loading');
        // Очищаем предыдущие результаты, чтобы не путать скринридеры
        this.weatherInfo.innerHTML = '';
    },

    /** Скрывает индикатор загрузки */
    hideLoading() {
        this.loadingStatus.textContent = '';
        this.loadingStatus.classList.remove('is-loading');
    },

    /**
     * Показывает сообщение об ошибке в поле города.
     * @param {string} msg
     */
    showError(msg) {
        this.hideLoading();
        const input = document.getElementById('cityInput');
        if (input) {
            input.setAttribute('aria-invalid', 'true');
            input.classList.add('has-error');
        }
        this.cityError.textContent = msg;
        // Показываем ошибку в основной области — иначе пользователь не заметит
        this.weatherInfo.innerHTML =
            '<p style="color:var(--danger);padding:1rem 0;font-size:1rem;" role="alert">⚠️ ' + msg + '</p>';
    },

    /** Сбрасывает ошибку поля города */
    clearError() {
        const input = document.getElementById('cityInput');
        if (input) {
            input.setAttribute('aria-invalid', 'false');
            input.classList.remove('has-error');
        }
        this.cityError.textContent = '';
    },

    /**
     * Отображает карточки погоды.
     * @param {Object[]} forecasts — массив обогащённых объектов прогноза
     * @param {'metric'|'imperial'} units
     * @param {string} cityName
     */
    renderCards(forecasts, units, cityName) {
        this.hideLoading();
        const tempSign  = units === 'metric' ? '°C' : '°F';
        const speedSign = units === 'metric' ? 'м/с' : 'mph';

        const html = forecasts.map((f, idx) => {
            const key      = this._matchKey(f.weather[0].description);
            const icon     = CONFIG.ICONS[key]   ?? '❓';
            const advice   = CONFIG.ADVICE[key]  ?? 'Оденьтесь по погоде.';
            const quotes   = CONFIG.QUOTES[key];
            const quote    = quotes
                ? quotes[Math.floor(Math.random() * quotes.length)]
                : 'Переменная погода.';
            const scene    = CONFIG.WEATHER_SCENE[key] ?? 'default';

            const temp      = f.main.temp.toFixed(0);
            const tempMax   = f.main.temp_max.toFixed(0);
            const tempMin   = f.main.temp_min.toFixed(0);
            const feels     = f.main.feels_like.toFixed(0);
            const humidity  = f.main.humidity;
            const pressure  = f.main.pressure;
            const windSpeed = f.wind.speed.toFixed(1);
            const windDir   = this._degToCompass(f.wind.deg);
            const precip    = ((f.rain?.['3h'] ?? f.snow?.['3h'] ?? 0)).toFixed(1);
            const visibility = f.visibility
                ? `${(f.visibility / 1000).toFixed(1)} км`
                : 'н/д';

            const forecastDate = new Date((f.dt + f._tzOffset) * 1000);
            const weekday = forecastDate.toLocaleDateString('ru-RU', {
                weekday: 'long', timeZone: 'UTC'
            });
            // Текущее время города — чистая арифметика, без Intl/toLocaleTimeString
            const _nowSec = Math.floor(Date.now() / 1000) + f._tzOffset;
            const _hh = String(Math.floor(_nowSec / 3600) % 24).padStart(2,'0');
            const _mm = String(Math.floor(_nowSec / 60) % 60).padStart(2,'0');
            const timeStr = _hh + ':' + _mm;
            const dayName  = f._dayName ?? '';
            const desc     = f.weather[0].description;

            // Каждая карточка получает data-cond для CSS-стилизации полоски
            // и aria-атрибуты для скринридеров
            return `
            <article class="weather-card"
                     data-cond="${key ?? ''}"
                     data-scene="${scene}"
                     aria-label="Прогноз на ${dayName}: ${weekday}, ${desc}, ${temp}${tempSign}">
                <div class="card-header">
                    <div>
                        <div class="card-day-name">${dayName}</div>
                        <div class="card-weekday">${weekday}</div>
                        <div class="card-city">
                            <!-- aria-hidden: дублирует видимый текст заголовка страницы -->
                            <span aria-hidden="true">📍</span> ${cityName}
                        </div>
                    </div>
                    <div class="card-time" aria-label="Время прогноза: ${timeStr} по местному времени">
                        ${timeStr}<br>
                        <span style="font-size:0.7rem; opacity:0.6">местное</span>
                    </div>
                </div>

                <div class="card-main">
                    <!-- aria-hidden: значение температуры и описание есть в тексте ниже и в aria-label карточки -->
                    <span class="card-icon" aria-hidden="true">${icon}</span>
                    <div>
                        <div class="card-temp">${temp}<span style="font-size:1.4rem">${tempSign}</span></div>
                        <div class="card-desc">${desc}</div>
                    </div>
                </div>

                <div class="card-minmax" aria-label="Максимум ${tempMax}${tempSign}, минимум ${tempMin}${tempSign}">
                    <span class="max">↑ ${tempMax}${tempSign}</span>
                    <span class="min">↓ ${tempMin}${tempSign}</span>
                </div>

                <div class="card-feels" aria-label="Ощущается как ${feels}${tempSign}">
                    Ощущается как <strong>${feels}${tempSign}</strong>
                </div>

                <!-- Сетка параметров: role="table" не нужен, используем описательные aria-label -->
                <dl class="card-params">
                    <div class="param-item">
                        <dt class="param-label">Влажность</dt>
                        <dd class="param-value">${humidity}%</dd>
                    </div>
                    <div class="param-item">
                        <dt class="param-label">Давление</dt>
                        <dd class="param-value">${pressure} гПа</dd>
                    </div>
                    <div class="param-item">
                        <dt class="param-label">Ветер</dt>
                        <dd class="param-value">${windSpeed} ${speedSign} ${windDir}</dd>
                    </div>
                    <div class="param-item">
                        <dt class="param-label">Осадки / 3ч</dt>
                        <dd class="param-value">${precip} мм</dd>
                    </div>
                    <div class="param-item">
                        <dt class="param-label">Видимость</dt>
                        <dd class="param-value">${visibility}</dd>
                    </div>
                    <div class="param-item">
                        <dt class="param-label">Облачность</dt>
                        <dd class="param-value">${f.clouds?.all ?? 'н/д'}%</dd>
                    </div>
                </dl>

                <blockquote class="card-quote" cite="Описание погоды">
                    <span aria-hidden="true">💬</span> ${quote}
                </blockquote>

                <div class="card-advice" role="note" aria-label="Совет по одежде: ${advice}">
                    ${advice}
                </div>
            </article>`;
        }).join('');

        this.weatherInfo.innerHTML = html;

        // После рендера — передаём фокус в первую карточку
        // чтобы скринридер начал зачитывать результат
        const firstCard = this.weatherInfo.querySelector('.weather-card');
        if (firstCard) {
            firstCard.setAttribute('tabindex', '-1');
            firstCard.focus({ preventScroll: false });
        }
    },

    /**
     * Обновляет список избранных городов в DOM.
     */
    renderFavorites() {
        const cities = FavoritesStore.getAll();

        if (cities.length === 0) {
            this.favoritesSection.classList.remove('is-visible');
            return;
        }
        this.favoritesSection.classList.add('is-visible');

        this.favoritesList.innerHTML = cities.map(city => `
            <div class="fav-item" role="listitem">
                <button class="fav-city-btn"
                        type="button"
                        data-city="${city}"
                        aria-label="Показать погоду для ${city}">
                    ${city}
                </button>
                <button class="fav-remove-btn"
                        type="button"
                        data-city="${city}"
                        aria-label="Удалить ${city} из избранных">
                    ✕
                </button>
            </div>
        `).join('');
    },

    /**
     * Находит ключ погоды по описанию из API.
     * Использует поиск подстроки: описание OpenWeatherMap содержит
     * один из ключей CONFIG.WEATHER_KEYS.
     * @param {string} description
     * @returns {string|undefined}
     */
    _matchKey(description) {
        const desc = description.toLowerCase();
        // Ищем сначала более длинные ключи (например, «небольшой дождь» раньше «дождь»)
        return CONFIG.WEATHER_KEYS
            .slice()
            .sort((a, b) => b.length - a.length)
            .find(k => desc.includes(k));
    },

    /**
     * Переводит градусы направления ветра в сокращённое название стороны света.
     * @param {number} deg
     * @returns {string}
     */
    _degToCompass(deg) {
        const dirs = ['С', 'ССВ', 'СВ', 'ВСВ', 'В', 'ВЮВ', 'ЮВ', 'ЮЮВ',
                      'Ю', 'ЮЮЗ', 'ЮЗ', 'ЗЮЗ', 'З', 'ЗСЗ', 'СЗ', 'ССЗ'];
        const idx = Math.round(((deg % 360) < 0 ? deg + 360 : deg) / 22.5) % 16;
        return dirs[idx];
    }
};


/* =========================================================================
   App — инициализация и главная логика
   ========================================================================= */

const App = {
    /** @type {'metric'|'imperial'} */
    units: 'metric',

    /** @type {WeatherScene} */
    scene: null,

    init() {
        // Инициализация модулей
        UI.init();
        AudioManager.init(document.getElementById('audio-player'));

        // Canvas-анимация
        const canvas = document.getElementById('weather-canvas');
        this.scene = canvas ? new WeatherScene(canvas) : { setWeather(){}, stop(){}, start(){} };
        if (canvas) window._weatherScene = this.scene;
        window._weatherScene = this.scene; // для AudioManager
        this.scene.setWeather('default');

        // Восстанавливаем тему
        this._restoreTheme();

        // Восстанавливаем единицы
        const savedUnits = localStorage.getItem('units') ?? 'metric';
        this._setUnits(savedUnits);

        // Загружаем избранные
        UI.renderFavorites();

        // Привязываем события
        this._bindEvents();
    },

    _bindEvents() {
        // Поиск погоды
        document.getElementById('searchBtn')?.addEventListener('click', () => this._search());

        // Enter в поле ввода
        document.getElementById('cityInput')?.addEventListener('keydown', e => {
            if (e.key === 'Enter') {
                e.preventDefault();
                this._search();
            }
        });

        // Геолокация
        document.getElementById('geoBtn')?.addEventListener('click', () => this._geolocate());

        // Кнопка очистки поля
        const clearBtn = document.getElementById('clearBtn');
        const cityInput = document.getElementById('cityInput');
        if (clearBtn && cityInput) {
            cityInput.addEventListener('input', () => {
                clearBtn.style.display = cityInput.value ? 'flex' : 'none';
            });
            clearBtn.addEventListener('click', () => {
                cityInput.value = '';
                clearBtn.style.display = 'none';
                cityInput.focus();
            });
        }

        // Единицы измерения
        document.getElementById('unitC')?.addEventListener('click', () => this._setUnits('metric'));
        document.getElementById('unitF')?.addEventListener('click', () => this._setUnits('imperial'));

        // Тема
        document.getElementById('themeToggle')?.addEventListener('click', () => this._toggleTheme());

        // Звук (вкл/выкл)
        document.getElementById('soundToggle')?.addEventListener('click', () => AudioManager.toggle());

        // Громкость
        document.getElementById('volumeSlider')?.addEventListener('input', e => {
            AudioManager.setVolume(parseFloat(e.target.value));
        });

        // Избранные города: клик по городу или кнопке удаления
        document.getElementById('favoritesList')?.addEventListener('click', e => {
            const cityBtn   = e.target.closest('.fav-city-btn');
            const removeBtn = e.target.closest('.fav-remove-btn');

            if (cityBtn) {
                document.getElementById('cityInput').value = cityBtn.dataset.city;
                this._search();
            }
            if (removeBtn) {
                FavoritesStore.remove(removeBtn.dataset.city);
                UI.renderFavorites();
                // Сообщаем скринридерам (через aria-live региона загрузки)
                UI.loadingStatus.textContent = `Город «${removeBtn.dataset.city}» удалён из избранных.`;
                setTimeout(() => { UI.loadingStatus.textContent = ''; }, 3000);
            }
        });

        // Добавление в избранное
        document.getElementById('addFavoriteBtn')?.addEventListener('click', () => {
            const city = document.getElementById('cityInput').value.trim();
            if (!city) {
                UI.showError('Сначала введите название города.');
                document.getElementById('cityInput').focus();
                return;
            }
            const added = FavoritesStore.add(city);
            UI.renderFavorites();
            UI.loadingStatus.textContent = added
                ? `«${city}» добавлен в избранные.`
                : `«${city}» уже есть в избранных.`;
            setTimeout(() => { UI.loadingStatus.textContent = ''; }, 3000);
        });
    },

    /** Запускает запрос к API и обновляет интерфейс */
    async _search() {
        const city   = document.getElementById('cityInput').value.trim();
        const period = document.getElementById('periodSelect').value;

        UI.clearError();

        if (!city) {
            UI.showError('Пожалуйста, введите название города.');
            document.getElementById('cityInput').focus();
            return;
        }

        UI.showLoading(`Загружаем прогноз для «${city}»…`);

        try {
            const data      = await WeatherAPI.forecast(city, this.units);
            const forecasts = this._selectForecasts(data, period);

            if (forecasts.length === 0) {
                UI.showError('Нет прогнозов для выбранного периода.');
                return;
            }

            // Определяем доминирующий тип погоды для сцены и звука
            const dominantDesc = forecasts[0].weather[0].description;
            const key = UI._matchKey(dominantDesc);

            // Обновляем Canvas-сцену и data-атрибут <body>
            const scene     = CONFIG.WEATHER_SCENE[key] ?? 'default';
            const f0        = forecasts[0];
            const tzOff     = data.city.timezone;
            // Текущее время в городе (не время прогнозного слота)
            const localHour = Math.floor((Date.now() / 1000 + tzOff) / 3600) % 24;
            const windSpeed = f0.wind?.speed ?? 3;
            document.body.dataset.weather = scene;
            this.scene.setWeather(scene, localHour, windSpeed);

            // Запускаем звук
            AudioManager.play(key);

            // Рендерим карточки
            UI.renderCards(forecasts, this.units, data.city.name);

        } catch (err) {
            console.error('[App._search]', err);
            UI.showError(err.message ?? 'Не удалось получить данные о погоде.');
        }
    },

    /** Определяет местоположение пользователя через Geolocation API */
    _geolocate() {
        if (!navigator.geolocation) {
            UI.showError('Ваш браузер не поддерживает определение местоположения.');
            return;
        }
        UI.showLoading('Определяем ваше местоположение…');

        navigator.geolocation.getCurrentPosition(
            async ({ coords }) => {
                try {
                    const city = await WeatherAPI.cityFromCoords(coords.latitude, coords.longitude);
                    document.getElementById('cityInput').value = city;
                    UI.hideLoading();
                    this._search();
                } catch (err) {
                    UI.showError(err.message);
                }
            },
            err => {
                const msgs = {
                    1: 'Доступ к геолокации запрещён. Разрешите доступ в настройках браузера.',
                    2: 'Не удалось определить местоположение.',
                    3: 'Превышено время ожидания геолокации.'
                };
                UI.showError(msgs[err.code] ?? 'Ошибка геолокации.');
            },
            { timeout: 8000 }
        );
    },

    /**
     * Выбирает прогнозы из списка API по заданному периоду.
     * @param {Object} data — ответ API
     * @param {'today'|'tomorrow'|'3days'} period
     * @returns {Object[]}
     */
    _selectForecasts(data, period) {
        const tzOffset = data.city.timezone;
        const list     = data.list;
        const now      = new Date();
        const selected = [];

        const dayMatch = (forecast, targetDate) => {
            const d = new Date((forecast.dt + tzOffset) * 1000);
            return (
                d.getUTCDate()     === targetDate.getUTCDate() &&
                d.getUTCMonth()    === targetDate.getUTCMonth() &&
                d.getUTCFullYear() === targetDate.getUTCFullYear()
            );
        };

        const getBestForecast = (date, dayName) => {
            const dayList = list.filter(f => dayMatch(f, date));
            let pick;
            if (dayList.length > 0) {
                // Берём прогноз около 12:00 по местному времени (середина дня)
                pick = dayList.reduce((best, f) => {
                    const fHour = new Date((f.dt + tzOffset) * 1000).getUTCHours();
                    const bHour = new Date((best.dt + tzOffset) * 1000).getUTCHours();
                    return Math.abs(fHour - 12) < Math.abs(bHour - 12) ? f : best;
                }, dayList[0]);
            } else {
                // Фолбэк (как в оригинале): нет прогнозов на этот день —
                // берём следующий доступный прогноз после текущего момента
                pick = list.find(f => (f.dt + tzOffset) * 1000 > now.getTime())
                    ?? list[0];
            }
            if (!pick) return null;
            return { ...pick, _dayName: dayName, _tzOffset: tzOffset };
        };

        if (period === 'today') {
            const f = getBestForecast(now, 'сегодня');
            if (f) selected.push(f);
        } else if (period === 'tomorrow') {
            const tom = new Date(now);
            tom.setDate(now.getDate() + 1);
            const f = getBestForecast(tom, 'завтра');
            if (f) selected.push(f);
        } else if (period === '3days') {
            const names = ['сегодня', 'завтра', 'послезавтра'];
            for (let i = 0; i < 3; i++) {
                const d = new Date(now);
                d.setDate(now.getDate() + i);
                const f = getBestForecast(d, names[i]);
                if (f) selected.push(f);
            }
        }
        return selected;
    },

    /**
     * Устанавливает единицы измерения и обновляет ARIA-состояния кнопок.
     * @param {'metric'|'imperial'} val
     */
    _setUnits(val) {
        this.units = val;
        localStorage.setItem('units', val);

        const btnC = document.getElementById('unitC');
        const btnF = document.getElementById('unitF');
        const isMetric = (val === 'metric');

        btnC.setAttribute('aria-pressed', isMetric  ? 'true' : 'false');
        btnF.setAttribute('aria-pressed', !isMetric ? 'true' : 'false');
        btnC.classList.toggle('unit-btn--active', isMetric);
        btnF.classList.toggle('unit-btn--active', !isMetric);
    },

    /** Переключает тему и обновляет ARIA-состояния */
    _toggleTheme() {
        const body   = document.body;
        const isDark = body.classList.toggle('theme-dark');
        body.classList.toggle('theme-light', !isDark);

        const btn = document.getElementById('themeToggle');
        btn.setAttribute('aria-pressed',  isDark ? 'true' : 'false');
        btn.setAttribute('aria-label',
            isDark
                ? 'Тёмная тема включена, нажмите для переключения на светлую'
                : 'Светлая тема включена, нажмите для переключения на тёмную');
        btn.querySelector('.ctrl-icon').textContent = isDark ? '🌙' : '☀️';
        btn.querySelector('.ctrl-label').textContent = isDark ? 'Тема' : 'Тема';

        localStorage.setItem('theme', isDark ? 'dark' : 'light');
    },

    /** Восстанавливает тему из localStorage */
    _restoreTheme() {
        const saved = localStorage.getItem('theme') ?? 'dark';
        document.body.classList.add(`theme-${saved}`);
        document.body.classList.remove(`theme-${saved === 'dark' ? 'light' : 'dark'}`);

        const btn = document.getElementById('themeToggle');
        if (saved === 'light') {
            btn.setAttribute('aria-pressed', 'false');
            btn.setAttribute('aria-label', 'Светлая тема включена, нажмите для переключения на тёмную');
            btn.querySelector('.ctrl-icon').textContent = '☀️';
        }
    }
};


/* =========================================================================
   Запуск приложения после загрузки DOM
   ========================================================================= */

document.addEventListener('DOMContentLoaded', () => App.init());


/* Совместимость с оригинальным HTML (onclick="getWeather()") */
window.getWeather = function() { App._search(); };
