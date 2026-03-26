import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuthStore } from '../stores/auth.store';
import { PrimaryButton } from '../components/ui/PrimaryButton';
import api from '../lib/api';

export function Login() {
  const navigate = useNavigate();
  const login = useAuthStore((s) => s.login);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const { data } = await api.post('/auth/login', { email, password });
      login(data.accessToken, data.user);
      if (data.user.hasTeam === false) {
        navigate('/onboarding');
      } else {
        navigate('/');
      }
    } catch (err: any) {
      setError(err.response?.data?.message || 'Erro ao fazer login');
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="min-h-screen flex items-center justify-center bg-[radial-gradient(ellipse_at_center,rgba(88,166,255,0.12),transparent_60%)]">
      <form onSubmit={handleSubmit} className="w-full max-w-sm bg-bg1 border border-line2 rounded-card p-8">
        <h1 className="font-display font-black text-2xl text-center mb-1">
          ESPORTS<span className="text-blue">MGR</span>
        </h1>
        <p className="text-center text-white/70 font-body text-sm mb-8">Entre na sua conta</p>

        {error && (
          <div className="bg-red/10 border border-red/30 text-red text-sm rounded-btn px-3 py-2 mb-4">
            {error}
          </div>
        )}

        <label className="block mb-4">
          <span className="font-body text-sm text-white/80 mb-1 block">Email</span>
          <input
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            required
            className="w-full bg-bg2 border border-line2 rounded-btn px-3 py-2.5 text-sm font-body focus:border-blue focus:outline-none transition-colors"
          />
        </label>

        <label className="block mb-6">
          <span className="font-body text-sm text-white/80 mb-1 block">Senha</span>
          <input
            type="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            required
            className="w-full bg-bg2 border border-line2 rounded-btn px-3 py-2.5 text-sm font-body focus:border-blue focus:outline-none transition-colors"
          />
        </label>

        <PrimaryButton type="submit" disabled={loading} className="w-full">
          {loading ? 'Entrando...' : 'Entrar'}
        </PrimaryButton>

        <p className="text-center text-white/70 text-sm mt-6">
          Nao tem conta?{' '}
          <Link to="/register" className="text-blue hover:underline">
            Criar conta
          </Link>
        </p>
      </form>
    </div>
  );
}
