import { useState } from 'react';
import { useMutation } from '@tanstack/react-query';
import { X, ShieldCheck, Loader2, KeyRound, Mail } from 'lucide-react';
import { authApi } from '@/api';

interface ManagerApprovalModalProps {
  title: string;
  description: string;
  requiredPermission: string;
  onApprove: (manager: { id: string; firstName: string; lastName: string }) => void;
  onClose: () => void;
}

const TITLE_BAR_HEIGHT = 40;

type AuthMethod = 'pin' | 'password';

export default function ManagerApprovalModal({
  title,
  description,
  requiredPermission,
  onApprove,
  onClose,
}: ManagerApprovalModalProps) {
  const [authMethod, setAuthMethod] = useState<AuthMethod>('pin');
  const [pin, setPin] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');

  const verifyMutation = useMutation({
    mutationFn: () => {
      if (authMethod === 'pin') {
        return authApi.verifyManagerOverride({
          pin,
          requiredPermission,
        });
      } else {
        return authApi.verifyManagerOverride({
          email,
          password,
          requiredPermission,
        });
      }
    },
    onSuccess: (data) => {
      onApprove(data.manager);
    },
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (authMethod === 'pin' && pin.length < 6) return;
    if (authMethod === 'password' && (!email || !password)) return;
    verifyMutation.mutate();
  };

  const isValid =
    (authMethod === 'pin' && pin.length >= 6) ||
    (authMethod === 'password' && email && password);

  return (
    <div
      className="fixed inset-0 bg-black/50 flex items-center justify-center z-[60]"
      style={{ paddingTop: TITLE_BAR_HEIGHT }}
    >
      <div className="bg-white rounded-2xl w-full max-w-md mx-4 overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between p-4 border-b bg-primary-50">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 bg-primary-100 rounded-full flex items-center justify-center">
              <ShieldCheck className="w-5 h-5 text-primary-600" />
            </div>
            <div>
              <h2 className="text-lg font-semibold text-gray-900">Manager Approval Required</h2>
              <p className="text-sm text-gray-500">{title}</p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-2 hover:bg-primary-100 rounded-lg transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Content */}
        <form onSubmit={handleSubmit} className="p-4 space-y-4">
          {/* Description */}
          <div className="bg-yellow-50 border border-yellow-200 p-3 rounded-lg">
            <p className="text-yellow-800 text-sm">{description}</p>
          </div>

          {/* Auth Method Toggle */}
          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => setAuthMethod('pin')}
              className={`flex-1 flex items-center justify-center gap-2 py-2 px-4 rounded-lg border transition-colors ${
                authMethod === 'pin'
                  ? 'bg-primary-50 border-primary-500 text-primary-700'
                  : 'border-gray-300 text-gray-600 hover:bg-gray-50'
              }`}
            >
              <KeyRound className="w-4 h-4" />
              PIN
            </button>
            <button
              type="button"
              onClick={() => setAuthMethod('password')}
              className={`flex-1 flex items-center justify-center gap-2 py-2 px-4 rounded-lg border transition-colors ${
                authMethod === 'password'
                  ? 'bg-primary-50 border-primary-500 text-primary-700'
                  : 'border-gray-300 text-gray-600 hover:bg-gray-50'
              }`}
            >
              <Mail className="w-4 h-4" />
              Email
            </button>
          </div>

          {/* PIN Input */}
          {authMethod === 'pin' && (
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Manager PIN
              </label>
              <input
                type="password"
                value={pin}
                onChange={(e) => setPin(e.target.value.replace(/\D/g, '').slice(0, 6))}
                placeholder="Enter 6-digit PIN"
                className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary-500 focus:border-primary-500 text-center text-2xl tracking-widest font-mono"
                autoFocus
              />
            </div>
          )}

          {/* Email/Password Input */}
          {authMethod === 'password' && (
            <>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Manager Email
                </label>
                <input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="manager@example.com"
                  className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary-500 focus:border-primary-500"
                  autoFocus
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Password
                </label>
                <input
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Enter password"
                  className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary-500 focus:border-primary-500"
                />
              </div>
            </>
          )}

          {/* Error */}
          {verifyMutation.error && (
            <div className="p-3 bg-red-50 border border-red-200 rounded-lg text-red-700 text-sm">
              {verifyMutation.error instanceof Error
                ? verifyMutation.error.message
                : 'Invalid credentials or insufficient permissions'}
            </div>
          )}

          {/* Actions */}
          <div className="flex gap-3 pt-2">
            <button type="button" onClick={onClose} className="btn-secondary flex-1">
              Cancel
            </button>
            <button
              type="submit"
              disabled={!isValid || verifyMutation.isPending}
              className="flex-1 flex items-center justify-center gap-2 px-4 py-2 bg-primary-600 text-white rounded-lg font-medium hover:bg-primary-700 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
            >
              {verifyMutation.isPending ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  Verifying...
                </>
              ) : (
                <>
                  <ShieldCheck className="w-4 h-4" />
                  Approve
                </>
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
