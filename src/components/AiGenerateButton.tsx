import { Loader2, Sparkles } from 'lucide-react';

interface AiGenerateButtonProps {
  label?: string;
  loading: boolean;
  onClick: () => void;
  size?: 'sm' | 'xs';
}

export function AiGenerateButton({
  label = 'Generate AI',
  loading,
  onClick,
  size = 'sm',
}: AiGenerateButtonProps) {
  const paddingClass = size === 'xs' ? 'px-2.5 py-1 text-xs' : 'px-3.5 py-1.5 text-xs';
  return (
    <button
      type="button"
      disabled={loading}
      onClick={onClick}
      className={`inline-flex items-center gap-1.5 rounded-md border border-teal-200 bg-teal-50 font-medium text-teal-800 transition-colors hover:bg-teal-100 disabled:cursor-not-allowed disabled:opacity-60 whitespace-nowrap shrink-0 ${paddingClass}`}
    >
      {loading ? (
        <Loader2 className="h-3.5 w-3.5 animate-spin" />
      ) : (
        <Sparkles className="h-3.5 w-3.5" />
      )}
      <span>{loading ? 'Menghasilkan...' : label}</span>
    </button>
  );
}
