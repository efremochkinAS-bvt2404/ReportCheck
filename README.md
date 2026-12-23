# ReportCheck

Учебное приложение для проверки структуры отчёта DOCX. После регистрации войдите, создайте шаблон вручную или импортируйте образец, исправьте заголовки и сохраните. На странице проверки выберите другой документ и нажмите «Проверить». История хранит снимок результата, включая отсутствующие разделы и пары с нарушенным порядком.

Проверяются отдельные абзацы, совпадающие с названием или альтернативой. Импорт использует стили Heading 1–9 или «Заголовок 1–9». Доля найденных разделов может составлять 100% при неверном порядке. Содержание, ГОСТ, таблицы и колонтитулы не оцениваются. Лимиты составляют 5 МиБ на DOCX, 50 МиБ после распаковки, 500 записей ZIP, 10 000 абзацев и 30 разделов.

## Локальный запуск в Windows PowerShell

Использованы Python 3.13, PostgreSQL 17 и Node.js 24. Нужны доступ к PyPI и npm, запущенный PostgreSQL и его клиентские утилиты в PATH. Для новой установки создайте роль с паролем и базы под администратором PostgreSQL. Пропустите команды для уже существующих объектов.

```powershell
createuser -h 127.0.0.1 -U postgres -P reportcheck
createdb -h 127.0.0.1 -U postgres -O reportcheck reportcheck
createdb -h 127.0.0.1 -U postgres -O reportcheck reportcheck_test
cd backend
python -m venv .venv
.\.venv\Scripts\python -m pip install -r requirements.txt
Copy-Item .env.example .env
.\.venv\Scripts\python -c "import secrets; print(secrets.token_urlsafe(48))"
```

Скопируйте сгенерированную строку в JWT_SECRET файла backend/.env. Укажите пароль роли в DATABASE_URL между именем пользователя и @ через двоеточие с URL-кодированием специальных символов либо настройте pgpass.conf. Сохраните локальный .env вне контроля версий. При повторном запуске сохраните существующие настройки.

```powershell
.\.venv\Scripts\python -m alembic upgrade head
.\.venv\Scripts\python -m uvicorn app.main:app --host 127.0.0.1 --port 8000
```

Во втором терминале из корня проекта выполните

```powershell
cd frontend
npm ci
npm run dev -- --strictPort
```

Откройте [ReportCheck](http://localhost:5173) именно через localhost. Vite проксирует /api на 127.0.0.1:8000. Доступны [Swagger](http://127.0.0.1:8000/docs) и [health](http://127.0.0.1:8000/api/v1/health). Для login, refresh и logout клиент передаёт Origin http://localhost:5173 и X-ReportCheck со значением 1. Swagger на отдельном порту не подходит для этих cookie-запросов.

## Структура и API

[Frontend](frontend/README.md) использует React, TypeScript, Router и MUI. В backend/app находятся маршруты FastAPI (api.py), настройки (core.py), SQLAlchemy (db.py, models.py), схемы Pydantic (schemas.py) и сервисы авторизации, чтения DOCX, сравнения и работы с данными (services). Схему создаёт Alembic.

- users связан с templates, report_checks и refresh_sessions по схеме один ко многим. Пароли хешируются Argon2id. Access JWT живёт 15 минут в памяти клиента. Refresh хранится в HttpOnly cookie 7 дней, на сервере хранится SHA-256. Выход отзывает сессию.
- templates содержит упорядоченные template_sections с альтернативами JSONB. При удалении шаблона разделы удаляются каскадно, ссылка report_checks.template_id обнуляется. Снимок JSONB остаётся. Исходные DOCX не сохраняются.
- /api/v1/auth обслуживает register, login, refresh, logout и me. /templates поддерживает список, создание, чтение, замену и удаление. /templates/import-preview возвращает черновик. /checks принимает multipart с file и template_id, отдаёт историю и детали, позволяет удалить запись. Результаты неизменяемы.

## Проверки

В frontend выполните npm run build и npm run lint. В отдельном терминале из backend переключите DATABASE_URL на тестовую БД. Команды рассчитаны на настройки из .env с именем основной БД reportcheck.

```powershell
$env:DATABASE_URL = ((Get-Content .env | Where-Object { $_ -like 'DATABASE_URL=*' }) -replace '^DATABASE_URL=', '') -replace '/reportcheck$', '/reportcheck_test'
if ($env:DATABASE_URL -notmatch '/reportcheck_test$') { throw 'Проверьте адрес тестовой БД' }
.\.venv\Scripts\python -m alembic upgrade head
.\.venv\Scripts\python -m alembic check
.\.venv\Scripts\python -m pytest -q
```

Тесты БД используют отдельные транзакции. Тестовые DOCX создаются в памяти. Результаты проверки и оставшиеся ограничения указаны в [ROADMAP](docs/ReportCheck-ROADMAP.md). См. также [проект](docs/ReportCheck-PROJECT.md), [архитектуру и контракты](docs/ReportCheck-ARCHITECTURE.md), [алгоритм](docs/ReportCheck-CHECKER.md) и [снимки](docs/screenshots).
