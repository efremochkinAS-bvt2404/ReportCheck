import { useContext, useState } from 'react'
import {
  Button,
  TextField,
  Stack,
  Typography,
  Alert,
  Paper,
} from '@mui/material'
import { Link, Navigate, useNavigate } from 'react-router-dom'
import { Auth, type User } from '../entities/types'
import { api, authorize, useTask } from '../shared/api'
export function Login({ register = false }: { register?: boolean }) {
  const { user, setUser } = useContext(Auth)
  const nav = useNavigate()
  const [password, set] = useState('')
  const [confirm, repeat] = useState('')
  const { busy, error, run } = useTask()
  if (user) return <Navigate replace to="/check" />
  return (
    <Paper sx={{ maxWidth: 440, mx: 'auto', p: 4, borderRadius: 4 }}>
      <Stack
        component="form"
        spacing={3}
        onSubmit={(e) => {
          e.preventDefault()
          const email = new FormData(e.currentTarget).get('email')
          run(async () => {
            if (register) {
              if (confirm !== password) throw Error('Пароли не совпадают')
              await api('/auth/register', 'POST', { email, password })
              nav('/login')
            } else {
              const result = await api<{ access_token: string }>(
                '/auth/login',
                'POST',
                { email, password },
              )
              authorize(result.access_token)
              setUser(await api<User>('/auth/me'))
            }
          })
        }}
      >
        <Typography variant="h1">
          {register ? 'Регистрация' : 'Вход'}
        </Typography>
        <TextField
          name="email"
          label="Email"
          required
          type="email"
          autoComplete="email"
          slotProps={{ htmlInput: { maxLength: 254 } }}
        />
        <TextField
          required
          label="Пароль"
          type="password"
          autoComplete={register ? 'new-password' : 'current-password'}
          helperText="От 12 до 128 символов"
          slotProps={{ htmlInput: { minLength: 12, maxLength: 128 } }}
          value={password}
          onChange={(e) => set(e.target.value)}
        />
        {register && (
          <TextField
            required
            label="Повторите пароль"
            type="password"
            autoComplete="new-password"
            value={confirm}
            onChange={(e) => repeat(e.target.value)}
            error={!!confirm && password !== confirm}
          />
        )}
        {error && <Alert severity="error">{error}</Alert>}
        <Button loading={busy} type="submit" variant="contained">
          {register ? 'Создать аккаунт' : 'Войти'}
        </Button>
        <Button component={Link} to={register ? '/login' : '/register'}>
          {register ? 'Уже есть аккаунт? Войти' : 'Зарегистрироваться'}
        </Button>
      </Stack>
    </Paper>
  )
}
