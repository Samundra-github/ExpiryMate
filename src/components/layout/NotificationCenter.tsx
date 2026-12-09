import React, { useEffect } from 'react';
import { Bell, Check, CheckCheck, Trash2, X, ArrowRight } from 'lucide-react';
import { AppRoute, NotificationRecord } from '../../types';
import { formatDisplayDate } from '../../utils/expiry';

interface NotificationCenterProps {
  open: boolean;
  notifications: NotificationRecord[];
  onClose: () => void;
  onMarkRead: (id: string) => Promise<void>;
  onMarkAllRead: () => Promise<void>;
  onDelete: (id: string) => Promise<void>;
  onNavigate: (route: AppRoute) => void;
}

export const NotificationCenter: React.FC<NotificationCenterProps> = ({
  open,
  notifications,
  onClose,
  onMarkRead,
  onMarkAllRead,
  onDelete,
  onNavigate,
}) => {
  useEffect(() => {
    if (!open) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [open, onClose]);

  if (!open) return null;

  const unreadCount = notifications.filter((n) => !n.isRead).length;

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-[#181D1A]/30 backdrop-blur-[1px]"
      role="dialog"
      aria-modal="true"
      aria-label="Notifications"
      onClick={onClose}
    >
      <div
        className="w-full max-w-md bg-white h-full border-l border-[#E3E8E5] flex flex-col shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between px-6 py-4 border-b border-[#E3E8E5]">
          <div>
            <h2 className="text-base font-semibold text-[#181D1A]">Reminders</h2>
            <p className="text-xs text-[#6E7B73] tabular-nums">
              {unreadCount === 0 ? 'All caught up' : `${unreadCount} unread reminder${unreadCount === 1 ? '' : 's'}`}
            </p>
          </div>
          <div className="flex items-center gap-1.5">
            {unreadCount > 0 && (
              <button
                type="button"
                onClick={() => void onMarkAllRead()}
                className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-medium text-[#2E7D5B] hover:bg-[#EDF6F1] transition-colors cursor-pointer"
              >
                <CheckCheck className="w-3.5 h-3.5" />
                Mark all read
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              aria-label="Close notifications"
              className="w-8 h-8 rounded-lg flex items-center justify-center text-[#6E7B73] hover:text-[#181D1A] hover:bg-[#F2F5F3] transition-colors cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto divide-y divide-[#F1F4F2]">
          {notifications.length === 0 ? (
            <div className="flex flex-col items-center justify-center text-center px-8 py-16">
              <div className="w-11 h-11 rounded-xl bg-[#F2F5F3] text-[#6E7B73] flex items-center justify-center mb-3">
                <Bell className="w-5 h-5" />
              </div>
              <p className="text-sm font-medium text-[#181D1A]">No reminders yet</p>
              <p className="text-xs text-[#6E7B73] mt-1 max-w-xs leading-relaxed">
                When active items reach your configured reminder windows (7, 3, 1 day, or expiry
                day), alerts appear here.
              </p>
            </div>
          ) : (
            notifications.map((notif) => (
              <div
                key={notif.id}
                className={`px-6 py-4 transition-colors ${
                  notif.isRead ? 'bg-white' : 'bg-[#F8FAF9]'
                }`}
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0 flex-1">
                    <p
                      className={`text-sm leading-snug ${
                        notif.isRead ? 'text-[#4B5650] font-normal' : 'text-[#181D1A] font-medium'
                      }`}
                    >
                      {notif.message}
                    </p>
                    <p className="text-xs text-[#6E7B73] mt-1 tabular-nums">
                      Scheduled {formatDisplayDate(notif.scheduledDate)} ·{' '}
                      {notif.offsetDays === 0
                        ? 'Expiry day'
                        : `${notif.offsetDays}d before expiry`}
                    </p>
                  </div>
                  <div className="flex items-center gap-1 shrink-0">
                    {!notif.isRead && (
                      <button
                        type="button"
                        onClick={() => void onMarkRead(notif.id)}
                        title="Mark as read"
                        aria-label="Mark as read"
                        className="w-7 h-7 rounded-lg flex items-center justify-center text-[#2E7D5B] hover:bg-[#EDF6F1] transition-colors cursor-pointer"
                      >
                        <Check className="w-3.5 h-3.5" />
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => void onDelete(notif.id)}
                      title="Dismiss reminder"
                      aria-label="Dismiss reminder"
                      className="w-7 h-7 rounded-lg flex items-center justify-center text-[#6E7B73] hover:text-[#DC2626] hover:bg-[#FEF2F2] transition-colors cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              </div>
            ))
          )}
        </div>

        <div className="px-6 py-3.5 border-t border-[#E3E8E5] flex items-center justify-between bg-[#F8FAF9]">
          <button
            type="button"
            onClick={() => {
              onClose();
              onNavigate('expiring');
            }}
            className="inline-flex items-center gap-1.5 text-xs font-medium text-[#2E7D5B] hover:underline cursor-pointer"
          >
            Review expiring items
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={() => {
              onClose();
              onNavigate('settings');
            }}
            className="text-xs font-medium text-[#4B5650] hover:text-[#181D1A] cursor-pointer"
          >
            Reminder settings
          </button>
        </div>
      </div>
    </div>
  );
};
