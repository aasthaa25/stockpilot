import { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { ArrowLeftRight, Bell, Boxes, ChartColumn, Eye, EyeOff, ShieldCheck } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { getErrorMessage, getFieldErrors } from '../lib/api';
import { loginSchema, registerSchema, validateForm } from '../lib/validation';
import Button from '../components/ui/Button';
import { Input } from '../components/ui/Form';
import { InlineError } from '../components/ui/Feedback';

const FEATURES = [
  { icon: ChartColumn, title: 'Real-time visibility', text: 'Live stock levels, valuation and trends across every site.' },
  { icon: ArrowLeftRight, title: 'Safe stock movements', text: 'Atomic transfers and guards that make negative stock impossible.' },
  { icon: Bell, title: 'Proactive alerts', text: 'Low-stock and out-of-stock warnings before they hurt fulfilment.' },
  { icon: ShieldCheck, title: 'Full audit trail', text: 'Every unit movement recorded with who, what, where and why.' },
];

function AuthShell({ title, subtitle, children, footer }) {
  return (
    <div className="flex min-h-screen bg-white">
      <aside className="relative hidden w-[46%] max-w-2xl flex-col justify-between overflow-hidden bg-navy-950 p-12 text-white lg:flex">
        <div className="pointer-events-none absolute -top-40 -right-40 size-[480px] rounded-full bg-blue-600/20 blur-3xl" />
        <div className="pointer-events-none absolute -bottom-48 -left-24 size-[420px] rounded-full bg-blue-500/10 blur-3xl" />
        <div className="relative flex items-center gap-3">
          <div className="flex size-10 items-center justify-center rounded-xl bg-gradient-to-br from-blue-500 to-blue-700 shadow-lg shadow-blue-900/50">
            <Boxes className="size-5" />
          </div>
          <span className="text-lg font-semibold">StockPilot</span>
        </div>
        <div className="relative">
          <h2 className="max-w-md text-3xl leading-tight font-semibold tracking-tight">
            Inventory control for teams that can’t afford a stockout.
          </h2>
          <div className="mt-10 grid gap-6">
            {FEATURES.map(({ icon: Icon, title: t, text }) => (
              <div key={t} className="flex gap-4">
                <div className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-white/5 ring-1 ring-white/10">
                  <Icon className="size-5 text-blue-400" />
                </div>
                <div>
                  <p className="font-medium">{t}</p>
                  <p className="mt-0.5 text-sm text-navy-200">{text}</p>
                </div>
              </div>
            ))}
          </div>
        </div>
        <p className="relative text-xs text-navy-400">© {new Date().getFullYear()} StockPilot · Smart Inventory & Warehouse Management</p>
      </aside>

      <main className="flex flex-1 items-center justify-center px-6 py-12">
        <div className="w-full max-w-sm">
          <div className="mb-8 flex items-center gap-2.5 lg:hidden">
            <div className="flex size-9 items-center justify-center rounded-xl bg-blue-600"><Boxes className="size-5 text-white" /></div>
            <span className="text-lg font-semibold text-slate-900">StockPilot</span>
          </div>
          <h1 className="text-2xl font-semibold tracking-tight text-slate-900">{title}</h1>
          <p className="mt-1.5 text-sm text-slate-500">{subtitle}</p>
          <div className="mt-8">{children}</div>
          <div className="mt-8 text-center text-sm text-slate-500">{footer}</div>
        </div>
      </main>
    </div>
  );
}

function PasswordInput(props) {
  const [show, setShow] = useState(false);
  return (
    <div className="relative">
      <Input type={show ? 'text' : 'password'} {...props} />
      <button
        type="button"
        onClick={() => setShow((s) => !s)}
        className="absolute top-[34px] right-2.5 rounded p-1 text-slate-400 hover:text-slate-600"
        aria-label={show ? 'Hide password' : 'Show password'}
      >
        {show ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
      </button>
    </div>
  );
}

// Seeded demo accounts — documented in the README; for local evaluation only.
const DEMO = [
  { role: 'Admin', email: 'admin@stockpilot.dev', password: 'Admin@12345' },
  { role: 'Manager', email: 'manager@stockpilot.dev', password: 'Manager@12345' },
  { role: 'Staff', email: 'staff@stockpilot.dev', password: 'Staff@12345' },
];

export function LoginPage() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [values, setValues] = useState({ email: '', password: '' });
  const [errors, setErrors] = useState({});
  const [formError, setFormError] = useState('');
  const [loading, setLoading] = useState(false);

  const submit = async (e) => {
    e.preventDefault();
    const { data, errors: errs } = validateForm(loginSchema, values);
    setErrors(errs);
    if (!data) return;
    setLoading(true);
    setFormError('');
    try {
      await login(data.email, data.password);
      navigate(location.state?.from?.pathname || '/', { replace: true });
    } catch (err) {
      setFormError(getErrorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  return (
    <AuthShell
      title="Welcome back"
      subtitle="Sign in to manage your inventory."
      footer={<>New to StockPilot? <Link to="/register" className="font-medium text-blue-600 hover:text-blue-700">Create an account</Link></>}
    >
      <form onSubmit={submit} noValidate className="space-y-4">
        <InlineError message={formError} />
        <Input label="Email" type="email" autoComplete="email" value={values.email} onChange={(e) => setValues({ ...values, email: e.target.value })} error={errors.email} placeholder="you@company.com" />
        <PasswordInput label="Password" autoComplete="current-password" value={values.password} onChange={(e) => setValues({ ...values, password: e.target.value })} error={errors.password} placeholder="••••••••" />
        <Button type="submit" size="lg" loading={loading} className="w-full">Sign in</Button>
      </form>

      <div className="mt-8 rounded-xl border border-dashed border-slate-300 bg-slate-50 p-4">
        <p className="text-xs font-semibold tracking-wide text-slate-500 uppercase">Demo accounts</p>
        <div className="mt-3 grid grid-cols-3 gap-2">
          {DEMO.map((d) => (
            <button
              key={d.role}
              type="button"
              onClick={() => { setValues({ email: d.email, password: d.password }); setErrors({}); }}
              className="rounded-lg border border-slate-200 bg-white px-2 py-2 text-xs font-medium text-slate-700 hover:border-blue-300 hover:text-blue-700"
            >
              {d.role}
            </button>
          ))}
        </div>
        <p className="mt-2 text-xs text-slate-500">Click a role to fill its credentials, then sign in.</p>
      </div>
    </AuthShell>
  );
}

export function RegisterPage() {
  const { register } = useAuth();
  const navigate = useNavigate();
  const [values, setValues] = useState({ name: '', email: '', password: '', confirmPassword: '' });
  const [errors, setErrors] = useState({});
  const [formError, setFormError] = useState('');
  const [loading, setLoading] = useState(false);
  const set = (k) => (e) => setValues((v) => ({ ...v, [k]: e.target.value }));

  const submit = async (e) => {
    e.preventDefault();
    const { data, errors: errs } = validateForm(registerSchema, values);
    setErrors(errs);
    if (!data) return;
    setLoading(true);
    setFormError('');
    try {
      await register({ name: data.name, email: data.email, password: data.password });
      navigate('/', { replace: true });
    } catch (err) {
      setErrors(getFieldErrors(err));
      setFormError(getErrorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  return (
    <AuthShell
      title="Create your account"
      subtitle="New accounts start with the Staff role. An admin can grant more access."
      footer={<>Already have an account? <Link to="/login" className="font-medium text-blue-600 hover:text-blue-700">Sign in</Link></>}
    >
      <form onSubmit={submit} noValidate className="space-y-4">
        <InlineError message={formError} />
        <Input label="Full name" autoComplete="name" value={values.name} onChange={set('name')} error={errors.name} placeholder="Jane Doe" />
        <Input label="Work email" type="email" autoComplete="email" value={values.email} onChange={set('email')} error={errors.email} placeholder="you@company.com" />
        <PasswordInput label="Password" autoComplete="new-password" value={values.password} onChange={set('password')} error={errors.password} hint="At least 8 characters with a letter and a number" />
        <PasswordInput label="Confirm password" autoComplete="new-password" value={values.confirmPassword} onChange={set('confirmPassword')} error={errors.confirmPassword} />
        <Button type="submit" size="lg" loading={loading} className="w-full">Create account</Button>
      </form>
    </AuthShell>
  );
}
