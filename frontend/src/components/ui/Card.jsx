import React from 'react';
import { cn } from '../../utils/cn';

export function Card({ children, className, hover = false, ...props }) {
    return (
        <div
            {...props}
            className={cn(
                'bg-white dark:bg-gray-800 rounded-xl border border-gray-100 dark:border-gray-700 p-6',
                hover && 'hover:shadow-lg transition-shadow duration-300',
                'shadow-sm',
                className
            )}>
            {children}
        </div>
    );
}
