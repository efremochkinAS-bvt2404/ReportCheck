import {
  Alert,
  Button,
  Dialog,
  DialogTitle,
  DialogActions,
} from '@mui/material'
import { useState } from 'react'
import { api, useTask } from '../shared/api'
export function Upload({
  onFile,
  disabled,
}: {
  onFile: (f?: File) => void
  disabled: boolean
}) {
  const [error, set] = useState('')
  return (
    <>
      <input
        aria-label="Документ DOCX"
        style={{ maxWidth: '100%' }}
        type="file"
        accept=".docx"
        disabled={disabled}
        onChange={(e) => {
          const f = e.target.files?.[0]
          const invalid =
            f &&
            (!f.name.toLowerCase().endsWith('.docx') ||
              !f.size ||
              f.size > 5242880)
          set(invalid ? 'Нужен непустой DOCX до 5 МиБ' : '')
          onFile(invalid ? undefined : f)
        }}
      />
      {error && <Alert severity="error">{error}</Alert>}
    </>
  )
}
export function Delete({ path, done }: { path: string; done: () => void }) {
  const [open, set] = useState(false)
  const { busy, error, run } = useTask()
  return (
    <>
      <Button color="error" onClick={() => set(true)}>
        Удалить
      </Button>
      <Dialog open={open} onClose={() => set(false)}>
        <DialogTitle>
          Удалить запись без возможности восстановления?
        </DialogTitle>
        {error && <Alert severity="error">{error}</Alert>}
        <DialogActions>
          <Button onClick={() => set(false)}>Отмена</Button>
          <Button
            disabled={busy}
            color="error"
            onClick={() =>
              run(async () => {
                await api(path, 'DELETE')
                done()
              })
            }
          >
            Удалить
          </Button>
        </DialogActions>
      </Dialog>
    </>
  )
}
