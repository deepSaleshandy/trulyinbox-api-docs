export function MethodBadge({ method }: { method: string }) {
  const styles: Record<string, string> = {
    GET: 'bg-blue-50 text-blue-700 border-blue-200',
    POST: 'bg-green-50 text-green-700 border-green-200',
    PUT: 'bg-yellow-50 text-yellow-700 border-yellow-200',
    PATCH: 'bg-orange-50 text-orange-700 border-orange-200',
    DELETE: 'bg-red-50 text-red-700 border-red-200',
  };

  return (
    <span
      className={`
        ml-auto px-1.5 py-0.5 text-[10px] font-bold rounded border whitespace-nowrap
        ${styles[method] || 'bg-gray-50 text-gray-700 border-gray-200'}
      `}
    >
      {method}
    </span>
  );
}
