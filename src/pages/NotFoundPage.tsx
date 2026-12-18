import { Button } from '@mui/material';
import { useNavigate } from 'react-router-dom';
import { EmptyState } from '@/components/States';
import { ROUTES } from '@/config/constants';

export default function NotFoundPage() {
  const navigate = useNavigate();
  return (
    <EmptyState
      title="Page not found"
      message="The page you were looking for doesn't exist."
      action={<Button variant="contained" onClick={() => navigate(ROUTES.dashboard)}>Go to dashboard</Button>}
    />
  );
}
