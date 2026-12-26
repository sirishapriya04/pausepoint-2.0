import { useState } from "react";
import {
  Play,
  Mail,
  Lock,
  User,
  ArrowRight,
  Eye,
  EyeOff,
  CheckCircle2,
  ShieldCheck,
  BarChart3
} from "lucide-react";
import { apiRequest } from "../utils/api.js";

function Auth({ onAuthSuccess, initialMode = "login", notice = "", onModeChange }) {
  const [mode, setMode] = useState(initialMode);
  const isLogin = mode === "login";

  const [showPassword, setShowPassword] = useState(false);
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const switchMode = (nextMode) => {
    setMode(nextMode);
    setError("");
    if (onModeChange) onModeChange(nextMode);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");

    if (!isLogin && name.trim().length < 2) {
      setError("Please enter your full name.");
      return;
    }

    if (!isLogin && password.length < 8) {
      setError("Password must contain at least 8 characters.");
      return;
    }

    setLoading(true);

    try {
      const endpoint = isLogin ? "/api/auth/login" : "/api/auth/register";
      const data = await apiRequest(endpoint, {
        method: "POST",
        skipAuth: true,
        body: isLogin
          ? { email: email.trim(), password }
          : { name: name.trim(), email: email.trim(), password }
      });

      onAuthSuccess(data);
    } catch (err) {
      setError(err.message || "Authentication failed.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#09090f] flex items-center justify-center p-5 relative overflow-hidden">
      <div className="pointer-events-none absolute -top-40 -left-40 h-96 w-96 rounded-full bg-violet-600/20 blur-3xl" />
      <div className="pointer-events-none absolute -bottom-40 -right-40 h-96 w-96 rounded-full bg-indigo-600/15 blur-3xl" />

      <div className="relative z-10 w-full max-w-4xl grid lg:grid-cols-2 gap-8 items-center">
        {/* Brand showcase */}
        <div className="hidden lg:block pr-6">
          <div className="mb-6 flex h-14 w-14 items-center justify-center rounded-2xl bg-violet-600 shadow-lg shadow-violet-900/50">
            <Play size={26} fill="white" className="text-white ml-0.5" />
          </div>

          <h1 className="text-4xl font-bold tracking-tight text-white leading-tight">
            Learn without losing your place.
          </h1>
          <p className="mt-4 text-zinc-400 leading-relaxed">
            PausePoint 2.0 saves your exact YouTube timestamp across devices,
            tracks only the study videos you choose, and turns watch time into
            real learning momentum.
          </p>

          <div className="mt-8 space-y-4">
            <FeatureItem
              icon={CheckCircle2}
              title="Exact Timestamp Resume"
              desc="Jump right back into 10-hour courses where you paused."
            />
            <FeatureItem
              icon={ShieldCheck}
              title="Explicit Study-Only Tracking"
              desc="Music and entertainment stay private — never auto-saved."
            />
            <FeatureItem
              icon={BarChart3}
              title="Real Learning Analytics"
              desc="Daily goals, streaks, activity calendar, and playlists."
            />
          </div>
        </div>

        {/* Auth card */}
        <div className="w-full max-w-md mx-auto">
          <div className="text-center mb-7 lg:hidden">
            <div className="mx-auto mb-3 flex h-14 w-14 items-center justify-center rounded-2xl bg-violet-600 shadow-lg shadow-violet-900/40">
              <Play size={26} fill="white" className="text-white ml-0.5" />
            </div>
            <h1 className="text-2xl font-bold text-white">PausePoint 2.0</h1>
            <p className="mt-1 text-sm text-zinc-500">
              Your learning journey, uninterrupted.
            </p>
          </div>

          <div className="rounded-3xl border border-white/10 bg-[#12121c]/95 p-7 shadow-2xl backdrop-blur-xl">
            <div className="mb-6 grid grid-cols-2 rounded-xl bg-[#09090f] p-1 border border-white/5">
              <button
                type="button"
                onClick={() => switchMode("login")}
                className={`rounded-lg py-2 text-sm font-medium transition ${
                  isLogin
                    ? "bg-violet-600 text-white shadow"
                    : "text-zinc-400 hover:text-white"
                }`}
              >
                Login
              </button>
              <button
                type="button"
                onClick={() => switchMode("signup")}
                className={`rounded-lg py-2 text-sm font-medium transition ${
                  !isLogin
                    ? "bg-violet-600 text-white shadow"
                    : "text-zinc-400 hover:text-white"
                }`}
              >
                Sign Up
              </button>
            </div>

            <div className="mb-6">
              <h2 className="text-2xl font-bold text-white">
                {isLogin ? "Welcome back!" : "Create your account"}
              </h2>
              <p className="mt-1.5 text-sm text-zinc-500">
                {isLogin
                  ? "Login to continue your learning journey."
                  : "Start tracking your selected study videos."}
              </p>
            </div>

            {notice && !error && (
              <div className="mb-4 rounded-xl border border-amber-500/30 bg-amber-500/10 p-3 text-sm text-amber-300">
                {notice}
              </div>
            )}

            <form onSubmit={handleSubmit} className="space-y-4">
              {!isLogin && (
                <div>
                  <label className="mb-1.5 block text-sm text-zinc-300">
                    Full Name
                  </label>
                  <div className="flex items-center gap-3 rounded-xl border border-white/10 bg-[#09090f] px-4 focus-within:border-violet-500">
                    <User size={18} className="text-zinc-500" />
                    <input
                      type="text"
                      required
                      autoComplete="name"
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      placeholder="Enter your name"
                      className="w-full bg-transparent py-3 text-white outline-none placeholder:text-zinc-600"
                    />
                  </div>
                </div>
              )}

              <div>
                <label className="mb-1.5 block text-sm text-zinc-300">
                  Email Address
                </label>
                <div className="flex items-center gap-3 rounded-xl border border-white/10 bg-[#09090f] px-4 focus-within:border-violet-500">
                  <Mail size={18} className="text-zinc-500" />
                  <input
                    type="email"
                    required
                    autoComplete="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="you@example.com"
                    className="w-full bg-transparent py-3 text-white outline-none placeholder:text-zinc-600"
                  />
                </div>
              </div>

              <div>
                <label className="mb-1.5 block text-sm text-zinc-300">
                  Password
                </label>
                <div className="flex items-center gap-3 rounded-xl border border-white/10 bg-[#09090f] px-4 focus-within:border-violet-500">
                  <Lock size={18} className="text-zinc-500" />
                  <input
                    type={showPassword ? "text" : "password"}
                    required
                    autoComplete={isLogin ? "current-password" : "new-password"}
                    minLength={isLogin ? undefined : 8}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder={isLogin ? "Enter your password" : "Min. 8 characters"}
                    className="w-full bg-transparent py-3 text-white outline-none placeholder:text-zinc-600"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    aria-label={showPassword ? "Hide password" : "Show password"}
                    className="text-zinc-500 hover:text-white transition"
                  >
                    {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
                  </button>
                </div>
              </div>

              {error && (
                <div
                  role="alert"
                  className="rounded-xl border border-red-500/25 bg-red-500/10 p-3 text-sm text-red-300"
                >
                  {error}
                </div>
              )}

              <button
                type="submit"
                disabled={loading}
                className="flex w-full items-center justify-center gap-2 rounded-xl bg-violet-600 py-3 font-semibold text-white transition hover:bg-violet-500 disabled:opacity-50"
              >
                {loading
                  ? "Please wait..."
                  : isLogin
                    ? "Login"
                    : "Create Account"}
                {!loading && <ArrowRight size={18} />}
              </button>
            </form>

            <div className="mt-6 border-t border-white/10 pt-5 text-center">
              <p className="text-sm text-zinc-500">
                {isLogin
                  ? "Don't have an account?"
                  : "Already have an account?"}
                <button
                  type="button"
                  onClick={() => switchMode(isLogin ? "signup" : "login")}
                  className="ml-2 font-semibold text-violet-400 hover:text-violet-300"
                >
                  {isLogin ? "Sign up" : "Login"}
                </button>
              </p>
            </div>
          </div>

          <p className="mt-5 text-center text-xs text-zinc-600">
            © 2026 PausePoint 2.0 · Learn at your own pace.
          </p>
        </div>
      </div>
    </div>
  );
}

function FeatureItem({ icon: Icon, title, desc }) {
  return (
    <div className="flex items-start gap-3.5">
      <div className="mt-0.5 rounded-xl bg-violet-500/15 border border-violet-500/25 p-2 text-violet-400">
        <Icon size={18} />
      </div>
      <div>
        <h3 className="text-sm font-semibold text-white">{title}</h3>
        <p className="text-xs text-zinc-500 mt-0.5">{desc}</p>
      </div>
    </div>
  );
}

export default Auth;
