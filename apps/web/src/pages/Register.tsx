import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { PrimaryButton } from '../components/ui/PrimaryButton';
import api from '../lib/api';

export function Register() {
  const navigate = useNavigate();
  const [username, setUsername] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      await api.post('/auth/register', { username, email, password });
      navigate('/login');
    } catch (err: any) {
      setError(err.response?.data?.message || 'Erro ao criar conta');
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
        <p className="text-center text-white/70 font-body text-sm mb-8">Crie sua conta de manager</p>

        {error && (
          <div className="bg-red/10 border border-red/30 text-red text-sm rounded-btn px-3 py-2 mb-4">
            {error}
          </div>
        )}

        <label className="block mb-4">
          <span className="font-body text-sm text-white/80 mb-1 block">Nome de usuario</span>
          <input
            type="text"
            value={username}
            onChange={(e) => setUsername(e.target.value)}
            required
            className="w-full bg-bg2 border border-line2 rounded-btn px-3 py-2.5 text-sm font-body focus:border-blue focus:outline-none transition-colors"
          />
        </label>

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
            minLength={6}
            className="w-full bg-bg2 border border-line2 rounded-btn px-3 py-2.5 text-sm font-body focus:border-blue focus:outline-none transition-colors"
          />
        </label>

        <PrimaryButton type="submit" disabled={loading} className="w-full">
          {loading ? 'Criando...' : 'Criar Conta'}
        </PrimaryButton>

        <p className="text-center text-white/70 text-sm mt-6">
          Ja tem conta?{' '}
          <Link to="/login" className="text-blue hover:underline">
            Entrar
          </Link>
        </p>
      </form>
    </div>
  );
}
