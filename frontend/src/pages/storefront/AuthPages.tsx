import { useState } from 'react';
import { Link, useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import { zodResolver } from '@hookform/resolvers/zod';
import { ArrowRight, CheckCircle2, Eye, EyeOff, Lock, Mail, Phone, User } from 'lucide-react';
import { useForm } from 'react-hook-form';
import { z } from 'zod';
import { BrandImage } from '../../components/common/BrandImage';
import { BrandLogo } from '../../components/common/BrandLogo';
import { ButtonLoader } from '../../components/common/ZevranoLoader';
import { STUDIO_ASSETS } from '../../data/assets';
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

function AuthShell({ mode, title, subtitle, children }: { mode: AuthMode; title: string; subtitle: string; image: string; imageAlt: string; children: React.ReactNode; }) {
  const tab = (active: boolean) =>
    `flex-1 border-b-2 pb-3 text-center text-sm font-semibold transition-colors ${
      active ? 'border-[#171717] text-[#171717]' : 'border-[#EEEEEE] text-[#888888] hover:text-[#171717]'
    }`;

  // Andar ke tamam forms ka style yahan se set hota hai
  const formStyles = [
    '[&_label]:text-sm',
    '[&_form_input]:h-12 [&_form_input]:rounded-xl [&_form_input]:border-[#E2E2E2] [&_form_input]:bg-white [&_form_input:focus]:border-[#171717]',
    '[&_button[type=submit]]:h-[52px] [&_button[type=submit]]:rounded-full [&_button[type=submit]]:text-sm [&_button[type=submit]]:font-semibold [&_button[type=submit]]:normal-case [&_button[type=submit]]:tracking-normal [&_button[type=submit]:hover]:bg-[#3A3A3A]',
  ].join(' ');

  return (
    <div className="bg-[#F6F6F5] px-4 py-8 md:py-14">
      <div className="mx-auto grid max-w-[1000px] overflow-hidden rounded-3xl border border-[#EAEAEA] bg-white lg:grid-cols-[0.85fr_1.15fr]">
          {/* Brand panel: sirf desktop par */}
          <aside className="hidden flex-col justify-between bg-[#171717] p-10 text-white lg:flex">
            <div><BrandLogo tone="dark" size="sm" /></div>

            <div>
              <h2 className="font-display text-3xl font-medium leading-tight tracking-[-0.025em]">
                One account, easier shopping.
              </h2>
              <ul className="mt-8 space-y-6">
                {[
                  { Icon: CheckCircle2, title: 'Track orders', text: 'See the status of every order.' },
                  { Icon: User, title: 'Saved details', text: 'Check out without typing it all again.' },
                  { Icon: Mail, title: 'Verified email', text: 'Order updates reach the right inbox.' },
                ].map(({ Icon, title: heading, text }) => (
                  <li key={heading} className="flex gap-4">
                    <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-white/10">
                      <Icon className="h-5 w-5" strokeWidth={1.5} />
                    </span>
                    <div>
                      <p className="text-sm font-semibold">{heading}</p>
                      <p className="mt-1 text-sm leading-5 text-white/65">{text}</p>
                    </div>
                  </li>
                ))}
              </ul>
            </div>

            <p className="text-xs text-white/50">Cash on delivery available across Pakistan.</p>
          </aside>

          {/* Form */}
          <div className="flex items-center justify-center px-5 py-8 sm:px-10 lg:px-12 lg:py-12">
            <div className="w-full max-w-[440px]">
              {mode !== 'forgot' && (
                <div className="mb-8 flex">
                  <Link to="/login" className={tab(mode === 'login')}>Sign In</Link>
                  <Link to="/register" className={tab(mode === 'register')}>Create Account</Link>
                </div>
              )}

              <div className="text-center">
                <h1 className="font-display text-[28px] font-medium tracking-[-0.025em] text-[#171717] sm:text-[34px]">{title}</h1>
                <p className="mt-2 break-words text-sm leading-6 text-[#666666]">{subtitle}</p>
              </div>

              <div className={`mt-8 ${formStyles}`}>{children}</div>

              <p className="mt-6 flex items-center justify-center gap-1.5 text-center text-xs text-[#888888]">
                <Lock className="h-3.5 w-3.5 shrink-0" />
                Never share your password or verification code.
              </p>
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
  const storeExpiredMsg = useShopStore((s) => s.sessionExpiredMessage);
  const clearSessionExpiredMessage = useShopStore((s) => s.clearSessionExpiredMessage);
  const expiredNotice =
    (location.state as any)?.sessionExpiredMessage || storeExpiredMsg || '';
  const [serverError, setServerError] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const { register, handleSubmit, formState: { errors, isSubmitting } } = useForm<z.infer<typeof loginSchema>>({ resolver: zodResolver(loginSchema) });
  const onSubmit = async (values: z.infer<typeof loginSchema>) => {
    setServerError('');
    clearSessionExpiredMessage();
    const res = await login(values.email, values.password);
    if (!res.ok) { setServerError(res.error ?? 'Could not sign in.'); return; }
    pushToast('Signed in successfully.');
    const to = (location.state as any)?.from || (res.user?.role === 'admin' ? '/admin' : '/account');
    navigate(to);
  };
  return (
    <><Seo title="Sign In" description="Sign in to your ZAVRENO account." canonicalPath="/login" noindex /><AuthShell mode="login" title="Welcome back" subtitle="Sign in to manage your orders, profile, and wishlist." image={STUDIO_ASSETS.menEditorial} imageAlt="ZAVRENO Menswear editorial portrait">
      <form onSubmit={handleSubmit(onSubmit)} noValidate className="space-y-4">
        {expiredNotice && !serverError && (
          <div role="alert" className="rounded-lg border border-[#E6D5B8] bg-[#FDF9F2] px-3.5 py-2.5 text-xs font-medium text-[#7A5418]">
            {expiredNotice}
          </div>
        )}
        {serverError && <div className="rounded-lg border border-[#E6C7C7] bg-[#FDF5F5] px-3.5 py-2.5 text-xs text-[#8B2E2E]">{serverError}</div>}
        <div>
          <label htmlFor="login-email" className="mb-1.5 block text-xs font-medium text-[#171717]">Email Address</label>
          <div className="relative">
            <Mail className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#777777]" />
            <input id="login-email" type="email" placeholder="name@example.com" className="w-full rounded-lg border border-[#E8E3DC] bg-[#FAFAFA] py-2.5 pl-10 pr-3.5 text-sm text-[#171717] transition-colors placeholder:text-[#8E8E89] focus:border-[#171717] focus:bg-white focus:outline-none" {...register('email')} />
          </div>
          {errors.email && <p className="mt-1 text-xs text-[#8B2E2E]">{errors.email.message}</p>}
        </div>
        <div>
          <div className="mb-1.5 flex items-center justify-between">
            <label htmlFor="login-password" className="text-xs font-medium text-[#171717]">Password</label>
            <Link to="/forgot-password" className="text-xs text-[#77736D] underline-offset-4 hover:text-[#171717] hover:underline">Forgot password?</Link>
          </div>
          <div className="relative">
            <Lock className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#777777]" />
            <input id="login-password" type={showPassword ? 'text' : 'password'} placeholder="Enter password" className="w-full rounded-lg border border-[#E8E3DC] bg-[#FAFAFA] py-2.5 pl-10 pr-10 text-sm text-[#171717] transition-colors placeholder:text-[#8E8E89] focus:border-[#171717] focus:bg-white focus:outline-none" {...register('password')} />
            <button type="button" onClick={() => setShowPassword((p) => !p)} aria-label={showPassword ? 'Hide password' : 'Show password'} className="absolute right-3 top-1/2 -translate-y-1/2 text-[#777777] hover:text-[#171717]">{showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}</button>
          </div>
          {errors.password && <p className="mt-1 text-xs text-[#8B2E2E]">{errors.password.message}</p>}
        </div>
        <button type="submit" disabled={isSubmitting} className="inline-flex h-11 w-full items-center justify-center gap-2 rounded-lg bg-[#171717] text-xs font-medium uppercase tracking-[0.12em] text-white transition-colors hover:bg-[#8C7258] disabled:opacity-60">
          <ButtonLoader loading={isSubmitting} loadingText="Signing in…">
            <span className="inline-flex items-center gap-2"><span>Sign In</span><ArrowRight className="h-3.5 w-3.5" /></span>
          </ButtonLoader>
        </button>
        <p className="pt-1 text-center text-xs text-[#1F1F1F]">New to ZAVRENO? <Link to="/register" className="font-medium text-[#171717] underline underline-offset-4">Create an account</Link></p>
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
      <><Seo title="Verify Email" description="Verify your ZAVRENO account email." canonicalPath="/register" noindex /><AuthShell mode="register" title="Verify your email" subtitle={`Enter the 6-digit code sent to ${pendingEmail}.`} image={STUDIO_ASSETS.womenEditorial} imageAlt="ZAVRENO Womenswear editorial portrait">
        <form onSubmit={otpForm.handleSubmit(onVerify)} noValidate className="space-y-4">
          {serverError && <div className="rounded-lg border border-[#E6C7C7] bg-[#FDF5F5] px-3.5 py-2.5 text-xs text-[#8B2E2E]">{serverError}</div>}
          <div className="rounded-lg border border-[#E8E3DC] bg-[#F5F5F5] p-4 text-xs leading-relaxed text-[#8C7258]">We sent a verification code to <strong>{pendingEmail}</strong>. The code expires in 10 minutes.</div>
          <div>
            <label htmlFor="reg-otp" className="mb-1.5 block text-xs font-medium text-[#171717]">Verification Code</label>
            <input id="reg-otp" type="text" inputMode="numeric" maxLength={6} placeholder="000000" className="w-full rounded-lg border border-[#E8E3DC] bg-[#FAFAFA] px-4 py-3 text-center font-mono text-lg tracking-[0.35em] text-[#171717] focus:border-[#171717] focus:bg-white focus:outline-none" {...otpForm.register('otp')} />
            {otpForm.formState.errors.otp && <p className="mt-1 text-xs text-[#8B2E2E]">{otpForm.formState.errors.otp.message}</p>}
          </div>
          <button type="submit" disabled={otpForm.formState.isSubmitting} className="inline-flex h-11 w-full items-center justify-center gap-2 rounded-lg bg-[#171717] text-xs font-medium uppercase tracking-[0.12em] text-white hover:bg-[#8C7258] disabled:opacity-60">
            <ButtonLoader loading={otpForm.formState.isSubmitting} loadingText="Verifying…">Verify Email</ButtonLoader>
          </button>
          <div className="flex items-center justify-between gap-3 text-xs">
            <button type="button" onClick={async () => { setServerError(''); const r = await resendEmailOtp(pendingEmail); if (r.ok) pushToast('A new code was sent.'); else setServerError(r.error || 'Could not resend.'); }} className="text-[#171717] underline underline-offset-4">Resend code</button>
            <button type="button" onClick={() => { setStep('form'); setServerError(''); }} className="text-[#77736D] hover:text-[#171717]">Change email</button>
          </div>
        </form>
      </AuthShell></>
    );
  }

  return (
    <><Seo title="Create Account" description="Create your ZAVRENO account." canonicalPath="/register" noindex /><AuthShell mode="register" title="Create your account" subtitle="Register to place verified orders and track your purchases." image={STUDIO_ASSETS.womenEditorial} imageAlt="ZAVRENO Womenswear editorial portrait">
      <form onSubmit={form.handleSubmit(onSubmit)} noValidate className="space-y-4">
        {serverError && <div className="rounded-lg border border-[#E6C7C7] bg-[#FDF5F5] px-3.5 py-2.5 text-xs text-[#8B2E2E]">{serverError}</div>}
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <label htmlFor="reg-name" className="mb-1.5 block text-xs font-medium text-[#171717]">Full Name</label>
            <div className="relative"><User className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#777777]" /><input id="reg-name" type="text" placeholder="Ahsan Raza" className="w-full rounded-lg border border-[#E8E3DC] bg-[#FAFAFA] py-2.5 pl-10 pr-3.5 text-sm text-[#171717] transition-colors placeholder:text-[#8E8E89] focus:border-[#171717] focus:bg-white focus:outline-none" {...form.register('name')} /></div>
            {form.formState.errors.name && <p className="mt-1 text-xs text-[#8B2E2E]">{form.formState.errors.name.message}</p>}
          </div>
          <div>
            <label htmlFor="reg-phone" className="mb-1.5 block text-xs font-medium text-[#171717]">Phone Number</label>
            <div className="relative"><Phone className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#777777]" /><input id="reg-phone" type="tel" placeholder="0300 1234567" className="w-full rounded-lg border border-[#E8E3DC] bg-[#FAFAFA] py-2.5 pl-10 pr-3.5 text-sm text-[#171717] transition-colors placeholder:text-[#8E8E89] focus:border-[#171717] focus:bg-white focus:outline-none" {...form.register('phone')} /></div>
            {form.formState.errors.phone && <p className="mt-1 text-xs text-[#8B2E2E]">{form.formState.errors.phone.message}</p>}
          </div>
        </div>
        <div>
          <label htmlFor="reg-email" className="mb-1.5 block text-xs font-medium text-[#171717]">Email Address</label>
          <div className="relative"><Mail className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#777777]" /><input id="reg-email" type="email" placeholder="you@example.com" className="w-full rounded-lg border border-[#E8E3DC] bg-[#FAFAFA] py-2.5 pl-10 pr-3.5 text-sm text-[#171717] transition-colors placeholder:text-[#8E8E89] focus:border-[#171717] focus:bg-white focus:outline-none" {...form.register('email')} /></div>
          {form.formState.errors.email && <p className="mt-1 text-xs text-[#8B2E2E]">{form.formState.errors.email.message}</p>}
        </div>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <label htmlFor="reg-pass" className="mb-1.5 block text-xs font-medium text-[#171717]">Password</label>
            <div className="relative"><Lock className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#777777]" /><input id="reg-pass" type={showPassword ? 'text' : 'password'} placeholder="Min. 8 characters" className="w-full rounded-lg border border-[#E8E3DC] bg-[#FAFAFA] py-2.5 pl-10 pr-10 text-sm text-[#171717] transition-colors placeholder:text-[#8E8E89] focus:border-[#171717] focus:bg-white focus:outline-none" {...form.register('password')} /><button type="button" onClick={() => setShowPassword((p) => !p)} aria-label={showPassword ? 'Hide password' : 'Show password'} className="absolute right-3 top-1/2 -translate-y-1/2 text-[#777777] hover:text-[#171717]">{showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}</button></div>
            {form.formState.errors.password && <p className="mt-1 text-xs text-[#8B2E2E]">{form.formState.errors.password.message}</p>}
          </div>
          <div>
            <label htmlFor="reg-confirm" className="mb-1.5 block text-xs font-medium text-[#171717]">Confirm Password</label>
            <div className="relative"><Lock className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#777777]" /><input id="reg-confirm" type={showPassword ? 'text' : 'password'} placeholder="Repeat password" className="w-full rounded-lg border border-[#E8E3DC] bg-[#FAFAFA] py-2.5 pl-10 pr-3.5 text-sm text-[#171717] transition-colors placeholder:text-[#8E8E89] focus:border-[#171717] focus:bg-white focus:outline-none" {...form.register('confirmPassword')} /></div>
            {form.formState.errors.confirmPassword && <p className="mt-1 text-xs text-[#8B2E2E]">{form.formState.errors.confirmPassword.message}</p>}
          </div>
        </div>
        <button type="submit" disabled={form.formState.isSubmitting} className="inline-flex h-11 w-full items-center justify-center gap-2 rounded-lg bg-[#171717] text-xs font-medium uppercase tracking-[0.12em] text-white transition-colors hover:bg-[#8C7258] disabled:opacity-60">
          <ButtonLoader loading={form.formState.isSubmitting} loadingText="Creating account…">
            <span className="inline-flex items-center gap-2"><span>Create Account</span><ArrowRight className="h-3.5 w-3.5" /></span>
          </ButtonLoader>
        </button>
        <p className="pt-1 text-center text-xs text-[#1F1F1F]">Already registered? <Link to="/login" className="font-medium text-[#171717] underline underline-offset-4">Sign in</Link></p>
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
    <><Seo title="Reset Password" description="Reset your ZAVRENO password." canonicalPath="/forgot-password" noindex /><AuthShell mode="forgot" title="Reset Password" subtitle="We'll send a password reset link to your email if an account exists." image={STUDIO_ASSETS.shirtTrousers} imageAlt="ZAVRENO tailored outerwear editorial look">
      {submittedEmail ? (
        <div className="space-y-4">
          <div className="rounded-lg border border-[#E8E3DC] bg-[#F5F5F5] p-4 text-xs leading-relaxed text-[#8C7258]">If an account exists for <strong>{submittedEmail}</strong>, a password reset link has been sent. Please check your inbox and spam folder.</div>
          <Link to="/login" className="flex h-11 w-full items-center justify-center rounded-lg bg-[#171717] text-xs font-medium uppercase tracking-[0.12em] text-white hover:bg-[#8C7258]">Back to Sign In</Link>
        </div>
      ) : (
        <form onSubmit={handleSubmit(onSubmit)} noValidate className="space-y-4">
          {serverError && <div className="rounded-lg border border-[#E6C7C7] bg-[#FDF5F5] px-3.5 py-2.5 text-xs text-[#8B2E2E]">{serverError}</div>}
          <div>
            <label htmlFor="fp-email" className="mb-1.5 block text-xs font-medium text-[#171717]">Account Email</label>
            <div className="relative"><Mail className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#777777]" /><input id="fp-email" type="email" placeholder="name@example.com" className="w-full rounded-lg border border-[#E8E3DC] bg-[#FAFAFA] py-2.5 pl-10 pr-3.5 text-sm text-[#171717] transition-colors placeholder:text-[#8E8E89] focus:border-[#171717] focus:bg-white focus:outline-none" {...register('email')} /></div>
            {errors.email && <p className="mt-1 text-xs text-[#8B2E2E]">{errors.email.message}</p>}
          </div>
          <button type="submit" disabled={isSubmitting} className="inline-flex h-11 w-full items-center justify-center rounded-lg bg-[#171717] text-xs font-medium uppercase tracking-[0.12em] text-white hover:bg-[#8C7258] disabled:opacity-60">
            <ButtonLoader loading={isSubmitting} loadingText="Sending link…">Send Reset Link</ButtonLoader>
          </button>
          <p className="text-center text-xs text-[#1F1F1F]"><Link to="/login" className="underline underline-offset-4 hover:text-[#171717]">Return to sign in</Link></p>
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
    <><Seo title="Set New Password" description="Choose a new ZAVRENO password." canonicalPath="/reset-password" noindex /><AuthShell mode="forgot" title="Set New Password" subtitle={`Resetting password for ${email || 'your account'}.`} image={STUDIO_ASSETS.shirtTrousers} imageAlt="ZAVRENO tailored outerwear editorial look">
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
        <button type="submit" disabled={isSubmitting} className="inline-flex h-11 w-full items-center justify-center rounded-lg bg-[#171717] text-xs font-medium uppercase tracking-[0.12em] text-white hover:bg-[#8C7258] disabled:opacity-60">
          <ButtonLoader loading={isSubmitting} loadingText="Updating…">Update Password</ButtonLoader>
        </button>
      </form>
    </AuthShell></>
  );
}
