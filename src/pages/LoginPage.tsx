import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { Loader2, User, Lock, KeyRound } from 'lucide-react';
import { authApi } from '@/api';
import { useAuthStore } from '@/store';
import type { User as UserType } from '@/types';

type LoginMode = 'email' | 'pin' | 'select';

export default function LoginPage() {
  const navigate = useNavigate();
  const { login } = useAuthStore();

  const [mode, setMode] = useState<LoginMode>('select');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [pin, setPin] = useState('');
  const [users, setUsers] = useState<UserType[]>([]);
  const [selectedUser, setSelectedUser] = useState<UserType | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const loadUsers = async () => {
    try {
      const userList = await authApi.getActiveUsers();
      setUsers(userList);
      setMode('select');
    } catch (err) {
      setMode('email');
    }
  };

  useEffect(() => {
    loadUsers();
  }, []);

  const handleEmailLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError('');

    try {
      const response = await authApi.login(email, password);
      login(response.user, response.accessToken);
      navigate('/');
    } catch (err: any) {
      // Extract error message from API response or use fallback
      const message = err?.response?.data?.message || err?.message || 'Invalid email or password';
      setError(message);
    } finally {
      setLoading(false);
    }
  };

  const handlePinLogin = async (pinToSubmit: string) => {
    if (pinToSubmit.length !== 6) return;

    setLoading(true);
    setError('');

    try {
      const response = await authApi.loginWithPin(pinToSubmit);
      login(response.user, response.accessToken);
      navigate('/');
    } catch (err: unknown) {
      setError('Invalid PIN - make sure you have set a PIN in settings');
      setPin('');
    } finally {
      setLoading(false);
    }
  };

  const handlePinInput = (digit: string) => {
    if (loading) return;
    if (pin.length < 6) {
      const newPin = pin + digit;
      setPin(newPin);
      // Auto-submit when PIN reaches exactly 6 digits
      if (newPin.length === 6) {
        handlePinLogin(newPin);
      }
    }
  };

  const handlePinDelete = () => {
    setPin(pin.slice(0, -1));
  };

  const renderUserSelect = () => {
    const usersWithPin = users.filter((u: any) => u.hasPin);
    const usersWithoutPin = users.filter((u: any) => !u.hasPin);

    return (
      <div className="space-y-4">
        <h2 className="text-xl font-semibold text-center text-gray-700 mb-6">Select User</h2>

        {usersWithPin.length > 0 && (
          <div className="grid grid-cols-2 gap-3 max-h-[300px] overflow-y-auto">
            {usersWithPin.map((user: any) => (
              <button
                key={user.id}
                onClick={() => {
                  setSelectedUser(user);
                  setMode('pin');
                }}
                className="flex items-center gap-3 p-4 bg-gray-50 hover:bg-primary-50 hover:border-primary-500 border-2 border-transparent rounded-xl transition-all"
              >
                <div className="w-10 h-10 bg-primary-100 rounded-full flex items-center justify-center">
                  <User className="w-5 h-5 text-primary-600" />
                </div>
                <div className="text-left">
                  <p className="font-medium text-gray-900">{user.firstName} {user.lastName}</p>
                  <p className="text-xs text-gray-500">{user.role}</p>
                </div>
              </button>
            ))}
          </div>
        )}

        {usersWithPin.length === 0 && (
          <div className="text-center py-6 text-gray-500">
            <KeyRound className="w-12 h-12 mx-auto mb-3 opacity-50" />
            <p className="text-sm">No users have set up PIN login yet.</p>
            <p className="text-xs mt-1">Use email login, then set a PIN in settings.</p>
          </div>
        )}

        {usersWithoutPin.length > 0 && usersWithPin.length > 0 && (
          <p className="text-xs text-gray-400 text-center mt-2">
            {usersWithoutPin.length} user(s) without PIN - use email login
          </p>
        )}

        <button
          onClick={() => setMode('email')}
          className="w-full mt-4 text-primary-600 hover:text-primary-700 text-sm"
        >
          Login with email instead
        </button>
      </div>
    );
  };

  const renderPinPad = () => (
    <div className="space-y-6">
      <div className="text-center">
        <div className="w-16 h-16 bg-primary-100 rounded-full flex items-center justify-center mx-auto mb-3">
          <User className="w-8 h-8 text-primary-600" />
        </div>
        <h2 className="text-xl font-semibold text-gray-900">
          {selectedUser?.firstName} {selectedUser?.lastName}
        </h2>
        <p className="text-gray-500 text-sm">Enter your 6-digit PIN</p>
      </div>

      {/* PIN Display */}
      <div className="flex justify-center gap-3 my-6">
        {[0, 1, 2, 3, 4, 5].map((i) => (
          <div
            key={i}
            className={`w-4 h-4 rounded-full transition-all ${
              i < pin.length ? 'bg-primary-600' : 'bg-gray-200'
            }`}
          />
        ))}
      </div>

      {error && (
        <p className="text-center text-danger-500 text-sm">{error}</p>
      )}

      {/* Number Pad */}
      <div className="grid grid-cols-3 gap-3 max-w-[240px] mx-auto">
        {[1, 2, 3, 4, 5, 6, 7, 8, 9].map((num) => (
          <button
            key={num}
            onClick={() => handlePinInput(String(num))}
            disabled={loading}
            className="w-16 h-16 text-2xl font-semibold bg-gray-100 hover:bg-gray-200 rounded-xl transition-all active:scale-95"
          >
            {num}
          </button>
        ))}
        <button
          onClick={() => { setMode('select'); setPin(''); setSelectedUser(null); }}
          className="w-16 h-16 text-sm font-medium text-gray-500 hover:bg-gray-100 rounded-xl transition-all"
        >
          Back
        </button>
        <button
          onClick={() => handlePinInput('0')}
          disabled={loading}
          className="w-16 h-16 text-2xl font-semibold bg-gray-100 hover:bg-gray-200 rounded-xl transition-all active:scale-95"
        >
          0
        </button>
        <button
          onClick={handlePinDelete}
          disabled={loading}
          className="w-16 h-16 text-sm font-medium text-gray-500 hover:bg-gray-100 rounded-xl transition-all"
        >
          Delete
        </button>
      </div>
    </div>
  );

  const renderEmailLogin = () => (
    <form onSubmit={handleEmailLogin} className="space-y-4">
      <h2 className="text-xl font-semibold text-center text-gray-700 mb-6">Sign In</h2>

      {error && (
        <div className="p-3 bg-danger-500/10 border border-danger-500/20 rounded-lg text-danger-500 text-sm">
          {error}
        </div>
      )}

      <div className="space-y-1">
        <label className="text-sm font-medium text-gray-700">Email</label>
        <div className="relative">
          <User className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-gray-400 pointer-events-none" />
          <input
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            className="w-full pl-12 pr-4 py-3 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-primary-500 focus:border-transparent"
            placeholder="Enter your email"
            required
          />
        </div>
      </div>

      <div className="space-y-1">
        <label className="text-sm font-medium text-gray-700">Password</label>
        <div className="relative">
          <Lock className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-gray-400 pointer-events-none" />
          <input
            type="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            className="w-full pl-12 pr-4 py-3 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-primary-500 focus:border-transparent"
            placeholder="Enter your password"
            required
          />
        </div>
      </div>

      <button
        type="submit"
        disabled={loading}
        className="btn-primary w-full flex items-center justify-center gap-2"
      >
        {loading ? (
          <Loader2 className="w-5 h-5 animate-spin" />
        ) : (
          'Sign In'
        )}
      </button>

      {users.length > 0 && (
        <button
          type="button"
          onClick={() => setMode('select')}
          className="w-full mt-2 text-primary-600 hover:text-primary-700 text-sm flex items-center justify-center gap-2"
        >
          <KeyRound className="w-4 h-4" />
          Quick login with PIN
        </button>
      )}
    </form>
  );

  // Account for Windows title bar overlay (40px from Electron config)
  const TITLE_BAR_HEIGHT = 40;

  return (
    <div className="min-h-screen bg-gradient-to-br from-primary-600 to-primary-800 flex items-center justify-center p-4" style={{ paddingTop: TITLE_BAR_HEIGHT }}>
      <div className="bg-white rounded-2xl shadow-2xl p-8 w-full max-w-md">
        <div className="text-center mb-8">
          <div className="w-20 h-20 bg-primary-100 rounded-2xl flex items-center justify-center mx-auto mb-4">
            <KeyRound className="w-10 h-10 text-primary-600" />
          </div>
          <h1 className="text-2xl font-bold text-gray-900">POS System</h1>
          <p className="text-gray-500 text-sm mt-1">Sign in to continue</p>
        </div>

        {mode === 'select' && renderUserSelect()}
        {mode === 'pin' && renderPinPad()}
        {mode === 'email' && renderEmailLogin()}
      </div>
    </div>
  );
}
