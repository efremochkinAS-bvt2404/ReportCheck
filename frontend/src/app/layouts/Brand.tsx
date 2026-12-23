import DescriptionOutlined from '@mui/icons-material/DescriptionOutlined'
import Link from '@mui/material/Link'
import { Link as RouterLink } from 'react-router-dom'

export function Brand() {
  return (
    <Link component={RouterLink} to="/" underline="none" color="text.primary"
      sx={{ display: 'inline-flex', alignItems: 'center', gap: 1, fontSize: 21, fontWeight: 750 }}>
      <DescriptionOutlined color="primary" fontSize="large" />
      ReportCheck
    </Link>
  )
}
