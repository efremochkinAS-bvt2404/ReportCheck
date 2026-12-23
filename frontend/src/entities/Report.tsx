import { Stack, Typography, Alert, Paper, LinearProgress } from '@mui/material'
import type { Summary, Result } from './types'
export function Overview({ row: r }: { row: Summary }) {
  return (
    <Stack spacing={1}>
      <Typography variant="h6">{r.original_filename}</Typography>
      <Typography color="text.secondary">
        {r.template_name} · {new Date(r.created_at).toLocaleString('ru')}
      </Typography>
      <Alert severity={r.passed ? 'success' : 'warning'}>
        {r.passed ? 'Структура соответствует' : 'Есть несовпадения'}
      </Alert>
      <b>
        Найдено обязательных разделов — {r.found_count} из {r.total_count} (
        {r.coverage_percent}%)
      </b>
      <LinearProgress variant="determinate" value={r.coverage_percent} />
      <span>
        {r.found_count < 2
          ? 'Недостаточно найденных разделов для проверки порядка'
          : r.order_ok
            ? 'Порядок разделов верный'
            : 'Порядок разделов нарушен'}
      </span>
    </Stack>
  )
}
export function Report({ row: r }: { row: Result }) {
  return (
    <Paper sx={{ p: 3, borderRadius: 4 }}>
      <Stack spacing={2}>
        <Overview row={r} />
        {r.sections.map((s, i) => (
          <Typography key={i} color={s.found ? 'text.primary' : 'error.main'}>
            {i + 1}. {s.expected_title} —{' '}
            {s.found
              ? 'найдено «' + s.matched_title + '», абзац ' + s.paragraph_index
              : 'отсутствует'}
          </Typography>
        ))}
        {r.order_violations.map((v, i) => (
          <Alert key={i} severity="warning">
            «{r.sections[v.appeared_earlier_position - 1].expected_title}»
            должен идти после «
            {r.sections[v.appeared_later_position - 1].expected_title}»
          </Alert>
        ))}
        <Typography variant="body2">
          Проверяются только заголовки. Ручное оглавление и отдельные строки
          могут дать ложные совпадения. Таблицы, колонтитулы и содержимое
          разделов не проверяются. Титульный лист автоматически не определяется.
        </Typography>
      </Stack>
    </Paper>
  )
}
