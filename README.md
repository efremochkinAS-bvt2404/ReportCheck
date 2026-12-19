# ReportCheck

Учебное веб-приложение для проверки структуры отчётов DOCX. Планируется создание шаблонов вручную или по образцу, поиск пропущенных разделов и нарушений порядка, просмотр истории проверок.

Сейчас отображается только заголовок ReportCheck. Демонстрацию Vite убрали, чтобы подготовить единое оформление будущих экранов.

## Стек и структура

- React 19, TypeScript, Vite, MUI и Emotion. React Router установлен, маршруты пока не подключены.
- В `frontend/src/main.tsx` подключены ThemeProvider и CssBaseline. В слое `app` находятся корневой компонент и тема в `providers/theme.ts`. Остальные слои упрощённого FSD появятся вместе с их кодом.
- Python, FastAPI, SQLAlchemy и PostgreSQL запланированы для ЛР2. Для запуска текущей версии сервер API и база данных не нужны.

## Запуск

Проверенное окружение — Node.js 24.18.0 и npm 11.16.0. Из корня репозитория выполните

```sh
cd frontend
npm ci
npm run dev
```

Откройте адрес из вывода Vite (обычно http://localhost:5173). Для остановки нажмите Ctrl+C.

В каталоге `frontend` команда `npm run lint` запускает ESLint, а `npm run build` проверяет типы и собирает приложение в `dist/`.

## Документация

[Проект и экраны](docs/ReportCheck-PROJECT.md) · [Архитектура](docs/ReportCheck-ARCHITECTURE.md) · [Проверка DOCX](docs/ReportCheck-CHECKER.md) · [План и прогресс](docs/ReportCheck-ROADMAP.md)
