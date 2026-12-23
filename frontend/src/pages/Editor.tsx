import { useState } from 'react'
import { Link, useParams, useNavigate } from 'react-router-dom'
import {
  Button,
  Stack,
  Paper,
  Typography,
  Alert,
  TextField,
  LinearProgress,
  Tabs,
  Tab,
} from '@mui/material'
import type { Section, Template } from '../entities/types'
import { Upload } from '../features/Controls'
import { api, useData, useTask } from '../shared/api'

export function Editor() {
  const { id } = useParams()
  const { data, error } = useData<Template>(id ? '/templates/' + id : '')
  if (error) return <Alert severity="error">{error}</Alert>
  if (id && !data) return <LinearProgress />
  return <Form initial={data} />
}
function Form({ initial }: { initial?: Template }) {
  const nav = useNavigate()
  const [name, rename] = useState(initial?.name || '')
  const [rows, set] = useState<Section[]>(
    initial?.sections || [{ title: '', aliases: [] }],
  )
  const [mode, select] = useState(0)
  const [warnings, warn] = useState<string[]>([])
  const { run, error, busy } = useTask()
  function update(i: number, s: Section) {
    set(rows.map((r, j) => (i === j ? s : r)))
  }
  function move(i: number, k: number) {
    const next = [...rows]
    next.splice(k, 0, ...next.splice(i, 1))
    set(next)
  }
  function load(file?: File) {
    if (!file) return
    if (
      (name || rows.some((s) => s.title || s.aliases.length)) &&
      !confirm('Заменить текущий черновик заголовками документа?')
    )
      return
    run(async () => {
      const body = new FormData()
      body.append('file', file)
      const draft = await api<{
        sections: Section[]
        name_suggestion: string
        warnings: string[]
      }>('/templates/import-preview', 'POST', body)
      set(draft.sections)
      rename(draft.name_suggestion)
      warn(draft.warnings)
    })
  }
  async function save() {
    if (!name.trim() || name.trim().length > 120 || !rows.length)
      throw Error('Введите название до 120 символов и добавьте разделы')
    const seen = new Map<string, number>()
    rows.forEach((s, i) =>
      [s.title, ...s.aliases].forEach((t) => {
        const key = t
          .normalize('NFKC')
          .trim()
          .replace(/\s+/g, ' ')
          .toLowerCase()
          .replaceAll('ё', 'е')
          .replace(/^\d+(?:\.\d+)*[.)]? /, '')
          .replace(/[.:]+$/, '')
          .trim()
        if (!key || t.trim().length > 120)
          throw Error(
            'Раздел ' +
              (i + 1) +
              ' — заполните заголовок и альтернативы (до 120 символов)',
          )
        if (seen.has(key) && seen.get(key) !== i)
          throw Error('Повтор в разных разделах — ' + t)
        seen.set(key, i)
      }),
    )
    const saved = await api<Template>(
      initial ? '/templates/' + initial.id : '/templates',
      initial ? 'PUT' : 'POST',
      {
        name,
        sections: rows.map(({ title, aliases }) => ({ title, aliases })),
      },
    )
    nav(initial ? '/templates' : '/check?template=' + saved.id)
  }
  return (
    <>
      <Typography variant="h1">
        {initial ? 'Редактирование шаблона' : 'Новый шаблон'}
      </Typography>
      {!initial && (
        <Tabs value={mode} onChange={(_, v) => select(v)}>
          <Tab label="Вручную" />
          <Tab label="Из DOCX" />
        </Tabs>
      )}
      {mode === 1 && (
        <>
          <Alert severity="info">
            Выберите образец до 5 МиБ со стилями «Заголовок 1–9». Проверьте
            разделы перед сохранением.
          </Alert>
          <Upload disabled={busy} onFile={load} />
        </>
      )}
      {warnings.map((w) => (
        <Alert severity="warning" key={w}>
          {w}
        </Alert>
      ))}
      {busy && <LinearProgress />}
      <TextField
        label="Название шаблона"
        required
        disabled={busy}
        value={name}
        onChange={(e) => rename(e.target.value)}
      />
      {rows.map((s, i) => (
        <Paper key={i} sx={{ p: 2, borderRadius: 3 }}>
          <Stack
            component="fieldset"
            disabled={busy}
            spacing={2}
            sx={{ minWidth: 0, p: 0, m: 0, border: 0 }}
          >
            <TextField
              label={'Раздел ' + (i + 1)}
              required
              value={s.title}
              onChange={(e) => update(i, { ...s, title: e.target.value })}
            />
            {s.aliases.map((a, j) => (
              <Stack key={j} direction="row">
                <TextField
                  fullWidth
                  label="Альтернатива"
                  value={a}
                  onChange={(e) =>
                    update(i, {
                      ...s,
                      aliases: s.aliases.map((v, k) =>
                        k === j ? e.target.value : v,
                      ),
                    })
                  }
                />
                <Button
                  aria-label="Убрать альтернативу"
                  onClick={() =>
                    update(i, {
                      ...s,
                      aliases: s.aliases.filter((_, k) => k !== j),
                    })
                  }
                >
                  ×
                </Button>
              </Stack>
            ))}
            <Stack direction="row" sx={{ flexWrap: 'wrap' }}>
              <Button
                disabled={s.aliases.length >= 5}
                onClick={() => update(i, { ...s, aliases: [...s.aliases, ''] })}
              >
                + Альтернатива
              </Button>
              <Button disabled={!i} onClick={() => move(i, i - 1)}>
                ↑ Вверх
              </Button>
              <Button
                disabled={i === rows.length - 1}
                onClick={() => move(i, i + 1)}
              >
                ↓ Вниз
              </Button>
              <Button
                color="error"
                onClick={() => set(rows.filter((_, j) => i !== j))}
              >
                Удалить
              </Button>
            </Stack>
          </Stack>
        </Paper>
      ))}
      <Button
        disabled={busy || rows.length >= 30}
        variant="outlined"
        onClick={() => set([...rows, { title: '', aliases: [] }])}
      >
        Добавить раздел ({rows.length}/30)
      </Button>
      {error && <Alert severity="error">{error}</Alert>}
      <Button variant="contained" loading={busy} onClick={() => run(save)}>
        Сохранить
      </Button>
      <Button component={Link} to="/templates">
        Отмена
      </Button>
    </>
  )
}
