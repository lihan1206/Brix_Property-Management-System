import React from 'react';
import { cn } from '../../utils/cn';

export function Input({ label, error, className, ...props }) {
    return (
        <div className="w-full space-y-1">
            {label && <label className="text-sm font-medium text-gray-700 dark:text-gray-300">{label}</label>}
            <input
                className={cn(
                    'w-full px-3 py-2 border rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 transition-all bg-white dark:bg-gray-800 dark:border-gray-700 dark:text-gray-100',
                    error ? 'border-red-500 focus:ring-red-500' : 'border-gray-300',
                    className
                )}
                {...props}
            />
            {error && <p className="text-xs text-red-500 animate-pulse">{error}</p>}
        </div>
    );
}
