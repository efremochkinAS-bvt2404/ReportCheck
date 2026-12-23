import { createTheme } from '@mui/material/styles'

export const theme = createTheme({
  palette: {
    background: { default: '#F5F7FA', paper: '#FFFFFF' },
    primary: { main: '#2563EB' },
    text: { primary: '#172033' },
    success: { main: '#16A34A' },
    error: { main: '#DC2626' },
  },
  typography: {
    fontFamily: 'system-ui, "Segoe UI", sans-serif',
    h1: { fontSize: '2rem', fontWeight: 700 },
  },
  components: {
    MuiButton: {
      defaultProps: { disableElevation: true },
      styleOverrides: {
        root: { textTransform: 'none', fontWeight: 600, borderRadius: 9, paddingInline: 22 },
      },
    },
    MuiCssBaseline: {
      styleOverrides: {
        '#root': { minHeight: '100dvh' },
      },
    },
  },
})
