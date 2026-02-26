import { useState } from 'react';
import {
  X,
  Search,
  Loader2,
  CheckCircle,
  AlertCircle,
  Gift,
  User,
} from 'lucide-react';
import { rewardsApi } from '@/api';
import type { RewardsRedemptionResult } from '@/types';

// Account for Windows title bar overlay (40px from Electron config)
const TITLE_BAR_HEIGHT = 40;

interface RedemptionVerifyModalProps {
  onClose: () => void;
}

export default function RedemptionVerifyModal({ onClose }: RedemptionVerifyModalProps) {
  const [redemptionId, setRedemptionId] = useState('');
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<RewardsRedemptionResult | null>(null);
  const [error, setError] = useState<string | null>(null);

  const handleVerify = async () => {
    const id = redemptionId.trim();
    if (!id) return;

    setLoading(true);
    setResult(null);
    setError(null);

    try {
      const res = await rewardsApi.verifyRedemption(id);
      setResult(res);
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Verification failed';
      setError(message);
    } finally {
      setLoading(false);
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && !loading) {
      handleVerify();
    }
  };

  return (
    <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50" style={{ paddingTop: TITLE_BAR_HEIGHT }}>
      <div className="bg-white rounded-2xl w-full max-w-md mx-4 overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between p-4 border-b">
          <div className="flex items-center gap-2">
            <Gift className="w-5 h-5 text-purple-600" />
            <h2 className="text-lg font-semibold text-gray-900">Verify Reward Redemption</h2>
          </div>
          <button
            onClick={onClose}
            className="p-2 hover:bg-gray-100 rounded-lg transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Content */}
        <div className="p-4 space-y-4">
          {/* Input */}
          <div>
            <label className="text-sm font-medium text-gray-700 mb-2 block">
              Redemption ID
            </label>
            <div className="flex gap-2">
              <input
                type="text"
                value={redemptionId}
                onChange={(e) => setRedemptionId(e.target.value)}
                onKeyDown={handleKeyDown}
                className="input-pos flex-1"
                placeholder="Enter redemption ID..."
                autoFocus
              />
              <button
                onClick={handleVerify}
                disabled={loading || !redemptionId.trim()}
                className="btn-primary px-4 flex items-center gap-2"
              >
                {loading ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <Search className="w-4 h-4" />
                )}
                Verify
              </button>
            </div>
          </div>

          {/* Success Result */}
          {result?.success && (
            <div className="bg-green-50 border border-green-200 rounded-xl p-4">
              <div className="flex items-center gap-2 text-green-700 mb-3">
                <CheckCircle className="w-5 h-5" />
                <span className="font-semibold">Reward Verified</span>
              </div>

              <div className="space-y-2">
                <div className="flex items-center gap-2 text-sm">
                  <Gift className="w-4 h-4 text-gray-400" />
                  <span className="text-gray-500">Reward:</span>
                  <span className="font-medium text-gray-900">{result.rewardName}</span>
                </div>
                {result.rewardType && (
                  <div className="flex items-center gap-2 text-sm">
                    <span className="ml-6 text-gray-500">Type:</span>
                    <span className="font-medium text-gray-900">{result.rewardType}</span>
                  </div>
                )}
                {(result.customerFirstName || result.customerLastName) && (
                  <div className="flex items-center gap-2 text-sm">
                    <User className="w-4 h-4 text-gray-400" />
                    <span className="text-gray-500">Customer:</span>
                    <span className="font-medium text-gray-900">
                      {[result.customerFirstName, result.customerLastName].filter(Boolean).join(' ')}
                    </span>
                  </div>
                )}
                {result.pointsSpent != null && (
                  <div className="flex items-center gap-2 text-sm">
                    <span className="ml-6 text-gray-500">Points spent:</span>
                    <span className="font-medium text-gray-900">{result.pointsSpent}</span>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* Error */}
          {error && (
            <div className="bg-red-50 border border-red-200 rounded-xl p-4">
              <div className="flex items-center gap-2 text-red-700">
                <AlertCircle className="w-5 h-5" />
                <span className="font-medium text-sm">{error}</span>
              </div>
            </div>
          )}

          {/* Failed result (API returned success: false) */}
          {result && !result.success && result.error && (
            <div className="bg-red-50 border border-red-200 rounded-xl p-4">
              <div className="flex items-center gap-2 text-red-700">
                <AlertCircle className="w-5 h-5" />
                <span className="font-medium text-sm">{result.error}</span>
              </div>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="p-4 border-t bg-gray-50">
          <button
            onClick={onClose}
            className="btn-secondary w-full"
          >
            Done
          </button>
        </div>
      </div>
    </div>
  );
}
