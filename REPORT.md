# ReportCheck — краткий отчёт и запуск

**Состояние на 24.12.2026.** Все 13 тестов backend прошли на отдельной PostgreSQL. Для запуска с постоянной базой нужно настроить `backend/.env`. Полный сценарий в браузере после входа ещё не проверен.

## Что реализовано

- **Frontend** — React, TypeScript, MUI. Стартовая страница, регистрация и вход, защищённые маршруты, горизонтальная навигация, редактор шаблонов, проверка и история с деталями.
- **Backend** — FastAPI, SQLAlchemy, Pydantic, PostgreSQL и миграции Alembic. Регистрация, JWT, обновление и отзыв сессии, разделение данных пользователей.
- **Проверка DOCX** — ручное создание шаблона или импорт заголовков из образца, альтернативные названия, поиск пропусков и нарушений порядка. История сохраняет результат после изменения или удаления шаблона. Исходные документы не сохраняются.

## Результаты проверок

| Проверка | Результат |
|---|---|
| Сборка frontend и ESLint | Прошли. Vite предупредил о размере основного JS-файла около 536 КБ |
| Зависимости Python | `pip check` не обнаружил конфликтов |
| Backend | 13 из 13 тестов прошли, включая авторизацию, изоляцию данных, импорт и проверку DOCX. Есть предупреждение Starlette об использовании httpx в тестах |
| PostgreSQL и Alembic | Применение и откат миграции прошли. Схема соответствует моделям |
| Edge на ширине 360 и 1366 пикселей | Проверены стартовая страница, вход, регистрация, 404 и перенаправление гостя на вход |

Осталось проверить в браузере регистрацию, вход, импорт и исправление шаблона, загрузку другого отчёта, просмотр истории после перезагрузки и выход.

## Запуск в Windows PowerShell

Открывайте каждый терминал в корне ReportCheck. На этом компьютере зависимости уже установлены. На момент проверки основная служба PostgreSQL 17 работала на порту 5432. Отдельный тестовый сервер использовал порт 55439.

### 1. PostgreSQL

```powershell
Get-Service postgresql-x64-17
pg_isready -h 127.0.0.1 -p 5432
```

Если служба остановлена, выполните в PowerShell от имени администратора команду `Start-Service postgresql-x64-17`.

При первой настройке создайте роль и базу. Пропустите команды для уже существующих объектов. Потребуется пароль администратора PostgreSQL. Для роли reportcheck задайте отдельный пароль.

```powershell
createuser -h 127.0.0.1 -U postgres -P reportcheck
createdb -h 127.0.0.1 -U postgres -O reportcheck reportcheck
```

### 2. Backend — первый терминал

Один раз подготовьте настройки. Следующие команды сохраняют существующий файл, если он уже есть.

```powershell
Set-Location backend
if (-not (Test-Path .env)) {
    Copy-Item .env.example .env
    $secret = .\.venv\Scripts\python.exe -c "import secrets; print(secrets.token_urlsafe(48))"
    (Get-Content .env) -replace '^JWT_SECRET=$', "JWT_SECRET=$secret" | Set-Content .env -Encoding ascii
}
notepad.exe .env
```

В `DATABASE_URL` вставьте пароль роли вместо `PASSWORD`. Специальные символы пароля укажите в URL-кодировке. Сохраните файл и не добавляйте его в Git.

```dotenv
DATABASE_URL=postgresql+psycopg://reportcheck:PASSWORD@127.0.0.1:5432/reportcheck
```

Из каталога `backend` примените миграции и запустите API.

```powershell
.\.venv\Scripts\python.exe -m alembic upgrade head
.\.venv\Scripts\python.exe -m uvicorn app.main:app --host 127.0.0.1 --port 8000
```

Проверка доступности — [health](http://127.0.0.1:8000/api/v1/health). Документация API — [Swagger](http://127.0.0.1:8000/docs).

### 3. Frontend — второй терминал

```powershell
Set-Location frontend
npm.cmd run dev -- --strictPort
```

Откройте [http://localhost:5173](http://localhost:5173). Используйте именно этот адрес для работы с сессией. Для остановки frontend и backend нажмите Ctrl+C в каждом терминале.

При повторном запуске достаточно проверить службу PostgreSQL и запустить API и frontend из соответствующих каталогов. Установка зависимостей с нуля и настройка отдельной БД для тестов описаны в [README](README.md).
