'use client';

import { Icons } from '@/components/icons';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { useEffect, useRef, useState } from 'react';

type Pending = {
  title: string;
  description: string;
  confirmLabel: string;
  resolve: (accepted: boolean) => void;
};

let ask: ((pending: Pending) => void) | null = null;

export function confirmAction(options: { title: string; description: string; confirmLabel?: string }) {
  return new Promise<boolean>((resolve) => {
    if (!ask) {
      resolve(false);
      return;
    }
    ask({
      title: options.title,
      description: options.description,
      confirmLabel: options.confirmLabel ?? 'Delete',
      resolve
    });
  });
}

export function ConfirmHost() {
  const [pending, setPending] = useState<Pending | null>(null);
  const [open, setOpen] = useState(false);
  const pendingRef = useRef<Pending | null>(null);

  useEffect(() => {
    ask = (next) => {
      pendingRef.current?.resolve(false);
      pendingRef.current = next;
      setPending(next);
      setOpen(true);
    };
    return () => {
      ask = null;
      pendingRef.current?.resolve(false);
      pendingRef.current = null;
    };
  }, []);

  function settle(accepted: boolean) {
    const current = pendingRef.current;
    if (!current) return;
    pendingRef.current = { ...current, resolve: () => {} };
    current.resolve(accepted);
    setPending(pendingRef.current);
    setOpen(false);
  }

  return (
    <Dialog open={open} onOpenChange={(next) => { if (!next) settle(false); }}>
      <DialogContent className='gap-0 overflow-hidden p-0 sm:max-w-md' showCloseButton={false}>
        <div className='flex gap-4 p-5'>
          <div className='bg-destructive/10 text-destructive flex size-10 shrink-0 items-center justify-center rounded-full'>
            <Icons.warning className='size-5' />
          </div>
          <DialogHeader className='min-w-0 gap-1.5 text-left'>
            <DialogTitle className='font-[family-name:var(--font-display)] text-xl leading-none font-bold tracking-normal uppercase'>
              {pending?.title}
            </DialogTitle>
            <DialogDescription>{pending?.description}</DialogDescription>
          </DialogHeader>
        </div>
        <DialogFooter>
          <Button type='button' variant='outline' onClick={() => settle(false)}>Cancel</Button>
          <Button type='button' variant='destructive' onClick={() => settle(true)}>{pending?.confirmLabel ?? 'Delete'}</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
