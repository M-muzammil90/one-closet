import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { zodResolver } from '@hookform/resolvers/zod';
import { ArrowRight, CheckCircle2, Eye, EyeOff, Lock, Mail, Phone, Sparkles, User } from 'lucide-react';
import { useForm } from 'react-hook-form';
import { z } from 'zod';
import { BrandImage } from '../../components/common/BrandImage';
import { STUDIO_ASSETS } from '../../data/assets';
import { useCmsStore } from '../../store/useCmsStore';
import { useShopStore } from '../../store/useShopStore';

const loginSchema = z.object({
  email: z.string().trim().email('Enter a valid email address.'),
  password: z.string().min(4, 'Enter your local demo password.'),
});

const registerSchema = z
  .object({
    name: z.string().trim().min(2, 'Enter your full name.'),
    email: z.string().trim().email('Enter a valid email address.'),
    phone: z.string().trim().min(10, 'Enter a valid phone number.'),
    password: z.string().min(6, 'Use at least 6 characters for the demo password.'),
    confirmPassword: z.string(),
  })
  .refine((d) => d.password === d.confirmPassword, {
    message: 'Passwords do not match.',
    path: ['confirmPassword'],
  });

const forgotSchema = z.object({
  email: z.string().trim().email('Enter a valid email address.'),
});

type AuthMode = 'login' | 'register' | 'forgot';

function AuthShell({
  mode,
  title,
  subtitle,
  image,
  imageAlt,
  children,
}: {
  mode: AuthMode;
  title: string;
  subtitle: string;
  image: string;
  imageAlt: string;
  children: React.ReactNode;
}) {
  const brandName = useCmsStore((s) => s.settings.brandName) || 'MUZAVE';

  return (
    <div className="bg-[#F5F5F2]/55 py-8 md:py-12">
      <div className="mz-container max-w-5xl">
        <div className="grid grid-cols-1 overflow-hidden rounded-2xl border border-[#E8E8E5] bg-white shadow-sm lg:grid-cols-12">
          {/* Editorial Visual Column */}
          <div className="relative hidden min-h-[540px] flex-col justify-between overflow-hidden bg-[#171717] p-8 text-white lg:col-span-5 lg:flex">
            <BrandImage
              src={image}
              alt={imageAlt}
              preset="top"
              className="absolute inset-0 h-full w-full object-cover opacity-85"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-[#171717]/90 via-[#171717]/30 to-[#171717]/55" />

            <div className="relative z-10 flex items-center justify-between">
              <span className="font-display text-lg font-semibold uppercase tracking-[0.22em] text-white">
                {brandName}
              </span>
              <span className="rounded-full border border-white/25 bg-black/25 px-3 py-1 text-[10px] font-medium uppercase tracking-[0.14em] text-white/90 backdrop-blur-sm">
                Studio Access
              </span>
            </div>

            <div className="relative z-10 space-y-4">
              <p className="text-[11px] font-medium uppercase tracking-[0.16em] text-white/75">
                Contemporary Apparel
              </p>
              <h2 className="font-display text-2xl font-medium leading-tight tracking-tight text-white">
                Tailored silhouettes and heavyweight essentials built for everyday uniform dressing.
              </h2>
              <ul className="space-y-2 border-t border-white/15 pt-4 text-xs text-white/85">
                <li className="flex items-center gap-2">
                  <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-[#CBD3C2]" />
                  <span>Instant local order tracking &amp; printable receipts</span>
                </li>
                <li className="flex items-center gap-2">
                  <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-[#CBD3C2]" />
                  <span>Saved delivery address &amp; wishlist items</span>
                </li>
                <li className="flex items-center gap-2">
                  <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-[#CBD3C2]" />
                  <span>Frontend demo state saved in your browser</span>
                </li>
              </ul>
            </div>
          </div>

          {/* Form Column */}
          <div className="flex flex-col justify-between p-6 sm:p-10 lg:col-span-7 lg:p-11">
            <div>
              {mode !== 'forgot' && (
                <div className="mb-7 inline-grid w-full grid-cols-2 rounded-lg border border-[#E8E8E5] bg-[#F5F5F2] p-1">
                  <Link
                    to="/login"
                    className={`rounded-md py-2 text-center text-xs font-medium transition-all ${
                      mode === 'login'
                        ? 'bg-white text-[#171717] shadow-xs'
                        : 'text-[#666663] hover:text-[#171717]'
                    }`}
                  >
                    Sign In
                  </Link>
                  <Link
                    to="/register"
                    className={`rounded-md py-2 text-center text-xs font-medium transition-all ${
                      mode === 'register'
                        ? 'bg-white text-[#171717] shadow-xs'
                        : 'text-[#666663] hover:text-[#171717]'
                    }`}
                  >
                    Create Account
                  </Link>
                </div>
              )}

              <div>
                <p className="text-[11px] font-medium uppercase tracking-[0.14em] text-[#626B55]">
                  Local Demo Account UI
                </p>
                <h1 className="mt-1.5 font-display text-2xl font-medium tracking-tight text-[#171717] sm:text-3xl">
                  {title}
                </h1>
                <p className="mt-1.5 text-sm text-[#666663]">{subtitle}</p>
              </div>

              <div className="mt-7">{children}</div>
            </div>

            <p className="mt-8 border-t border-[#E8E8E5] pt-4 text-[11px] leading-relaxed text-[#666663]">
              Frontend-only prototype: profiles are stored locally in browser{' '}
              <span className="font-mono">localStorage</span> and do not perform real server
              authentication. Do not enter personal passwords you use elsewhere.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}

export function LoginPage() {
  const navigate = useNavigate();
  const demoLogin = useShopStore((s) => s.demoLogin);
  const pushToast = useShopStore((s) => s.pushToast);
  const [serverError, setServerError] = useState('');
  const [showPassword, setShowPassword] = useState(false);

  const {
    register,
    handleSubmit,
    setValue,
    formState: { errors },
  } = useForm<z.infer<typeof loginSchema>>({
    resolver: zodResolver(loginSchema),
  });

  const onSubmit = (values: z.infer<typeof loginSchema>) => {
    setServerError('');
    const res = demoLogin(values.email, values.password);
    if (!res.ok) {
      setServerError(res.error ?? 'Could not sign in.');
      return;
    }
    pushToast('Signed in to local demo account.');
    navigate('/account');
  };

  return (
    <AuthShell
      mode="login"
      title="Welcome back"
      subtitle="Sign in to view your demo profile, saved wishlist, and order receipts."
      image={STUDIO_ASSETS.menEditorial}
      imageAlt="MUZAVE Menswear editorial portrait"
    >
      <form onSubmit={handleSubmit(onSubmit)} noValidate className="space-y-4">
        {serverError && (
          <div className="rounded-lg border border-[#E6C7C7] bg-[#FDF5F5] px-3.5 py-2.5 text-xs text-[#8B2E2E]">
            {serverError}
          </div>
        )}

        <div>
          <label htmlFor="login-email" className="mb-1.5 block text-xs font-medium text-[#171717]">
            Email Address
          </label>
          <div className="relative">
            <Mail className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#777777]" />
            <input
              id="login-email"
              type="email"
              placeholder="name@example.com"
              className="w-full rounded-lg border border-[#E8E8E5] bg-[#FAFAFA] py-2.5 pl-10 pr-3.5 text-sm text-[#171717] transition-colors placeholder:text-[#8E8E89] focus:border-[#171717] focus:bg-white focus:outline-none"
              {...register('email')}
            />
          </div>
          {errors.email && <p className="mt-1 text-xs text-[#8B2E2E]">{errors.email.message}</p>}
        </div>

        <div>
          <div className="mb-1.5 flex items-center justify-between">
            <label htmlFor="login-password" className="text-xs font-medium text-[#171717]">
              Demo Password
            </label>
            <Link
              to="/forgot-password"
              className="text-xs text-[#666663] underline-offset-4 hover:text-[#171717] hover:underline"
            >
              Forgot password?
            </Link>
          </div>
          <div className="relative">
            <Lock className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#777777]" />
            <input
              id="login-password"
              type={showPassword ? 'text' : 'password'}
              placeholder="Enter password"
              className="w-full rounded-lg border border-[#E8E8E5] bg-[#FAFAFA] py-2.5 pl-10 pr-10 text-sm text-[#171717] transition-colors placeholder:text-[#8E8E89] focus:border-[#171717] focus:bg-white focus:outline-none"
              {...register('password')}
            />
            <button
              type="button"
              onClick={() => setShowPassword((p) => !p)}
              aria-label={showPassword ? 'Hide password' : 'Show password'}
              className="absolute right-3 top-1/2 -translate-y-1/2 text-[#777777] hover:text-[#171717]"
            >
              {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
            </button>
          </div>
          {errors.password && (
            <p className="mt-1 text-xs text-[#8B2E2E]">{errors.password.message}</p>
          )}
        </div>

        <button
          type="submit"
          className="inline-flex h-11 w-full items-center justify-center gap-2 rounded-lg bg-[#171717] text-xs font-medium uppercase tracking-[0.12em] text-white transition-colors hover:bg-[#343B2E]"
        >
          <span>Sign In (Demo)</span>
          <ArrowRight className="h-3.5 w-3.5" />
        </button>

        <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-[#E8E8E5] bg-[#F5F5F2]/75 px-4 py-3 text-xs">
          <div>
            <p className="flex items-center gap-1.5 font-medium text-[#171717]">
              <Sparkles className="h-3.5 w-3.5 text-[#626B55]" />
              Quick Demo Credentials
            </p>
            <p className="mt-0.5 font-mono text-[11px] text-[#666663]">
              demo@muzave.local / demo1234
            </p>
          </div>
          <button
            type="button"
            onClick={() => {
              setValue('email', 'demo@muzave.local', { shouldValidate: true });
              setValue('password', 'demo1234', { shouldValidate: true });
            }}
            className="whitespace-nowrap rounded-full border border-[#D4D6CE] bg-white px-3.5 py-1.5 text-[11px] font-medium text-[#171717] transition-colors hover:border-[#171717]"
          >
            Auto-fill
          </button>
        </div>

        <p className="pt-1 text-center text-xs text-[#666663]">
          New to MUZAVE?{' '}
          <Link to="/register" className="font-medium text-[#171717] underline underline-offset-4">
            Create a demo account
          </Link>
        </p>
      </form>
    </AuthShell>
  );
}

export function RegisterPage() {
  const navigate = useNavigate();
  const demoRegister = useShopStore((s) => s.demoRegister);
  const pushToast = useShopStore((s) => s.pushToast);
  const [serverError, setServerError] = useState('');
  const [showPassword, setShowPassword] = useState(false);

  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<z.infer<typeof registerSchema>>({
    resolver: zodResolver(registerSchema),
  });

  const onSubmit = (values: z.infer<typeof registerSchema>) => {
    setServerError('');
    const res = demoRegister({
      name: values.name,
      email: values.email,
      phone: values.phone,
      password: values.password,
    });
    if (!res.ok) {
      setServerError(res.error ?? 'Could not register.');
      return;
    }
    pushToast('Local demo account created.');
    navigate('/account');
  };

  return (
    <AuthShell
      mode="register"
      title="Create your account"
      subtitle="Save a local demo customer profile for faster prototype checkout and receipts."
      image={STUDIO_ASSETS.womenEditorial}
      imageAlt="MUZAVE Womenswear editorial portrait"
    >
      <form onSubmit={handleSubmit(onSubmit)} noValidate className="space-y-4">
        {serverError && (
          <div className="rounded-lg border border-[#E6C7C7] bg-[#FDF5F5] px-3.5 py-2.5 text-xs text-[#8B2E2E]">
            {serverError}
          </div>
        )}

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <label htmlFor="reg-name" className="mb-1.5 block text-xs font-medium text-[#171717]">
              Full Name
            </label>
            <div className="relative">
              <User className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#777777]" />
              <input
                id="reg-name"
                type="text"
                placeholder="Ahsan Raza"
                className="w-full rounded-lg border border-[#E8E8E5] bg-[#FAFAFA] py-2.5 pl-10 pr-3.5 text-sm text-[#171717] transition-colors placeholder:text-[#8E8E89] focus:border-[#171717] focus:bg-white focus:outline-none"
                {...register('name')}
              />
            </div>
            {errors.name && <p className="mt-1 text-xs text-[#8B2E2E]">{errors.name.message}</p>}
          </div>

          <div>
            <label htmlFor="reg-phone" className="mb-1.5 block text-xs font-medium text-[#171717]">
              Phone Number
            </label>
            <div className="relative">
              <Phone className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#777777]" />
              <input
                id="reg-phone"
                type="tel"
                placeholder="0300 1234567"
                className="w-full rounded-lg border border-[#E8E8E5] bg-[#FAFAFA] py-2.5 pl-10 pr-3.5 text-sm text-[#171717] transition-colors placeholder:text-[#8E8E89] focus:border-[#171717] focus:bg-white focus:outline-none"
                {...register('phone')}
              />
            </div>
            {errors.phone && (
              <p className="mt-1 text-xs text-[#8B2E2E]">{errors.phone.message}</p>
            )}
          </div>
        </div>

        <div>
          <label htmlFor="reg-email" className="mb-1.5 block text-xs font-medium text-[#171717]">
            Email Address
          </label>
          <div className="relative">
            <Mail className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#777777]" />
            <input
              id="reg-email"
              type="email"
              placeholder="you@example.com"
              className="w-full rounded-lg border border-[#E8E8E5] bg-[#FAFAFA] py-2.5 pl-10 pr-3.5 text-sm text-[#171717] transition-colors placeholder:text-[#8E8E89] focus:border-[#171717] focus:bg-white focus:outline-none"
              {...register('email')}
            />
          </div>
          {errors.email && <p className="mt-1 text-xs text-[#8B2E2E]">{errors.email.message}</p>}
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <label htmlFor="reg-pass" className="mb-1.5 block text-xs font-medium text-[#171717]">
              Demo Password
            </label>
            <div className="relative">
              <Lock className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#777777]" />
              <input
                id="reg-pass"
                type={showPassword ? 'text' : 'password'}
                placeholder="Min. 6 characters"
                className="w-full rounded-lg border border-[#E8E8E5] bg-[#FAFAFA] py-2.5 pl-10 pr-10 text-sm text-[#171717] transition-colors placeholder:text-[#8E8E89] focus:border-[#171717] focus:bg-white focus:outline-none"
                {...register('password')}
              />
              <button
                type="button"
                onClick={() => setShowPassword((p) => !p)}
                aria-label={showPassword ? 'Hide password' : 'Show password'}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-[#777777] hover:text-[#171717]"
              >
                {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              </button>
            </div>
            {errors.password && (
              <p className="mt-1 text-xs text-[#8B2E2E]">{errors.password.message}</p>
            )}
          </div>

          <div>
            <label htmlFor="reg-confirm" className="mb-1.5 block text-xs font-medium text-[#171717]">
              Confirm Password
            </label>
            <div className="relative">
              <Lock className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#777777]" />
              <input
                id="reg-confirm"
                type={showPassword ? 'text' : 'password'}
                placeholder="Repeat password"
                className="w-full rounded-lg border border-[#E8E8E5] bg-[#FAFAFA] py-2.5 pl-10 pr-3.5 text-sm text-[#171717] transition-colors placeholder:text-[#8E8E89] focus:border-[#171717] focus:bg-white focus:outline-none"
                {...register('confirmPassword')}
              />
            </div>
            {errors.confirmPassword && (
              <p className="mt-1 text-xs text-[#8B2E2E]">{errors.confirmPassword.message}</p>
            )}
          </div>
        </div>

        <button
          type="submit"
          className="inline-flex h-11 w-full items-center justify-center gap-2 rounded-lg bg-[#171717] text-xs font-medium uppercase tracking-[0.12em] text-white transition-colors hover:bg-[#343B2E]"
        >
          <span>Create Demo Account</span>
          <ArrowRight className="h-3.5 w-3.5" />
        </button>

        <p className="pt-1 text-center text-xs text-[#666663]">
          Already registered?{' '}
          <Link to="/login" className="font-medium text-[#171717] underline underline-offset-4">
            Sign in
          </Link>
        </p>
      </form>
    </AuthShell>
  );
}

export function ForgotPasswordPage() {
  const [submittedEmail, setSubmittedEmail] = useState('');
  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<z.infer<typeof forgotSchema>>({
    resolver: zodResolver(forgotSchema),
  });

  const onSubmit = (values: z.infer<typeof forgotSchema>) => {
    setSubmittedEmail(values.email);
  };

  return (
    <AuthShell
      mode="forgot"
      title="Reset Demo Password"
      subtitle="Password recovery preview state (no email is sent in this frontend-only prototype)."
      image={STUDIO_ASSETS.shirtTrousers}
      imageAlt="MUZAVE tailored outerwear editorial look"
    >
      {submittedEmail ? (
        <div className="space-y-4">
          <div className="rounded-lg border border-[#CBD3C2] bg-[#F1F4EE] p-4 text-xs leading-relaxed text-[#343B2E]">
            Demo notice: no real password recovery email was sent to{' '}
            <strong>{submittedEmail}</strong>. Connect an authentication service later to dispatch
            reset links.
          </div>
          <Link
            to="/login"
            className="flex h-11 w-full items-center justify-center rounded-lg bg-[#171717] text-xs font-medium uppercase tracking-[0.12em] text-white hover:bg-[#343B2E]"
          >
            Back to Sign In
          </Link>
        </div>
      ) : (
        <form onSubmit={handleSubmit(onSubmit)} noValidate className="space-y-4">
          <div>
            <label htmlFor="fp-email" className="mb-1.5 block text-xs font-medium text-[#171717]">
              Account Email
            </label>
            <div className="relative">
              <Mail className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#777777]" />
              <input
                id="fp-email"
                type="email"
                placeholder="name@example.com"
                className="w-full rounded-lg border border-[#E8E8E5] bg-[#FAFAFA] py-2.5 pl-10 pr-3.5 text-sm text-[#171717] transition-colors placeholder:text-[#8E8E89] focus:border-[#171717] focus:bg-white focus:outline-none"
                {...register('email')}
              />
            </div>
            {errors.email && <p className="mt-1 text-xs text-[#8B2E2E]">{errors.email.message}</p>}
          </div>
          <button
            type="submit"
            className="h-11 w-full rounded-lg bg-[#171717] text-xs font-medium uppercase tracking-[0.12em] text-white hover:bg-[#343B2E]"
          >
            Preview Reset State
          </button>
          <p className="text-center text-xs text-[#666663]">
            <Link to="/login" className="underline underline-offset-4 hover:text-[#171717]">
              Return to sign in
            </Link>
          </p>
        </form>
      )}
    </AuthShell>
  );
}
