import type { ReactNode } from 'react';
import { Box, Card, CardContent, Stack, Typography } from '@mui/material';
import InsightsOutlinedIcon from '@mui/icons-material/InsightsOutlined';

type ResponsiveHeight = number | { xs?: number; sm?: number; md?: number };

interface ChartCardProps {
  title: string;
  subtitle?: string;
  action?: ReactNode;
  height?: ResponsiveHeight;
  isEmpty?: boolean;
  emptyMessage?: string;
  children: ReactNode;
}

const DEFAULT_HEIGHT: ResponsiveHeight = { xs: 260, md: 300 };

export function ChartCard({
  title,
  subtitle,
  action,
  height = DEFAULT_HEIGHT,
  isEmpty = false,
  emptyMessage = 'No data for this selection',
  children,
}: ChartCardProps) {
  return (
    <Card sx={{ height: '100%' }}>
      <CardContent sx={{ height: '100%', display: 'flex', flexDirection: 'column' }}>
        <Stack
          direction="row"
          spacing={1}
          sx={{ alignItems: 'flex-start', justifyContent: 'space-between', mb: 1.5 }}
        >
          <Box sx={{ minWidth: 0 }}>
            <Typography variant="h6" sx={{ lineHeight: 1.25 }} noWrap>
              {title}
            </Typography>
            {subtitle ? (
              <Typography variant="body2" color="text.secondary" noWrap>
                {subtitle}
              </Typography>
            ) : null}
          </Box>
          {action ? <Box sx={{ flexShrink: 0 }}>{action}</Box> : null}
        </Stack>

        <Box sx={{ height, display: 'flex', flexDirection: 'column', minHeight: 0 }}>
          {isEmpty ? (
            <Stack
              spacing={1}
              sx={{
                flex: 1,
                alignItems: 'center',
                justifyContent: 'center',
                color: 'text.secondary',
                textAlign: 'center',
              }}
            >
              <InsightsOutlinedIcon sx={{ fontSize: 40, opacity: 0.6 }} />
              <Typography variant="body2">{emptyMessage}</Typography>
            </Stack>
          ) : (
            children
          )}
        </Box>
      </CardContent>
    </Card>
  );
}

export default ChartCard;
