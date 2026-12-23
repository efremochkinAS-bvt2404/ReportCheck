import { useContext, useState } from 'react'
import { NavLink, Navigate, Outlet, useLocation } from 'react-router-dom'
import {
  Stack,
  Button,
  Menu,
  MenuItem,
  Container,
  Box,
  IconButton,
} from '@mui/material'
import AccountCircle from '@mui/icons-material/AccountCircle'
import { Auth } from '../../entities/types'
import { api, authorize } from '../../shared/api'
import { Brand } from './Brand'
export function AppLayout() {
  const { user, setUser } = useContext(Auth)
  const [anchor, set] = useState<HTMLElement | null>(null)
  const { pathname } = useLocation()
  if (!user) return <Navigate replace to="/login" />
  return (
    <>
      <Box
        component="header"
        sx={{
          bgcolor: 'background.paper',
          borderBottom: 1,
          borderColor: 'divider',
        }}
      >
        <Container
          sx={{
            display: 'flex',
            flexWrap: 'wrap',
            alignItems: 'center',
            py: 1,
            gap: 1,
          }}
        >
          <Brand />
          <Stack
            component="nav"
            direction="row"
            sx={{
              mx: 'auto',
              order: { xs: 2, md: 0 },
              width: { xs: '100%', md: 'auto' },
              justifyContent: 'center',
            }}
          >
            {['Проверка', 'Шаблоны', 'История'].map((label, i) => (
              <Button
                key={label}
                component={NavLink}
                to={['/check', '/templates', '/history'][i]}
                sx={{
                  px: { xs: 1, sm: 2 },
                  color: 'text.secondary',
                  '&.active': {
                    color: 'primary.main',
                    bgcolor: 'action.selected',
                  },
                }}
              >
                {label}
              </Button>
            ))}
          </Stack>
          <IconButton
            aria-label="Аккаунт"
            sx={{ ml: 'auto' }}
            onClick={(e) => set(e.currentTarget)}
          >
            <AccountCircle />
          </IconButton>
          <Menu open={!!anchor} anchorEl={anchor} onClose={() => set(null)}>
            <MenuItem
              disabled
              sx={{ whiteSpace: 'normal', overflowWrap: 'anywhere' }}
            >
              {user.email}
            </MenuItem>
            <MenuItem
              onClick={async () => {
                try {
                  await api('/auth/logout', 'POST')
                } catch {
                  alert('Отзыв сессии на сервере не подтверждён')
                } finally {
                  authorize('')
                  setUser(null)
                }
              }}
            >
              Выйти
            </MenuItem>
          </Menu>
        </Container>
      </Box>
      <Container
        maxWidth="md"
        component="main"
        sx={{ py: 4, overflowWrap: 'anywhere' }}
      >
        <Stack key={pathname} spacing={3}>
          <Outlet />
        </Stack>
      </Container>
    </>
  )
}
