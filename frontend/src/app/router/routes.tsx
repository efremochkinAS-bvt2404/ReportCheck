import { useEffect, useState } from 'react'
import { Button, Typography, LinearProgress, Alert } from '@mui/material'
import { Link, Route, Routes } from 'react-router-dom'
import { LandingPage } from '../../pages/landing/LandingPage'
import { Login } from '../../pages/Login'
import { Records, Details, Check } from '../../pages/Records'
import { Editor } from '../../pages/Editor'
import { AppLayout } from '../layouts/AppLayout'
import { PublicLayout } from '../layouts/PublicLayout'
import { Auth, type User } from '../../entities/types'
import { api, authorize, restore } from '../../shared/api'
export function AppRoutes() {
  const [user, setUser] = useState<User | null>(null)
  const [loading, set] = useState(true)
  const [error, warn] = useState(false)
  useEffect(() => {
    let active = true
    function expired() {
      authorize('')
      setUser(null)
    }
    window.addEventListener('expired', expired)
    restore()
      .then(() => api<User>('/auth/me'))
      .then((u) => {
        if (active) setUser(u)
      })
      .catch((e) => {
        if (active && e.status !== 401) warn(true)
      })
      .finally(() => {
        if (active) set(false)
      })
    return () => {
      active = false
      window.removeEventListener('expired', expired)
    }
  }, [])
  if (loading) return <LinearProgress />
  return (
    <Auth.Provider value={{ user, setUser }}>
      {error && !user && (
        <Alert severity="warning" onClose={() => warn(false)}>
          Не удалось восстановить сессию. Проверьте подключение к API.
        </Alert>
      )}
      <Routes>
        <Route element={<PublicLayout />}>
          <Route index element={<LandingPage />} />
          <Route path="login" element={<Login key="login" />} />
          <Route path="register" element={<Login key="register" register />} />
          <Route
            path="*"
            element={
              <>
                <Typography variant="h1">404 — Страница не найдена</Typography>
                <Button component={Link} to="/">
                  На главную
                </Button>
              </>
            }
          />
        </Route>
        <Route element={<AppLayout />}>
          <Route path="check" element={<Check />} />
          <Route path="templates" element={<Records />} />
          <Route path="templates/new" element={<Editor />} />
          <Route path="templates/:id/edit" element={<Editor />} />
          <Route path="history" element={<Records history />} />
          <Route path="history/:id" element={<Details />} />
        </Route>
      </Routes>
    </Auth.Provider>
  )
}
