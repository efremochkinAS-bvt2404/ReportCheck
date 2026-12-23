import { Box, Button, LinearProgress, Paper, Typography } from '@mui/material'
import ArrowForward from '@mui/icons-material/ArrowForward'
import CheckCircle from '@mui/icons-material/CheckCircle'
import Cancel from '@mui/icons-material/Cancel'
import { Link } from 'react-router-dom'

const sections = [
  { title: 'Цель работы', found: true },
  { title: 'Задание', found: true },
  { title: 'Ход работы', found: true },
  { title: 'Результаты', found: true },
  { title: 'Вывод', found: false },
]
const count = sections.filter(section => section.found).length
const progress = Math.round(count / sections.length * 100)
const steps = ['Выберите шаблон', 'Загрузите DOCX', 'Получите результат']

function ExampleResult() {
  return (
    <Paper component="section" elevation={0} sx={{
      p: { xs: 2.5, sm: 4 }, borderRadius: 4, border: '1px solid #E1E7EF',
      boxShadow: '0 10px 32px rgb(23 32 51 / 6%)',
    }}>
      <Typography component="h2" sx={{ fontWeight: 600, color: 'text.secondary' }}>
        Пример результата проверки
      </Typography>
      <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', my: 1.5 }}>
        <Typography sx={{ fontSize: { xs: 17, sm: 22 }, fontWeight: 700 }}>
          Найдено {count} из {sections.length} разделов
        </Typography>
        <Typography color="primary" sx={{ fontWeight: 700 }}>{progress}%</Typography>
      </Box>
      <LinearProgress variant="determinate" value={progress} aria-label="Доля найденных разделов"
        sx={{ height: 8, borderRadius: 4, bgcolor: '#E8EEF9' }} />
      <Box component="ul" sx={{ p: 0, mb: 0, mt: 2 }}>
        {sections.map(({ title, found }) => (
          <Box component="li" key={title} sx={{
            display: 'flex', alignItems: 'center', gap: 1, py: 1.25,
            '& + li': { borderTop: 1, borderColor: 'divider' },
          }}>
            {found ? <CheckCircle fontSize="small" color="success" titleAccess="Найден" />
              : <Cancel fontSize="small" color="error" />}
            {title}
            {!found && <Typography variant="caption" color="error" sx={{ ml: 'auto' }}>Отсутствует</Typography>}
          </Box>
        ))}
      </Box>
      <Typography color='success.main' sx={{mt:1}}>Порядок найденных разделов верный</Typography>
    </Paper>
  )
}

export function LandingPage() {
  return (
    <>
      <Box sx={{
        display: 'grid', gridTemplateColumns: { md: '1.15fr 1fr' },
        gap: { xs: 4, md: 8 }, alignItems: 'center',
      }}>
        <Box>
          <Typography variant="h1" sx={{
            fontSize: { xs: '2rem', sm: '2.75rem', lg: '3.5rem' },
            lineHeight: 1.12, letterSpacing: '-0.035em', textWrap: 'balance',
          }}>
            Проверьте структуру отчёта перед сдачей
          </Typography>
          <Typography color="text.secondary" sx={{ my: 3, maxWidth: 480, fontSize: 18, lineHeight: 1.6 }}>
            Сравните отчёт в формате DOCX с шаблоном, чтобы найти пропущенные разделы и ошибки в их порядке.
          </Typography>
          <Button component={Link} to="/check" size="large" variant="contained"
            endIcon={<ArrowForward />} sx={{ py: 1.5, fontSize: 16 }}>
            Начать проверку
          </Button>
        </Box>
        <ExampleResult />
      </Box>
      <Box component="ol" aria-label="Как проверить отчёт" sx={{
        display: 'grid', gridTemplateColumns: { md: 'repeat(3, 1fr)' }, gap: 3,
        mt: { xs: 5, md: 8 }, pt: 4, pl: 0, borderTop: 1, borderColor: 'divider',
      }}>
        {steps.map((step, index) => (
          <Box component="li" key={step} sx={{ display: 'flex', alignItems: 'center', gap: 2, fontWeight: 600 }}>
            <Box aria-hidden sx={{
              display: 'grid', placeItems: 'center', width: 40, height: 40,
              borderRadius: '50%', bgcolor: '#E5EDFF', color: 'primary.main',
            }}>{index + 1}</Box>
            {step}
          </Box>
        ))}
      </Box>
    </>
  )
}
