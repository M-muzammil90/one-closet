import { useState } from 'react';
import { Link, useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import { zodResolver } from '@hookform/resolvers/zod';
import { ArrowRight, CheckCircle2, Eye, EyeOff, Lock, Mail, Phone, User } from 'lucide-react';
import { useForm } from 'react-hook-form';
import { z } from 'zod';
import { BrandImage } from '../../components/common/BrandImage';
import { ButtonLoader } from '../../components/common/ZevranoLoader';
import { STUDIO_ASSETS } from '../../data/assets';
import { useCmsStore } from '../../store/useCmsStore';
import { useShopStore } from '../../store/useShopStore';
import { Seo } from '../../components/common/Seo';

const loginSchema = z.object({
  email: z.string().trim().email('Enter a valid email address.'),
  password: z.string().min(1, 'Enter your password.'),
});

const registerSchema = z.object({
  name: z.string().trim().min(2, 'Enter your full name.'),
  email: z.string().trim().email('Enter a valid email address.'),
  phone: z.string().trim().min(10, 'Enter a valid phone number.'),
  password: z.string().min(8, 'Use at least 8 characters.'),
  confirmPassword: z.string(),
}).refine((d) => d.password === d.confirmPassword, { message: 'Passwords do not match.', path: ['confirmPassword'] });

const otpSchema = z.object({ otp: z.string().trim().regex(/^\d{6}$/, 'Enter the 6-digit code.') });
const forgotSchema = z.object({ email: z.string().trim().email('Enter a valid email address.') });

type AuthMode = 'login' | 'register' | 'forgot';

function AuthShell({ mode, title, subtitle, image, imageAlt, children }: { mode: AuthMode; title: string; subtitle: string; image: string; imageAlt: string; children: React.ReactNode; }) {
  const brandName = useCmsStore((s) => s.settings.brandName) || 'ZEVRANO';
  return (
    <div className="bg-[#F5F5F2]/55 py-8 md:py-12">
      <div className="mz-container max-w-5xl">
        <div className="grid grid-cols-1 overflow-hidden rounded-2xl border border-[#E8E8E5] bg-white shadow-sm lg:grid-cols-12">
          <div className="relative hidden min-h-[540px] flex-col justify-between overflow-hidden bg-[#171717] p-8 text-white lg:col-span-5 lg:flex">
            <BrandImage src={image} alt={imageAlt} preset="top" className="absolute inset-0 h-full w-full object-cover opacity-85" />
            <div className="absolute inset-0 bg-gradient-to-t from-[#171717]/90 via-[#171717]/30 to-[#171717]/55" />
            <div className="relative z-10 flex items-center justify-between">
              <span className="font-display text-lg font-semibold uppercase tracking-[0.22em] text-white">{brandName}</span>
              <span className="rounded-full border border-white/25 bg-black/25 px-3 py-1 text-[10px] font-medium uppercase tracking-[0.14em] text-white/90 backdrop-blur-sm">Studio Access</span>
            </div>
            <div className="relative z-10 space-y-4">
              <p className="text-[11px] font-medium uppercase tracking-[0.16em] text-white/75">Contemporary Apparel</p>
              <h2 className="font-display text-2xl font-medium leading-tight tracking-tight text-white">Tailored silhouettes and heavyweight essentials built for everyday uniform dressing.</h2>
              <ul className="space-y-2 border-t border-white/15 pt-4 text-xs text-white/85">
                <li className="flex items-center gap-2"><CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-[#CBD3C2]" /><span>Secure account & order tracking</span></li>
                <li className="flex items-center gap-2"><CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-[#CBD3C2]" /><span>Saved delivery details & wishlist</span></li>
                <li className="flex items-center gap-2"><CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-[#CBD3C2]" /><span>Email-verified checkout for real orders</span></li>
              </ul>
            </div>
          </div>
          <div className="flex flex-col justify-between p-6 sm:p-10 lg:col-span-7 lg:p-11">
            <div>
              {mode !== 'forgot' && (
                <div className="mb-7 inline-grid w-full grid-cols-2 rounded-lg border border-[#E8E8E5] bg-[#F5F5F2] p-1">
                  <Link to="/login" className={`rounded-md py-2 text-center text-xs font-medium transition-all ${mode === 'login' ? 'bg-white text-[#171717] shadow-xs' : 'text-[#666663] hover:text-[#171717]'}`}>Sign In</Link>
                  <Link to="/register" className={`rounded-md py-2 text-center text-xs font-medium transition-all ${mode === 'register' ? 'bg-white text-[#171717] shadow-xs' : 'text-[#666663] hover:text-[#171717]'}`}>Create Account</Link>
                </div>
              )}
              <div>
                <p className="text-[11px] font-medium uppercase tracking-[0.14em] text-[#626B55]">{brandName} Account</p>
                <h1 className="mt-1.5 font-display text-2xl font-medium tracking-tight text-[#171717] sm:text-3xl">{title}</h1>
                <p className="mt-1.5 text-sm text-[#666663]">{subtitle}</p>
              </div>
              <div className="mt-7">{children}</div>
            </div>
            <p className="mt-8 border-t border-[#E8E8E5] pt-4 text-[11px] leading-relaxed text-[#666663]">Your account is secured with email verification. Never share your password or OTP codes.</p>
          </div>
        </div>
      </div>
    </div>
  );
}

export function LoginPage() {
  const navigate = useNavigate();
  const location = useLocation();
  const login = useShopStore((s) => s.login);
  const pushToast = useShopStore((s) => s.pushToast);
  const [serverError, setServerError] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const { register, handleSubmit, formState: { errors, isSubmitting } } = useForm<z.infer<typeof loginSchema>>({ resolver: zodResolver(loginSchema) });
  const onSubmit = async (values: z.infer<typeof loginSchema>) => {
    setServerError('');
    const res = await login(values.email, values.password);
    if (!res.ok) { setServerError(res.error ?? 'Could not sign in.'); return; }
    pushToast('Signed in successfully.');
    const to = (location.state as any)?.from || (res.user?.role === 'admin' ? '/admin' : '/account');
    navigate(to);
  };
  return (
    <><Seo title="Sign In" description="Sign in to your ZEVRANO account." canonicalPath="/login" noindex /><AuthShell mode="login" title="Welcome back" subtitle="Sign in to manage your orders, profile, and wishlist." image={STUDIO_ASSETS.menEditorial} imageAlt="ZEVRANO Menswear editorial portrait">
      <form onSubmit={handleSubmit(onSubmit)} noValidate className="space-y-4">
        {serverError && <div className="rounded-lg border border-[#E6C7C7] bg-[#FDF5F5] px-3.5 py-2.5 text-xs text-[#8B2E2E]">{serverError}</div>}
        <div>
          <label htmlFor="login-email" className="mb-1.5 block text-xs font-medium text-[#171717]">Email Address</label>
          <div className="relative">
            <Mail className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#777777]" />
            <input id="login-email" type="email" placeholder="name@example.com" className="w-full rounded-lg border border-[#E8E8E5] bg-[#FAFAFA] py-2.5 pl-10 pr-3.5 text-sm text-[#171717] transition-colors placeholder:text-[#8E8E89] focus:border-[#171717] focus:bg-white focus:outline-none" {...register('email')} />
          </div>
          {errors.email && <p className="mt-1 text-xs text-[#8B2E2E]">{errors.email.message}</p>}
        </div>
        <div>
          <div className="mb-1.5 flex items-center justify-between">
            <label htmlFor="login-password" className="text-xs font-medium text-[#171717]">Password</label>
            <Link to="/forgot-password" className="text-xs text-[#666663] underline-offset-4 hover:text-[#171717] hover:underline">Forgot password?</Link>
          </div>
          <div className="relative">
            <Lock className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#777777]" />
            <input id="login-password" type={showPassword ? 'text' : 'password'} placeholder="Enter password" className="w-full rounded-lg border border-[#E8E8E5] bg-[#FAFAFA] py-2.5 pl-10 pr-10 text-sm text-[#171717] transition-colors placeholder:text-[#8E8E89] focus:border-[#171717] focus:bg-white focus:outline-none" {...register('password')} />
            <button type="button" onClick={() => setShowPassword((p) => !p)} aria-label={showPassword ? 'Hide password' : 'Show password'} className="absolute right-3 top-1/2 -translate-y-1/2 text-[#777777] hover:text-[#171717]">{showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}</button>
          </div>
          {errors.password && <p className="mt-1 text-xs text-[#8B2E2E]">{errors.password.message}</p>}
        </div>
        <button type="submit" disabled={isSubmitting} className="inline-flex h-11 w-full items-center justify-center gap-2 rounded-lg bg-[#171717] text-xs font-medium uppercase tracking-[0.12em] text-white transition-colors hover:bg-[#343B2E] disabled:opacity-60">
          <ButtonLoader loading={isSubmitting} loadingText="Signing in…">
            <span className="inline-flex items-center gap-2"><span>Sign In</span><ArrowRight className="h-3.5 w-3.5" /></span>
          </ButtonLoader>
        </button>
        <p className="pt-1 text-center text-xs text-[#666663]">New to ZEVRANO? <Link to="/register" className="font-medium text-[#171717] underline underline-offset-4">Create an account</Link></p>
      </form>
    </AuthShell></>
  );
}

export function RegisterPage() {
  const navigate = useNavigate();
  const registerUser = useShopStore((s) => s.register);
  const verifyEmail = useShopStore((s) => s.verifyEmail);
  const resendEmailOtp = useShopStore((s) => s.resendEmailOtp);
  const pushToast = useShopStore((s) => s.pushToast);
  const [serverError, setServerError] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [step, setStep] = useState<'form' | 'otp'>('form');
  const [pendingEmail, setPendingEmail] = useState('');
  const [pendingName, setPendingName] = useState('');

  const form = useForm<z.infer<typeof registerSchema>>({ resolver: zodResolver(registerSchema) });
  const otpForm = useForm<z.infer<typeof otpSchema>>({ resolver: zodResolver(otpSchema) });

  const onSubmit = async (values: z.infer<typeof registerSchema>) => {
    setServerError('');
    const res = await registerUser({ name: values.name, email: values.email, phone: values.phone, password: values.password });
    if (!res.ok) { setServerError(res.error ?? 'Could not register.'); return; }
    setPendingEmail(values.email.trim().toLowerCase());
    setPendingName(values.name.trim());
    setStep('otp');
    pushToast('Verification code sent to your email.');
  };

  const onVerify = async (values: z.infer<typeof otpSchema>) => {
    setServerError('');
    const res = await verifyEmail(pendingEmail, values.otp);
    if (!res.ok) { setServerError(res.error ?? 'Verification failed.'); return; }
    pushToast('Email verified. Please sign in.');
    navigate('/login', { state: { verifiedEmail: pendingEmail } });
  };

  if (step === 'otp') {
    return (
      <><Seo title="Verify Email" description="Verify your ZEVRANO account email." canonicalPath="/register" noindex /><AuthShell mode="register" title="Verify your email" subtitle={`Enter the 6-digit code sent to ${pendingEmail}.`} image={STUDIO_ASSETS.womenEditorial} imageAlt="ZEVRANO Womenswear editorial portrait">
        <form onSubmit={otpForm.handleSubmit(onVerify)} noValidate className="space-y-4">
          {serverError && <div className="rounded-lg border border-[#E6C7C7] bg-[#FDF5F5] px-3.5 py-2.5 text-xs text-[#8B2E2E]">{serverError}</div>}
          <div className="rounded-lg border border-[#CBD3C2] bg-[#F1F4EE] p-4 text-xs leading-relaxed text-[#343B2E]">We sent a verification code to <strong>{pendingEmail}</strong>. The code expires in 10 minutes.</div>
          <div>
            <label htmlFor="reg-otp" className="mb-1.5 block text-xs font-medium text-[#171717]">Verification Code</label>
            <input id="reg-otp" type="text" inputMode="numeric" maxLength={6} placeholder="000000" className="w-full rounded-lg border border-[#E8E8E5] bg-[#FAFAFA] px-4 py-3 text-center font-mono text-lg tracking-[0.35em] text-[#171717] focus:border-[#171717] focus:bg-white focus:outline-none" {...otpForm.register('otp')} />
            {otpForm.formState.errors.otp && <p className="mt-1 text-xs text-[#8B2E2E]">{otpForm.formState.errors.otp.message}</p>}
          </div>
          <button type="submit" disabled={otpForm.formState.isSubmitting} className="inline-flex h-11 w-full items-center justify-center gap-2 rounded-lg bg-[#171717] text-xs font-medium uppercase tracking-[0.12em] text-white hover:bg-[#343B2E] disabled:opacity-60">
            <ButtonLoader loading={otpForm.formState.isSubmitting} loadingText="Verifying…">Verify Email</ButtonLoader>
          </button>
          <div className="flex items-center justify-between gap-3 text-xs">
            <button type="button" onClick={async () => { setServerError(''); const r = await resendEmailOtp(pendingEmail); if (r.ok) pushToast('A new code was sent.'); else setServerError(r.error || 'Could not resend.'); }} className="text-[#171717] underline underline-offset-4">Resend code</button>
            <button type="button" onClick={() => { setStep('form'); setServerError(''); }} className="text-[#666663] hover:text-[#171717]">Change email</button>
          </div>
        </form>
      </AuthShell></>
    );
  }

  return (
    <><Seo title="Create Account" description="Create your ZEVRANO account." canonicalPath="/register" noindex /><AuthShell mode="register" title="Create your account" subtitle="Register to place verified orders and track your purchases." image={STUDIO_ASSETS.womenEditorial} imageAlt="ZEVRANO Womenswear editorial portrait">
      <form onSubmit={form.handleSubmit(onSubmit)} noValidate className="space-y-4">
        {serverError && <div className="rounded-lg border border-[#E6C7C7] bg-[#FDF5F5] px-3.5 py-2.5 text-xs text-[#8B2E2E]">{serverError}</div>}
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <label htmlFor="reg-name" className="mb-1.5 block text-xs font-medium text-[#171717]">Full Name</label>
            <div className="relative"><User className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#777777]" /><input id="reg-name" type="text" placeholder="Ahsan Raza" className="w-full rounded-lg border border-[#E8E8E5] bg-[#FAFAFA] py-2.5 pl-10 pr-3.5 text-sm text-[#171717] transition-colors placeholder:text-[#8E8E89] focus:border-[#171717] focus:bg-white focus:outline-none" {...form.register('name')} /></div>
            {form.formState.errors.name && <p className="mt-1 text-xs text-[#8B2E2E]">{form.formState.errors.name.message}</p>}
          </div>
          <div>
            <label htmlFor="reg-phone" className="mb-1.5 block text-xs font-medium text-[#171717]">Phone Number</label>
            <div className="relative"><Phone className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#777777]" /><input id="reg-phone" type="tel" placeholder="0300 1234567" className="w-full rounded-lg border border-[#E8E8E5] bg-[#FAFAFA] py-2.5 pl-10 pr-3.5 text-sm text-[#171717] transition-colors placeholder:text-[#8E8E89] focus:border-[#171717] focus:bg-white focus:outline-none" {...form.register('phone')} /></div>
            {form.formState.errors.phone && <p className="mt-1 text-xs text-[#8B2E2E]">{form.formState.errors.phone.message}</p>}
          </div>
        </div>
        <div>
          <label htmlFor="reg-email" className="mb-1.5 block text-xs font-medium text-[#171717]">Email Address</label>
          <div className="relative"><Mail className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#777777]" /><input id="reg-email" type="email" placeholder="you@example.com" className="w-full rounded-lg border border-[#E8E8E5] bg-[#FAFAFA] py-2.5 pl-10 pr-3.5 text-sm text-[#171717] transition-colors placeholder:text-[#8E8E89] focus:border-[#171717] focus:bg-white focus:outline-none" {...form.register('email')} /></div>
          {form.formState.errors.email && <p className="mt-1 text-xs text-[#8B2E2E]">{form.formState.errors.email.message}</p>}
        </div>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <label htmlFor="reg-pass" className="mb-1.5 block text-xs font-medium text-[#171717]">Password</label>
            <div className="relative"><Lock className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#777777]" /><input id="reg-pass" type={showPassword ? 'text' : 'password'} placeholder="Min. 8 characters" className="w-full rounded-lg border border-[#E8E8E5] bg-[#FAFAFA] py-2.5 pl-10 pr-10 text-sm text-[#171717] transition-colors placeholder:text-[#8E8E89] focus:border-[#171717] focus:bg-white focus:outline-none" {...form.register('password')} /><button type="button" onClick={() => setShowPassword((p) => !p)} aria-label={showPassword ? 'Hide password' : 'Show password'} className="absolute right-3 top-1/2 -translate-y-1/2 text-[#777777] hover:text-[#171717]">{showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}</button></div>
            {form.formState.errors.password && <p className="mt-1 text-xs text-[#8B2E2E]">{form.formState.errors.password.message}</p>}
          </div>
          <div>
            <label htmlFor="reg-confirm" className="mb-1.5 block text-xs font-medium text-[#171717]">Confirm Password</label>
            <div className="relative"><Lock className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#777777]" /><input id="reg-confirm" type={showPassword ? 'text' : 'password'} placeholder="Repeat password" className="w-full rounded-lg border border-[#E8E8E5] bg-[#FAFAFA] py-2.5 pl-10 pr-3.5 text-sm text-[#171717] transition-colors placeholder:text-[#8E8E89] focus:border-[#171717] focus:bg-white focus:outline-none" {...form.register('confirmPassword')} /></div>
            {form.formState.errors.confirmPassword && <p className="mt-1 text-xs text-[#8B2E2E]">{form.formState.errors.confirmPassword.message}</p>}
          </div>
        </div>
        <button type="submit" disabled={form.formState.isSubmitting} className="inline-flex h-11 w-full items-center justify-center gap-2 rounded-lg bg-[#171717] text-xs font-medium uppercase tracking-[0.12em] text-white transition-colors hover:bg-[#343B2E] disabled:opacity-60">
          <ButtonLoader loading={form.formState.isSubmitting} loadingText="Creating account…">
            <span className="inline-flex items-center gap-2"><span>Create Account</span><ArrowRight className="h-3.5 w-3.5" /></span>
          </ButtonLoader>
        </button>
        <p className="pt-1 text-center text-xs text-[#666663]">Already registered? <Link to="/login" className="font-medium text-[#171717] underline underline-offset-4">Sign in</Link></p>
      </form>
    </AuthShell></>
  );
}

export function ForgotPasswordPage() {
  const forgotPassword = useShopStore((s) => s.forgotPassword);
  const [submittedEmail, setSubmittedEmail] = useState('');
  const [serverError, setServerError] = useState('');
  const { register, handleSubmit, formState: { errors, isSubmitting } } = useForm<z.infer<typeof forgotSchema>>({ resolver: zodResolver(forgotSchema) });
  const onSubmit = async (values: z.infer<typeof forgotSchema>) => {
    setServerError('');
    const res = await forgotPassword(values.email);
    if (!res.ok) { setServerError(res.error || 'Request failed.'); return; }
    setSubmittedEmail(values.email);
  };
  return (
    <><Seo title="Reset Password" description="Reset your ZEVRANO password." canonicalPath="/forgot-password" noindex /><AuthShell mode="forgot" title="Reset Password" subtitle="We'll send a password reset link to your email if an account exists." image={STUDIO_ASSETS.shirtTrousers} imageAlt="ZEVRANO tailored outerwear editorial look">
      {submittedEmail ? (
        <div className="space-y-4">
          <div className="rounded-lg border border-[#CBD3C2] bg-[#F1F4EE] p-4 text-xs leading-relaxed text-[#343B2E]">If an account exists for <strong>{submittedEmail}</strong>, a password reset link has been sent. Please check your inbox and spam folder.</div>
          <Link to="/login" className="flex h-11 w-full items-center justify-center rounded-lg bg-[#171717] text-xs font-medium uppercase tracking-[0.12em] text-white hover:bg-[#343B2E]">Back to Sign In</Link>
        </div>
      ) : (
        <form onSubmit={handleSubmit(onSubmit)} noValidate className="space-y-4">
          {serverError && <div className="rounded-lg border border-[#E6C7C7] bg-[#FDF5F5] px-3.5 py-2.5 text-xs text-[#8B2E2E]">{serverError}</div>}
          <div>
            <label htmlFor="fp-email" className="mb-1.5 block text-xs font-medium text-[#171717]">Account Email</label>
            <div className="relative"><Mail className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#777777]" /><input id="fp-email" type="email" placeholder="name@example.com" className="w-full rounded-lg border border-[#E8E8E5] bg-[#FAFAFA] py-2.5 pl-10 pr-3.5 text-sm text-[#171717] transition-colors placeholder:text-[#8E8E89] focus:border-[#171717] focus:bg-white focus:outline-none" {...register('email')} /></div>
            {errors.email && <p className="mt-1 text-xs text-[#8B2E2E]">{errors.email.message}</p>}
          </div>
          <button type="submit" disabled={isSubmitting} className="inline-flex h-11 w-full items-center justify-center rounded-lg bg-[#171717] text-xs font-medium uppercase tracking-[0.12em] text-white hover:bg-[#343B2E] disabled:opacity-60">
            <ButtonLoader loading={isSubmitting} loadingText="Sending link…">Send Reset Link</ButtonLoader>
          </button>
          <p className="text-center text-xs text-[#666663]"><Link to="/login" className="underline underline-offset-4 hover:text-[#171717]">Return to sign in</Link></p>
        </form>
      )}
    </AuthShell></>
  );
}

const resetSchema = z.object({
  password: z.string().min(8, 'Use at least 8 characters.'),
  confirmPassword: z.string(),
}).refine((d) => d.password === d.confirmPassword, { message: 'Passwords do not match.', path: ['confirmPassword'] });

export function ResetPasswordPage() {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const resetPassword = useShopStore((s) => s.resetPassword);
  const pushToast = useShopStore((s) => s.pushToast);
  const token = searchParams.get('token') || '';
  const email = searchParams.get('email') || '';
  const [serverError, setServerError] = useState('');
  const { register, handleSubmit, formState: { errors, isSubmitting } } = useForm<z.infer<typeof resetSchema>>({ resolver: zodResolver(resetSchema) });

  const onSubmit = async (values: z.infer<typeof resetSchema>) => {
    setServerError('');
    if (!token || !email) {
      setServerError('Reset link is incomplete or invalid.');
      return;
    }
    const res = await resetPassword({ email, token, password: values.password });
    if (!res.ok) { setServerError(res.error || 'Could not reset password.'); return; }
    pushToast('Password updated. Please sign in.', 'olive');
    navigate('/login');
  };

  return (
    <><Seo title="Set New Password" description="Choose a new ZEVRANO password." canonicalPath="/reset-password" noindex /><AuthShell mode="forgot" title="Set New Password" subtitle={`Resetting password for ${email || 'your account'}.`} image={STUDIO_ASSETS.shirtTrousers} imageAlt="ZEVRANO tailored outerwear editorial look">
      <form onSubmit={handleSubmit(onSubmit)} noValidate className="space-y-4">
        {serverError && <div className="rounded-lg border border-[#E6C7C7] bg-[#FDF5F5] px-3.5 py-2.5 text-xs text-[#8B2E2E]">{serverError}</div>}
        <div>
          <label htmlFor="rp-pass" className="mb-1.5 block text-xs font-medium text-[#171717]">New Password</label>
          <input id="rp-pass" type="password" placeholder="Min. 8 characters" className="mz-input" {...register('password')} />
          {errors.password && <p className="mt-1 text-xs text-[#8B2E2E]">{errors.password.message}</p>}
        </div>
        <div>
          <label htmlFor="rp-confirm" className="mb-1.5 block text-xs font-medium text-[#171717]">Confirm Password</label>
          <input id="rp-confirm" type="password" placeholder="Repeat password" className="mz-input" {...register('confirmPassword')} />
          {errors.confirmPassword && <p className="mt-1 text-xs text-[#8B2E2E]">{errors.confirmPassword.message}</p>}
        </div>
        <button type="submit" disabled={isSubmitting} className="inline-flex h-11 w-full items-center justify-center rounded-lg bg-[#171717] text-xs font-medium uppercase tracking-[0.12em] text-white hover:bg-[#343B2E] disabled:opacity-60">
          <ButtonLoader loading={isSubmitting} loadingText="Updating…">Update Password</ButtonLoader>
        </button>
      </form>
    </AuthShell></>
  );
}
