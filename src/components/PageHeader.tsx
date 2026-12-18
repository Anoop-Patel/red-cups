import { IconButton } from '@mui/material';
import { ChevronLeft } from 'lucide-react';
import type { ReactNode } from 'react';
import { useNavigate } from 'react-router-dom';

interface PageHeaderProps {
  title: ReactNode;
  subtitle?: ReactNode;
  actions?: ReactNode;
  backTo?: string;
}

export function PageHeader({ title, subtitle, actions, backTo }: PageHeaderProps) {
  const navigate = useNavigate();
  return (
    <header className="rc-page-header">
      <div className="rc-page-header__titles">
        {backTo && (
          <IconButton
            aria-label="Go back"
            onClick={() => (window.history.length > 1 ? navigate(-1) : navigate(backTo))}
            className="rc-page-header__back"
            size="small"
          >
            <ChevronLeft size={22} />
          </IconButton>
        )}
        <div>
          <h1>{title}</h1>
          {subtitle && <p>{subtitle}</p>}
        </div>
      </div>
      {actions && <div className="rc-page-header__actions">{actions}</div>}
    </header>
  );
}
