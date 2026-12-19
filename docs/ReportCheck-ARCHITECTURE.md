# ReportCheck — техническая архитектура

Версия 1.1. Согласованная архитектура MVP, включая загрузку образцового DOCX. Код ещё не реализован.
Основные требования и границы — ReportCheck-PROJECT.md.

## 1. Общая схема

Браузер React → REST API FastAPI → сервисы → SQLAlchemy → PostgreSQL.
Сервис проверки получает файл, передаёт ограниченное содержимое анализатору python-docx, сравнивает заголовки с шаблоном в памяти, записывает результат в PostgreSQL, возвращает его frontend.
Сервис шаблонов также использует общий document_reader для импорта образцового DOCX: извлекает заголовки в черновик, не создавая записи. Только явное сохранение пользователем создаёт шаблон и его разделы.
Монолит, синхронные операции SQLAlchemy, один Git-репозиторий. Без микросервисов, очередей, внешнего файлового хранилища и фоновой обработки. Ограничиваем файлы и объём анализа, чтобы синхронная проверка была разумной для локального MVP.

## 2. Репозиторий

    reportcheck/
      frontend/
        src/
          app/
          pages/
          features/
          entities/
          shared/
        public/
        package.json
        package-lock.json
      backend/
        app/
          api/
          core/
          db/
          models/
          schemas/
          services/
          main.py
        alembic/
        tests/
        alembic.ini
        requirements.txt
        .env.example
      docs/
        screenshots/
        ReportCheck-PROJECT.md
        ReportCheck-ARCHITECTURE.md
        ReportCheck-CHECKER.md
        ReportCheck-ROADMAP.md
      .gitignore
      README.md

Стартуем без пустых бесполезных подпапок: добавляем их по мере появления соответствующего кода. Этот перечень — целевое состояние, не требование создавать всё в ЛР1.

### Frontend: упрощённый FSD

Сейчас `src/main.tsx` оборачивает `app/App.tsx` в ThemeProvider и подключает CssBaseline. Тема и глобальные стили находятся в `app/providers/theme.ts`. Ниже показана целевая структура.

    src/
      app/
        router/              таблица маршрутов и guards
        providers/           провайдеры (тема, auth)
        layouts/             PublicLayout, AppLayout
        App.tsx
      pages/
        landing/
        login/
        register/
        check/
        templates/
        template-editor/
        history/
        check-details/
        not-found/
      features/
        auth/                формы и действия входа/регистрации/выхода
        template-editor/     форма, импорт эталона DOCX, редактирование массива разделов
        submit-check/        выбор шаблона/файла, запуск проверки
        delete-template/     подтверждение и удаление
        delete-check/
      entities/
        user/                типы, методы API
        template/            типы и API шаблонов
        check/               типы, API, компонент результата
      shared/
        api/                 единый HTTP-клиент и нормализация ошибок
        ui/                  общие EmptyState, ErrorState, LoadingState
        config/              настройки окружения/пути при необходимости
        lib/                 переиспользуемые утилиты

Импорты: app → pages → features → entities → shared; страницы могут обращаться к entities/shared напрямую. Не создаём циклических зависимостей, не дублируем типы. Слой widgets не нужен. Если компонент используется только на одной странице, сначала держим его рядом с этой страницей.

Состояние: локальные useState/useReducer для форм; AuthContext для текущей сессии. Один клиент запросов; параллельные обновления access token координируются одним общим запросом refresh. После успешной мутации обновляем соответствующий список; при выходе очищаем приватное состояние. Не сохраняем токены в localStorage/sessionStorage. На ЛР1 и ЛР3 используем mock-сервис с теми же TypeScript-типами, что и будущие API, чтобы заменить источник данных, а не переписывать UI.

### Backend: структура по назначению

    app/
      main.py
      api/
        router.py
        dependencies.py
        routes/
          health.py
          auth.py
          templates.py
          checks.py
      core/
        config.py
        security.py
        errors.py
      db/
        base.py
        session.py
      models/
        user.py
        template.py
        template_section.py
        report_check.py
        refresh_session.py
      schemas/
        auth.py
        user.py
        template.py
        check.py
      services/
        auth_service.py
        template_service.py
        template_import_service.py
        check_service.py
        document_reader.py
        structure_matcher.py

API-роуты отвечают за HTTP и валидацию; сервисы — бизнес-правила, SQLAlchemy-запросы и транзакции; models — таблицы и связи; schemas — вход/выход API; db — engine и session; core — конфигурация, безопасность, обработка ошибок. Не создаём отдельный абстрактный generic repository для каждой таблицы: для небольшого проекта достаточно прямых SQLAlchemy-запросов в сервисах. Отделяем чистое сопоставление заголовков от чтения файла и от БД — его можно тестировать без сервера. Для импорта шаблона переиспользуем чтение DOCX, лимиты файла и нормализацию; в отдельном небольшом сервисе формируем черновик, никакого второго парсера.

Сессия БД на запрос, закрывается после запроса. Для синхронного SQLAlchemy выбираем обычные def-обработчики/соответствующий синхронный путь обработки и не блокируем async event loop CPU- и I/O-работой. Создание/изменение шаблона с разделами и сохранение результата — атомарные операции; исключение приводит к rollback.

## 3. Модель данных (5 таблиц)

Использовать UUID или целые идентификаторы; для минимизации сложности фиксируем целочисленный bigint identity. Все даты — timezone-aware UTC, frontend форматирует в локальном времени. Точные SQLAlchemy-типы и миграции реализуем в ЛР2/ЛР4.

### users
- id: PK
- email: varchar(254), not null, unique, нормализованный lowercase адрес
- password_hash: text, not null (никогда не отдаётся API)
- created_at: timestamptz, not null

### templates
- id: PK
- owner_id: FK → users.id, not null
- name: varchar(120), not null
- created_at, updated_at: timestamptz, not null

### template_sections
- id: PK
- template_id: FK → templates.id, not null, ON DELETE CASCADE
- title: varchar(120), not null
- aliases: JSONB, массив строк, not null, default []
- position: integer, not null, нумерация с 1
- UNIQUE(template_id, position)

Каждый элемент шаблона обязателен. Порядок задаётся положением элемента в списке запроса; backend вычисляет position самостоятельно. Для простоты при редактировании заменяем список разделов целиком в одной транзакции. Клиенту не нужны стабильные ID разделов; результат истории не ссылается на эти строки. Удаление и вставка должны выполняться так, чтобы не нарушить уникальность позиции (удалить/flush перед вставкой).

### report_checks
- id: PK
- owner_id: FK → users.id, not null
- template_id: FK → templates.id, nullable, ON DELETE SET NULL
- original_filename: varchar(255), только безопасное отображаемое имя (не путь)
- result: JSONB, not null; версия формата, имя шаблона, ожидаемые разделы, совпадения, отсутствующие, метрики, нарушения порядка
- created_at: timestamptz, not null

Результат — неизменяемый снимок данных на момент проверки. Сохраняет название шаблона и разделов, даже если исходный шаблон изменён/удалён. Не храним оригинальный файл, полный текст отчёта и абсолютные пути. Повторный запуск — новая запись. История доступна по owner_id, а не по наличию template_id.

### refresh_sessions (ЛР4)
- id: PK
- user_id: FK → users.id, not null
- token_hash: уникальный хеш случайного непрозрачного refresh token, not null
- created_at, expires_at: timestamptz, not null
- revoked_at: timestamptz, nullable

Для сессий выбираем ограниченный срок, серверный отзыв и хранение хеша вместо исходного токена. Хеш пароля и хеш случайного токена имеют разные требования: пароль хешируем Argon2id, высокоэнтропийный случайный refresh token — SHA-256. Никаких секретов в README или Git.

### Связи
- users 1 → N templates
- templates 1 → N template_sections
- users 1 → N report_checks
- templates 1 → N report_checks (ссылка nullable после удаления, исторический снимок сохраняется)
- users 1 → N refresh_sessions

Индексы: templates(owner_id), report_checks(owner_id, created_at), refresh_sessions(user_id), unique email и token_hash, уникальная позиция разделов. Удаление пользователя пока не поддерживается API; политику удаления связанных данных определить, если добавим такую функцию. PostgreSQL хранит шаблоны, секции и историю как связанные таблицы; JSONB применяется только для списка алиасов и неизменяемого самодостаточного результата, а не вместо всей реляционной модели.

## 4. REST API

Общий префикс /api/v1. JSON для обычных запросов/ответов. Проверка документа использует multipart/form-data (template_id и file), импорт эталонного DOCX — multipart/form-data (file). Маршруты /api/v1/health и регистрация/вход публичные; refresh/logout работают с cookie сессии, а остальные данные требуют доступа. Идентификатор владельца никогда не принимаем как доверенное поле запроса.

| Метод | Путь относительно /api/v1 | Назначение | Успех |
|---|---|---|---|
| GET | /health | Проверка доступности backend | 200 |
| POST | /auth/register | Создать пользователя, затем явный вход | 201 |
| POST | /auth/login | Выдать access JWT и refresh-cookie | 200 |
| POST | /auth/refresh | Выдать новый access JWT по действующей cookie | 200 |
| POST | /auth/logout | Отозвать сессию и удалить cookie, идемпотентно | 204 |
| GET | /auth/me | Текущий пользователь | 200 |
| GET | /templates | Свои шаблоны | 200 |
| POST | /templates | Создать шаблон и разделы | 201 |
| POST | /templates/import-preview | Разобрать образцовый DOCX и вернуть редактируемый черновик без сохранения | 200 |
| GET | /templates/{id} | Получить шаблон с разделами | 200 |
| PUT | /templates/{id} | Заменить название/список разделов | 200 |
| DELETE | /templates/{id} | Удалить шаблон, сохранить старую историю | 204 |
| POST | /checks | Проверить DOCX и сохранить результат | 201 |
| GET | /checks | История своих проверок, от новых к старым | 200 |
| GET | /checks/{id} | Подробный результат | 200 |
| DELETE | /checks/{id} | Удалить свою проверку | 204 |

Роут /templates/import-preview располагаем до /templates/{id}, чтобы фиксированный путь не интерпретировался как ID. Импорт защищён авторизацией (до ЛР4 — только локальный тестовый режим). PUT полностью заменяет редактируемое содержимое шаблона; PATCH не требуется. Проверки не редактируем, чтобы не искажать фактический результат. Полный CRUD демонстрируем на шаблонах, создание/чтение/удаление — на истории.

### Контракты (без реализации)
Запрос template: name (строка 1–120 символов после trim), sections (массив 1–30 объектов), каждый объект title (1–120) и aliases (0–5 строк по 1–120). Порядок array — порядок разделов. В ответе добавляем id, position, временные поля. Названия/алиасы разных разделов не должны совпадать после нормализации; одинаковые варианты одного раздела можно дедуплицировать.

Ответ import-preview: name_suggestion (имя из безопасного имени файла без расширения, до 120 символов), sections (массив объектов title, aliases=[] в порядке документа), warnings (текстовые предупреждения). Это черновик, не сохраняем его автоматически. При отсутствии распознанных заголовков в непустом текстовом документе возвращаем пустой sections и предупреждение, предлагаем заполнить вручную. При превышении 30 допустимых уникальных заголовков возвращаем 422 с понятной инструкцией сократить образец или собрать шаблон вручную. Те же 400/413/415/422, что и при проверке файла. Frontend заполняет существующую форму нового шаблона, позволяет изменить результат и сохраняет только обычным POST /templates.

Ответ history list: id, template_name, original_filename, created_at, found_count, total_count, coverage_percent, order_ok, passed. Детали результата включают упорядоченные элементы {position, expected_title, aliases, found, matched_title, paragraph_index}, order_violations (пары конфликтующих разделов), algorithm_version. У отсутствующего элемента matched_title и paragraph_index — null. Формат зафиксирован в ReportCheck-CHECKER.md; backend вычисляет значения, frontend не переоценивает результат. Для небольшого MVP возвращаем массив; если потребуется пагинация, добавим limit/offset согласованно.

Ошибки: 400 повреждённый/нечитаемый пакет, 401 нет/истёк access token или недействительная сессия, 403 запрещённое действие/политика доступа, 404 отсутствующий или чужой личный ресурс (не раскрываем его существование), 409 повторный email, 413 превышение лимита размера, 415 неподдерживаемый формат, 422 ошибки полей/нет анализируемого текста. FastAPI может возвращать структурированный detail для ошибок валидации: единый frontend обработчик умеет отображать и текст, и ошибки конкретных полей. 500 — нейтральная ошибка без stack trace клиенту.

## 5. Авторизация и доступ (ЛР4)

- Регистрация — уникальный email, валидация пароля (ориентир минимум 12, максимум 128 символов, без тихого усечения), Argon2id с проверенной библиотекой.
- Access: JWT HS256, секрет из окружения, предлагаемый срок 15 минут; проверяем алгоритм, подпись, exp, sub и sid (ID сессии), при необходимости issuer/audience.
- Refresh: криптографически случайный непрозрачный токен 32 байта, предлагаемый абсолютный срок 7 дней, сервер хранит только его хеш, привязку к пользователю и отзыв. Необязательно делать JWT для refresh: по ЛР4 JWT требуется для access. Для локального MVP refresh не ротируем, отзыв/срок проверяем всегда. Если будем разворачивать публично — отдельно проектируем ротацию, обнаружение повторного использования и защиту от перебора.
- Access используется в Authorization: Bearer и хранится в памяти frontend. Refresh приходит как HttpOnly cookie с SameSite=Strict, без Domain, path=/api/v1/auth; Secure при HTTPS, исключение только для локального loopback HTTP. Не передаём refresh в JSON, не храним токены в localStorage/sessionStorage.
- На старте приложения вызываем refresh, затем me, если есть сессия. Пока ответ неизвестен — loading, а не преждевременный редирект. При истёкшем access делаем один refresh, затем однократно повторяем запрос; при отказе очищаем состояние и переводим на вход. Не повторяем бесконечно, не повторяем мутацию при неоднозначной сетевой ошибке.
- При выходе backend отзывает текущую refresh_sessions запись и очищает cookie. Frontend сбрасывает данные аккаунта. Проверяем активность sid в защищённых запросах, поэтому отзыв сессии прекращает доступ до конца TTL JWT. Если сервер недоступен, клиент очищает токены и сообщает, что серверный отзыв не подтверждён.
- Каждый запрос templates/checks проверяет владельца текущей сессией. Даже при ID чужого шаблона загрузка не должна его использовать.
- Для cookie-эндпоинтов с изменением состояния проверяем точный Origin (отсутствующий/чужой отклоняем) и отдельный обязательный нестандартный заголовок; не полагаемся только на SameSite. Login/logout/refresh — POST. Не разрешаем произвольные origins с credentials.
- Frontend в dev обращается к относительному /api/v1 через Vite proxy на FastAPI (локальный порт 8000). Так браузер работает с одним origin (например, http://localhost:5173). В продакшене — общий HTTPS-origin. Не смешивать localhost и 127.0.0.1 для браузерной сессии. Direct API tests передают требуемые заголовки.
- Не логируем пароли, JWT/refresh, содержимое файлов. Для публичного сервиса понадобятся HTTPS, ограничения числа запросов на вход/проверку, эксплуатационные проверки и дополнительное тестирование; учебный локальный MVP не объявляем production-ready.

До ЛР4 можно использовать локальную dev-only зависимость текущего пользователя с тестовой учёткой для демонстрации CRUD ЛР2; лучше dependency override в тестах и явный локальный режим, по умолчанию выключенный. Не передавать owner_id от клиента. Данный обход удалить до завершения ЛР4, запрещено оставлять в итоговом приложении. Таблица users и FK создаются в ЛР2, auth и refresh_sessions — в ЛР4.

Справочные рекомендации по реализации (проверены при подготовке плана):
- OWASP Password Storage: https://cheatsheetseries.owasp.org/cheatsheets/Password_Storage_Cheat_Sheet.html
- OWASP Session Management: https://cheatsheetseries.owasp.org/cheatsheets/Session_Management_Cheat_Sheet.html
- OWASP CSRF Prevention: https://cheatsheetseries.owasp.org/cheatsheets/Cross-Site_Request_Forgery_Prevention_Cheat_Sheet.html

## 6. Настройки и запуск

Сейчас доступен только frontend (см. [README](../README.md)). Прокси, API и БД ниже описаны для следующих этапов.

Frontend: localhost:5173, Vite proxy: /api → localhost:8000. Backend FastAPI/Uvicorn: localhost:8000, Swagger /docs. PostgreSQL — локальный сервер, отдельная БД reportcheck; тесты используют отдельную тестовую БД. Настройки через окружение и .env.example без секретов: DATABASE_URL, JWT_SECRET, ACCESS_TOKEN_TTL_MINUTES, REFRESH_TOKEN_TTL_DAYS, APP_ENV, TRUSTED_ORIGINS. В реальном .env — локальные значения, не коммитить. Миграции Alembic — единый механизм создания таблиц, не смешивать с ручным созданием на каждом запуске. На первом шаге проверяем окружение, инициализируем Git и .gitignore, создаём frontend и Python-окружение backend/.venv. Серверные зависимости и PostgreSQL подключаем в ЛР2; ненужные пока пакеты не устанавливаем. Зафиксировать lockfile npm и версии Python-пакетов при установке.

Проверки: unit-тесты чистого алгоритма; API-тесты CRUD, импорт эталона без записи до сохранения, состояния ошибок, двух аккаунтов, истёкших/отозванных сессий и загрузки DOCX; вручную весь MVP в браузере. В тестах использовать синтетические документы без персональных данных.

Границы и алгоритм подробнее — ReportCheck-CHECKER.md. Этапы работ — ReportCheck-ROADMAP.md.
