import { cn } from '@/Utilities/cn';

interface BannerProps {
  type: 'information' | 'warning';
  message: React.ReactNode;
}

export function Banner({ type, message }: BannerProps) {
  return (
    <div className="my-4 flex justify-center">
      <div
        className={cn(
          'max-w-2xl rounded-md px-4 py-3 border shadow-xs',
          type === 'information'
            ? 'border-blue-200 bg-blue-50 text-blue-800 dark:border-blue-800 dark:bg-blue-950 dark:text-blue-100'
            : 'border-yellow-200 bg-yellow-50 text-yellow-800 dark:border-yellow-800 dark:bg-yellow-950 dark:text-yellow-100'
        )}
        role={type === 'information' ? 'status' : 'alert'}
      >
        <p className="my-[8px] p-0 text-balance text-center">{message}</p>
      </div>
    </div>
  );
}
