'use client';

import { Icons } from '@/components/icons';
import { useTheme } from 'next-themes';
import { Toaster as Sonner, type ToasterProps } from 'sonner';

const Toaster = ({ ...props }: ToasterProps) => {
  const { theme = 'system' } = useTheme();

  return (
    <Sonner
      theme={theme as ToasterProps['theme']}
      className='toaster group'
      position='top-right'
      closeButton
      icons={{
        success: <Icons.circleCheck className='size-4 text-primary' />,
        error: <Icons.alertCircle className='size-4 text-destructive' />,
        warning: <Icons.warning className='size-4 text-chart-2' />,
        info: <Icons.info className='size-4 text-primary' />
      }}
      toastOptions={{
        classNames: {
          toast: 'border-border bg-card text-foreground pr-8 shadow-lg',
          title: 'text-sm font-medium text-foreground',
          description: 'text-muted-foreground text-sm',
          closeButton: 'border-border bg-muted text-muted-foreground hover:text-foreground',
          success: 'border-primary/35',
          error: 'border-destructive/40',
          warning: 'border-chart-2/40',
          info: 'border-primary/35'
        }
      }}
      {...props}
    />
  );
};

export { Toaster };
