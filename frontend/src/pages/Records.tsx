import { useState } from 'react'
import { Link, useParams, useSearchParams } from 'react-router-dom'
import {
  Button,
  Stack,
  Paper,
  Typography,
  Alert,
  MenuItem,
  TextField,
  LinearProgress,
} from '@mui/material'
import { Overview, Report } from '../entities/Report'
import type { Template, Summary, Result } from '../entities/types'
import { Delete, Upload } from '../features/Controls'
import { api, useData, useTask } from '../shared/api'

export function Records({ history = false }: { history?: boolean }) {
  const path = history ? '/checks' : '/templates'
  const { data, error } = useData<(Template | Summary)[]>(path)
  const [deleted, set] = useState<number[]>([])
  const rows = data?.filter((r) => !deleted.includes(r.id))
  return (
    <>
      <Typography variant="h1">
        {history ? 'История проверок' : 'Шаблоны'}
      </Typography>
      {!history && (
        <Button variant="contained" component={Link} to="/templates/new">
          Создать шаблон
        </Button>
      )}
      {error ? (
        <Alert severity="error">{error}</Alert>
      ) : !rows ? (
        <LinearProgress />
      ) : !rows.length ? (
        <Alert severity="info">
          {history ? 'Проверок пока нет' : 'Шаблонов пока нет'}
        </Alert>
      ) : (
        rows.map((r) => (
          <Paper key={r.id} sx={{ p: 3, borderRadius: 4 }}>
            {'name' in r ? (
              <>
                <Typography variant="h6">{r.name}</Typography>
                {r.sections.length} разд. ·{' '}
                {new Date(r.updated_at).toLocaleDateString('ru')}
              </>
            ) : (
              <Overview row={r} />
            )}
            <Stack direction="row" sx={{ mt: 2, flexWrap: 'wrap' }}>
              {'name' in r ? (
                <>
                  <Button component={Link} to={'/check?template=' + r.id}>
                    Проверить отчёт
                  </Button>
                  <Button component={Link} to={'/templates/' + r.id + '/edit'}>
                    Изменить
                  </Button>
                </>
              ) : (
                <Button component={Link} to={'/history/' + r.id}>
                  Подробнее
                </Button>
              )}
              <Delete
                path={path + '/' + r.id}
                done={() => set((old) => [...old, r.id])}
              />
            </Stack>
          </Paper>
        ))
      )}
    </>
  )
}
export function Details() {
  const { id } = useParams()
  const { data, error } = useData<Result>('/checks/' + id)
  return (
    <>
      <Button component={Link} to="/history">
        ← История
      </Button>
      {error ? (
        <Alert severity="error">{error}</Alert>
      ) : data ? (
        <Report row={data} />
      ) : (
        <LinearProgress />
      )}
    </>
  )
}
export function Check() {
  const [params] = useSearchParams()
  const { data, error } = useData<Template[]>('/templates')
  const [choice, choose] = useState(params.get('template') || '')
  const [file, setFile] = useState<File>()
  const [result, set] = useState<Result>()
  const task = useTask()
  const id = data?.some((t) => String(t.id) === choice) ? choice : ''
  return (
    <>
      <Typography variant="h1">Проверка отчёта</Typography>
      {error ? (
        <Alert severity="error">{error}</Alert>
      ) : !data ? (
        <LinearProgress />
      ) : !data.length ? (
        <>
          <Alert severity="info">Сначала создайте шаблон проверки</Alert>
          <Button component={Link} to="/templates/new">
            Создать шаблон
          </Button>
        </>
      ) : (
        <Paper sx={{ p: 3, borderRadius: 4 }}>
          <Stack spacing={3}>
            <TextField
              select
              label="Шаблон"
              value={id}
              disabled={task.busy}
              onChange={(e) => {
                choose(e.target.value)
                set(undefined)
              }}
            >
              {data.map((t) => (
                <MenuItem key={t.id} value={String(t.id)}>
                  {t.name}
                </MenuItem>
              ))}
            </TextField>
            <b>Отчёт DOCX до 5 МиБ</b>
            <Upload
              disabled={task.busy}
              onFile={(f) => {
                setFile(f)
                set(undefined)
              }}
            />
            {task.error && <Alert severity="error">{task.error}</Alert>}
            <Button
              variant="contained"
              loading={task.busy}
              disabled={!file || !id}
              onClick={() =>
                task.run(async () => {
                  if (!file) return
                  set(undefined)
                  const body = new FormData()
                  body.append('file', file)
                  body.append('template_id', id)
                  set(await api<Result>('/checks', 'POST', body))
                })
              }
            >
              Проверить
            </Button>
          </Stack>
        </Paper>
      )}
      {result && <Report row={result} />}
    </>
  )
}
