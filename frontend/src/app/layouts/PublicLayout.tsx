import { Box, Container } from '@mui/material'
import { Outlet } from 'react-router-dom'
import { Brand } from './Brand'

export function PublicLayout() {
  return (
    <>
      <Box component="header" sx={{ bgcolor: 'background.paper', borderBottom: 1, borderColor: 'divider' }}>
        <Container sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', height: 60 }}>
          <Brand />
        </Container>
      </Box>
      <Container component="main" sx={{ py: { xs: 4, md: 8 } }}>
        <Outlet />
      </Container>
    </>
  )
}
