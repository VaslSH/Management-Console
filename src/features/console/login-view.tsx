'use client';

import { Icons } from '@/components/icons';
import Image from 'next/image';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { api, ApiError } from '@/lib/api';
import {
  firstApp,
  hasSystemAccess,
  isHostedPreview,
  sessionFromPayload,
  writeSession,
  type FirstSignupPayload,
  type SessionPayload
} from '@/lib/session';
import { cn } from '@/lib/utils';
import { useRouter } from 'next/navigation';
import { useEffect, useState, type SyntheticEvent } from 'react';
import { toast } from 'sonner';
import { Field } from './shell';
import { ThemeSwitch } from './theme-switch';

function loginError(err: unknown, signup = false) {
  if (err instanceof ApiError) {
    if (err.status === 400) return err.message || 'Invalid request.';
    if (err.status === 401) return 'Invalid email or password.';
    if (err.status === 403)
      return 'This account is blocked. Try again later or ask an administrator.';
    if (signup && err.status === 409) return err.message || 'Email already registered.';
  }
  return err instanceof Error ? err.message : signup ? 'Sign-up failed.' : 'Sign-in failed.';
}

type Mode = 'checking' | 'signup' | 'login';

export function LoginView() {
  const router = useRouter();
  const [mode, setMode] = useState<Mode>(isHostedPreview() ? 'login' : 'checking');
  const [email, setEmail] = useState('');
  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);

  useEffect(() => {
    if (isHostedPreview()) return;

    let active = true;

    async function bootstrap() {
      try {
        const data = await api<SessionPayload>('/auth/session');
        if (!active) return;
        if (data?.authenticated) {
          const session = sessionFromPayload(data);
          writeSession(session.email, session.access);
          router.replace(
            hasSystemAccess(session.access)
              ? '/dashboard/'
              : `/applications/?name=${encodeURIComponent(firstApp(session.access))}`
          );
          return;
        }
      } catch {
        // Signed out or the session endpoint is unreachable; setup status decides.
      }

      try {
        const status = await api<FirstSignupPayload>('/auth/first-signup');
        if (!active) return;
        setMode(status?.first_signup ? 'signup' : 'login');
      } catch (err) {
        if (!active) return;
        setMode('login');
        setError(loginError(err));
      }
    }

    void bootstrap();
    return () => {
      active = false;
    };
  }, [router]);

  const signup = mode === 'signup';

  async function submit(event: SyntheticEvent<HTMLFormElement>) {
    event.preventDefault();
    if (mode === 'checking') return;
    setError('');
    setBusy(true);
    try {
      if (isHostedPreview()) {
        writeSession(email, { system: 'ADMIN' });
        router.replace('/dashboard/');
        return;
      }
      if (signup) {
        if (password !== confirm) {
          const message = 'Passwords do not match.';
          setError(message);
          toast.error(message);
          return;
        }
        if (password.length < 8 || password.length > 72) {
          const message = 'The password must be between 8 and 72 characters.';
          setError(message);
          toast.error(message);
          return;
        }
        if (firstName.trim().length < 2 || firstName.trim().length > 50) {
          const message = 'The first name must be between 2 and 50 characters.';
          setError(message);
          toast.error(message);
          return;
        }
        if (lastName.trim().length < 2 || lastName.trim().length > 50) {
          const message = 'The last name must be between 2 and 50 characters.';
          setError(message);
          toast.error(message);
          return;
        }
        const data = await api<SessionPayload>('/auth/initial-signup', {
          method: 'POST',
          body: JSON.stringify({
            email,
            password,
            first_name: firstName.trim(),
            last_name: lastName.trim()
          })
        });
        const session = sessionFromPayload(data, email);
        writeSession(session.email, session.access);
        toast.success('Account created.');
        if (hasSystemAccess(session.access)) router.replace('/dashboard/');
        else router.replace(`/applications/?name=${encodeURIComponent(firstApp(session.access))}`);
        return;
      }
      const data = await api<SessionPayload>('/auth/login', {
        method: 'POST',
        body: JSON.stringify({ email, password })
      });
      const session = sessionFromPayload(data, email);
      writeSession(session.email, session.access);
      if (hasSystemAccess(session.access)) router.replace('/dashboard/');
      else router.replace(`/applications/?name=${encodeURIComponent(firstApp(session.access))}`);
    } catch (err) {
      if (
        signup &&
        err instanceof ApiError &&
        err.status === 400 &&
        /no longer available/i.test(err.message)
      ) {
        setMode('login');
        setPassword('');
        setConfirm('');
      }
      const message = loginError(err, signup);
      setError(message);
      toast.error(message);
    } finally {
      setBusy(false);
    }
  }

  if (mode === 'checking') {
    return (
      <div className='flex min-h-screen items-center justify-center px-4 py-10'>
        <div className='border-border bg-card/90 flex w-full max-w-md items-center gap-2 rounded-lg border px-6 py-8 text-sm'>
          <Icons.spinner className='animate-spin' />
          Checking server status…
        </div>
      </div>
    );
  }

  return (
    <div className='flex min-h-screen items-center justify-center px-4 py-10'>
      <form
        onSubmit={submit}
        className='border-border bg-card/90 w-full max-w-md overflow-hidden rounded-lg border shadow-[0_24px_50px_-28px_oklch(0.2_0.04_250/0.55)]'
      >
        <div className='h-1 bg-[linear-gradient(90deg,var(--primary),oklch(0.83_0.165_78))]' />
        <div className='p-6 md:p-8'>
          <div className='flex items-start justify-between gap-4'>
            <Image
              src={`${process.env.NEXT_PUBLIC_BASE_PATH ?? ''}/vasl-logo.png`}
              alt='Vasl'
              width={252}
              height={56}
              className='vasl-wordmark h-14 w-auto'
              style={{ width: 'auto' }}
            />
            <ThemeSwitch />
          </div>
          <p className='vasl-kicker mt-6'>{signup ? 'Setup' : 'Console'}</p>
          <h1
            className={cn(
              'font-[family-name:var(--font-display)] mt-2 leading-[0.95] font-bold tracking-normal uppercase',
              signup ? 'text-3xl' : 'text-4xl'
            )}
          >
            {signup ? 'Create the first account' : 'Sign in'}
          </h1>
          <p className='text-muted-foreground mt-3 text-sm leading-6'>
            {signup
              ? 'This server has no operator yet. The account you create here administers the machine.'
              : isHostedPreview()
                ? 'Any email and password opens this preview.'
                : 'Use the operator account for this media server.'}
          </p>
          <div className='mt-6 flex flex-col gap-4'>
            {signup ? (
              <div className='grid gap-4 sm:grid-cols-2'>
                <Field label='First name'>
                  <Input
                    className='h-9'
                    required
                    minLength={2}
                    maxLength={50}
                    value={firstName}
                    onChange={(event) => setFirstName(event.target.value)}
                    autoComplete='given-name'
                    disabled={busy}
                  />
                </Field>
                <Field label='Last name'>
                  <Input
                    className='h-9'
                    required
                    minLength={2}
                    maxLength={50}
                    value={lastName}
                    onChange={(event) => setLastName(event.target.value)}
                    autoComplete='family-name'
                    disabled={busy}
                  />
                </Field>
              </div>
            ) : null}
            <Field label='Email'>
              <Input
                className='h-9'
                type={isHostedPreview() ? 'text' : 'email'}
                required
                autoFocus
                value={email}
                onChange={(event) => setEmail(event.target.value)}
                autoComplete='username'
                disabled={busy}
              />
            </Field>
            <PasswordField
              label='Password'
              value={password}
              onChange={setPassword}
              visible={showPassword}
              onToggle={() => setShowPassword((value) => !value)}
              autoComplete={signup ? 'new-password' : 'current-password'}
              disabled={busy}
              minLength={8}
              maxLength={72}
            />
            {signup ? (
              <PasswordField
                label='Confirm password'
                value={confirm}
                onChange={setConfirm}
                visible={showConfirm}
                onToggle={() => setShowConfirm((value) => !value)}
                autoComplete='new-password'
                disabled={busy}
                minLength={8}
                maxLength={72}
              />
            ) : null}
          </div>
          {error ? (
            <p className='border-destructive/40 bg-destructive/10 text-destructive mt-4 flex items-start gap-2 rounded-md border px-3 py-2 text-sm'>
              <Icons.warning className='mt-0.5 size-4 shrink-0' />
              <span>{error}</span>
            </p>
          ) : null}
          <Button type='submit' className='mt-6 h-9 w-full' disabled={busy}>
            {busy ? (
              <Icons.spinner className='animate-spin' />
            ) : signup ? (
              <Icons.add />
            ) : (
              <Icons.login />
            )}
            {busy ? 'Working…' : signup ? 'Create account' : 'Sign in'}
          </Button>
        </div>
      </form>
    </div>
  );
}

function PasswordField({
  label,
  value,
  onChange,
  visible,
  onToggle,
  autoComplete,
  disabled,
  minLength,
  maxLength
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  visible: boolean;
  onToggle: () => void;
  autoComplete: string;
  disabled: boolean;
  minLength?: number;
  maxLength?: number;
}) {
  return (
    <Field label={label}>
      <div className='relative'>
        <Input
          className='h-9 pr-9'
          type={visible ? 'text' : 'password'}
          required
          value={value}
          onChange={(event) => onChange(event.target.value)}
          autoComplete={autoComplete}
          disabled={disabled}
          minLength={minLength}
          maxLength={maxLength}
        />
        <button
          type='button'
          className='text-muted-foreground hover:text-foreground absolute top-1/2 right-1 inline-flex size-7 -translate-y-1/2 items-center justify-center'
          onClick={onToggle}
          aria-label={visible ? `Hide ${label.toLowerCase()}` : `Show ${label.toLowerCase()}`}
          disabled={disabled}
        >
          {visible ? <Icons.eyeOff className='size-4' /> : <Icons.eye className='size-4' />}
        </button>
      </div>
    </Field>
  );
}
