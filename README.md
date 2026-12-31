<div align="center">

# ZeroShield AdBlock

**Мощный блокировщик рекламы, трекеров, cookie-баннеров, раздражителей и анти-адблока для Chromium-браузеров**

Более 332 000 доменов, 6 000 URL-паттернов и 57 000 косметических правил в нативном движке Manifest V3 (`declarativeNetRequest`) — с нулевой нагрузкой на CPU, обходом анти-адблока, пипеткой элементов и монитором запросов в DevTools.

[![Latest Release](https://img.shields.io/github/v/release/apexFrog/zeroshield-adblock?label=Release&style=for-the-badge&color=111114)](https://github.com/apexFrog/zeroshield-adblock/releases/latest)
[![Download ZIP](https://img.shields.io/badge/Download-ZIP%20Archive-2ea44f?style=for-the-badge&logo=googlechrome&logoColor=white)](https://github.com/apexFrog/zeroshield-adblock/releases/latest/download/ZeroShield-AdBlock-v2.1.0.zip)
[![Manifest V3](https://img.shields.io/badge/Chrome-Manifest%20V3-4285F4?style=for-the-badge&logo=googlechrome&logoColor=white)](#установка-и-запуск)
[![Domains](https://img.shields.io/badge/Domains-332K%2B-e03e3e?style=for-the-badge)](#встроенные-списки-фильтров)

<br>

<img src="assets/preview.png" alt="ZeroShield AdBlock — Настройки и Popup" width="100%" />

---

### Быстрая загрузка

👉 **[Последний релиз (Latest Release)](https://github.com/apexFrog/zeroshield-adblock/releases/latest)**  
📦 **[Скачать готовый ZIP-архив (`ZeroShield-AdBlock-v2.1.0.zip`)](https://github.com/apexFrog/zeroshield-adblock/releases/latest/download/ZeroShield-AdBlock-v2.1.0.zip)**

</div>

---

## Возможности

- **Нативная блокировка Manifest V3 (`declarativeNetRequest`)** — 332 906 уникальных доменов и 6 000 URL-паттернов скомпилированы в 6 670 нативных правил браузера и работают без задержек и лишней нагрузки на CPU.
- **Фокус на рунет и глобальные сети** — объединяет `dns.malw.link`, `RU AdList`, `V3nilla (0.0.0.0)`, `EasyList`, `AdGuard`, `Peter Lowe`, `EasyPrivacy`, `HaGeZi` и `Fanboy`.
- **Блокировка URL-путей со своего же домена** — 6 000 правил перехватывают встроенную рекламу и промо-баннеры, отдаваемые с основного домена сайта (`/i/promo/`, `/offers/`, `/preroll` и др.).
- **Косметическая CSS-фильтрация (57 000+ правил)** — убирает пустые рекламные рамки, Яндекс.Директ, промо-блоки VK, Google Ads и баннеры YouTube (`14 498` селекторов), cookie-плашки (`15 274` селектора EasyList Cookie) и раздражители вроде всплывающих подписок и виджетов чатов (`27 301` селектор Fanboy Annoyances).
- **Скрытие рекламы по тексту (`:has-text`)** — вырезает рекламные карточки по текстовым меткам даже на сайтах с динамически генерируемыми CSS-классами.
- **Анти-адблок, YouTube / Shorts и ChatGPT (`MAIN` world)** — встроенные `+js`-сниппеты из RU AdList обходят заглушки «Отключите AdBlock!», вырезают рекламу в видео, ленте, поиске и **YouTube Shorts** (`reel_watch_sequence` + автопропуск), а также блокируют рекламные карточки в ChatGPT до загрузки страницы (`document_start`).
- **Интерактивная пипетка («Выбрать и скрыть элемент»)** — позволяет кликнуть по любому навязчивому блоку на странице и навсегда скрыть его (правило автоматически сохраняется в «Мои фильтры»).
- **Монитор запросов в DevTools** — встроенная вкладка **ZeroShield Монитор** в инструментах разработчика (`F12`) показывает заблокированные и пропущенные запросы в реальном времени с поиском и добавлением доменов в чёрный/белый список в один клик.
- **Полноценные настройки в тёмной теме** — управление каждым из 8 списков фильтров, белый список сайтов с поиском, редактор «Мои фильтры» (`||domain^`, `0.0.0.0 domain`, `site.ru##.selector`) и **экспертный импорт/экспорт `hosts`-файлов (`0.0.0.0`)** без затрагивания записей с реальными IP.

---

## Встроенные списки фильтров

| Список фильтров | Назначение | Доменов / правил |
| :--- | :--- | ---: |
| **`dns.malw.link` (РФ реклама)** | Чистый список `0.0.0.0` для рунета: Яндекс, VK, Mail.ru, Ozon, WB, Xiaomi и др. | 218 доменов |
| **Системный `hosts` + `V3nilla` (`0.0.0.0`)** | Домены `0.0.0.0` из базы `V3nilla` и локального `hosts` (реальные IP не затрагиваются) | 47 003 домена |
| **RU AdList** | Главный рекламный фильтр для русскоязычных сайтов | 10 719 доменов |
| **EasyList + AdGuard + Peter Lowe** | Глобальные рекламные сети, баннеры и видеореклама | 192 300 доменов |
| **EasyPrivacy** | Аналитика, счётчики, трекеры и телеметрия | 15 782 домена |
| **HaGeZi** | Анти-попапы, всплывающая реклама и дополнительная защита | 66 191 домен |
| **URL-пути рекламы (RU AdList + EasyList)** | Промо-баннеры и прероллы со своего же домена сайта | 6 000 правил |
| **Cookie-баннеры и раздражители (Fanboy)** | Скрипты cookie-плашек, навязчивых чатов и всплывающих подписок | 693 домена |

---

## Установка и запуск

1. Скачайте готовый архив **[ZeroShield-AdBlock-v2.1.0.zip](https://github.com/apexFrog/zeroshield-adblock/releases/latest/download/ZeroShield-AdBlock-v2.1.0.zip)** со страницы **[последнего релиза](https://github.com/apexFrog/zeroshield-adblock/releases/latest)** (или склонируйте репозиторий) и распакуйте в удобную папку:
   ```bash
   git clone https://github.com/apexFrog/zeroshield-adblock.git
   ```
2. Откройте в Chrome / Edge / Brave / Яндекс.Браузере страницу расширений: `chrome://extensions/`.
3. Включите **Режим разработчика** (переключатель в правом верхнем углу).
4. Нажмите **Загрузить распакованное расширение** (*Load unpacked*) и выберите папку `zeroshield-adblock`.
5. Закрепите иконку **ZeroShield AdBlock** на панели расширений.

---

## Обновление баз фильтров

Все базы уже скомпилированы и готовы к работе сразу после установки. Чтобы пересобрать и обновить списки из интернета (и при наличии — из системного `hosts`), выполните в папке проекта:

```bash
python scripts/update_rules.py
```

После завершения скрипта откройте `chrome://extensions/` и нажмите кнопку обновления (**↻**) на карточке **ZeroShield AdBlock**.

---

## Структура проекта

```text
zeroshield-adblock/
├── assets/
│   └── preview.png                        # Превью интерфейса настроек и popup
├── background/
│   └── service_worker.js                  # Service Worker: правила DNR, счётчики, белый список, контекстное меню
├── content/
│   ├── snippets_main.js                   # MAIN-мир: анти-адблок и анти-преролл сниппеты (+js)
│   ├── cosmetic.js                        # Косметическая CSS-фильтрация, cookie-баннеры, :has-text
│   └── picker.js                          # Интерактивная пипетка выбора и скрытия элементов
├── devtools/
│   ├── devtools.html / devtools.js        # Регистрация вкладки ZeroShield в DevTools
│   └── panel.html / panel.css / panel.js  # Панель мониторинга сетевых запросов в реальном времени
├── icons/
│   ├── icon16.png
│   ├── icon48.png
│   └── icon128.png
├── options/
│   ├── options.html / options.css / .js   # Страница настроек, списки фильтров, белый список, импорт hosts
├── popup/
│   ├── popup.html / popup.css / popup.js  # Всплывающее меню расширения со статистикой и переключателями
├── rules/
│   ├── malw_ru.json                       # dns.malw.link (РФ реклама)
│   ├── hosts_local_v3nilla.json           # База 0.0.0.0 hosts + V3nilla
│   ├── ru_adlist.json                     # RU AdList
│   ├── global_ads.json                    # EasyList + AdGuard + Peter Lowe
│   ├── privacy_trackers.json              # EasyPrivacy
│   ├── oisd_popups.json                   # HaGeZi (анти-попапы)
│   ├── url_patterns.json                  # URL-пути рекламы (6 000 правил)
│   ├── annoyances.json                    # Cookie-баннеры и раздражители (сеть)
│   ├── cosmetic_rules.json                # Косметические CSS-правила
│   ├── cookie_annoyances_cosmetic.json    # Косметические правила cookie и раздражителей
│   ├── snippets.json                      # База анти-адблок сниппетов
│   └── meta.json                          # Метаданные и статистика последней сборки
├── scripts/
│   ├── update_rules.py                    # Загрузка и компиляция всех списков в формат Manifest V3
│   └── make_icons.py                      # Генератор иконок расширения
├── manifest.json                          # Конфигурация Chrome Extension (Manifest V3)
├── .gitignore
├── LICENSE
└── README.md
```

---

## Лицензия

[MIT](LICENSE)
