import React, { useEffect, useState } from 'react';
import {
  Bell,
  BellOff,
  CheckCircle2,
  LogOut,
  Save,
  Wand2,
  Grid2x2,
  AlertCircle,
  ShoppingCart,
  ArrowRight,
  Info,
  Trash2,
  AlertTriangle,
  X,
} from 'lucide-react';
import { mapAuthErrorMessage } from '../contexts/AuthContext';
import { AppRoute, UserPreferences, UserProfile, VALIDATION_LIMITS } from '../types';

interface SettingsPageProps {
  profile: UserProfile | null;
  isGuest: boolean;
  hasPasswordProvider: boolean;
  onSaveProfileName: (name: string) => Promise<void>;
  onSavePreferences: (prefs: UserPreferences) => Promise<void>;
  onNavigate: (route: AppRoute) => void;
  onLogout: () => Promise<void>;
  onDeleteAccount: (password?: string) => Promise<void>;
  onShowToast: (type: 'success' | 'error' | 'info', text: string) => void;
}

export const SettingsPage: React.FC<SettingsPageProps> = ({
  profile,
  isGuest,
  hasPasswordProvider,
  onSaveProfileName,
  onSavePreferences,
  onNavigate,
  onLogout,
  onDeleteAccount,
  onShowToast,
}) => {
  const [nameDraft, setNameDraft] = useState(profile?.name ?? '');
  const [savingName, setSavingName] = useState(false);
  const [savingPrefs, setSavingPrefs] = useState(false);

  const [deleteModalOpen, setDeleteModalOpen] = useState(false);
  const [deletePassword, setDeletePassword] = useState('');
  const [deleteConfirmText, setDeleteConfirmText] = useState('');
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const [deletingAccount, setDeletingAccount] = useState(false);

  const browserSupported = typeof window !== 'undefined' && 'Notification' in window;
  const [browserPermission, setBrowserPermission] = useState<NotificationPermission | 'unsupported'>(
    browserSupported ? Notification.permission : 'unsupported',
  );

  useEffect(() => {
    setNameDraft(profile?.name ?? '');
  }, [profile?.name]);

  useEffect(() => {
    if (!deleteModalOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !deletingAccount) {
        setDeleteModalOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [deleteModalOpen, deletingAccount]);

  if (!profile) return null;

  const prefs = profile.preferences;

  const handleNameSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const clean = nameDraft.trim();
    if (!clean) {
      onShowToast('error', 'Please enter a display name.');
      return;
    }
    setSavingName(true);
    try {
      await onSaveProfileName(clean);
      onShowToast('success', 'Profile name updated.');
    } catch (err) {
      onShowToast('error', err instanceof Error ? err.message : 'Could not update profile name.');
    } finally {
      setSavingName(false);
    }
  };

  const togglePref = async (key: keyof UserPreferences) => {
    setSavingPrefs(true);
    try {
      const next: UserPreferences = {
        ...prefs,
        [key]: !prefs[key],
      };
      await onSavePreferences(next);
      onShowToast('success', 'Preferences saved.');
    } catch (err) {
      onShowToast('error', err instanceof Error ? err.message : 'Could not save preferences.');
    } finally {
      setSavingPrefs(false);
    }
  };

  const handleRequestBrowserPermission = async () => {
    if (!browserSupported) {
      onShowToast('info', 'This browser does not support desktop/browser notifications.');
      return;
    }
    try {
      const result = await Notification.requestPermission();
      setBrowserPermission(result);
      if (result === 'granted') {
        await onSavePreferences({ ...prefs, browserNotificationsEnabled: true });
        new Notification('ExpiryMate notifications enabled', {
          body: 'You will receive browser reminders while ExpiryMate is open.',
        });
        onShowToast('success', 'Browser notifications enabled.');
      } else if (result === 'denied') {
        await onSavePreferences({ ...prefs, browserNotificationsEnabled: false });
        onShowToast(
          'error',
          'Browser notifications are blocked. Enable them in your browser site settings to turn them on.',
        );
      }
    } catch {
      onShowToast('error', 'Could not request browser notification permission.');
    }
  };

  const handleTestBrowserNotification = () => {
    if (!browserSupported || Notification.permission !== 'granted') {
      onShowToast('error', 'Browser notification permission is not granted.');
      return;
    }
    try {
      new Notification('ExpiryMate Reminder Test', {
        body: 'Browser alerts are working while ExpiryMate is open.',
      });
      onShowToast('success', 'Test browser notification triggered.');
    } catch {
      onShowToast('error', 'Your browser prevented sending a notification.');
    }
  };

  const reminderToggles: {
    key: 'days7' | 'days3' | 'days1' | 'onExpiry';
    label: string;
    description: string;
  }[] = [
    {
      key: 'days7',
      label: '7 days before expiry',
      description: 'Early heads-up so you can plan meals around perishable items.',
    },
    {
      key: 'days3',
      label: '3 days before expiry',
      description: 'Action window to prioritize items before they spoil.',
    },
    {
      key: 'days1',
      label: '1 day before expiry',
      description: 'Urgent reminder the day before expiration.',
    },
    {
      key: 'onExpiry',
      label: 'On expiry date',
      description: 'Final day alert on the exact calendar expiry date.',
    },
  ];

  return (
    <div className="max-w-3xl space-y-6">
      <div>
        <h2 className="text-2xl font-bold tracking-tight text-[#181D1A]">Settings & Profile</h2>
        <p className="text-sm text-[#6E7B73] mt-0.5">
          Manage your account, expiry reminder windows, browser alerts, and optional AI helpers.
        </p>
      </div>

      {/* Mobile Quick Navigation Shortcuts (gives mobile thumb-zone access to Categories, Expired, Shopping List) */}
      <section className="lg:hidden bg-white border border-[#E3E8E5] rounded-2xl p-4 space-y-2">
        <h3 className="text-xs font-semibold text-[#6E7B73] px-1">Quick Navigation</h3>
        <div className="divide-y divide-[#F1F4F2]">
          <button
            type="button"
            onClick={() => onNavigate('categories')}
            className="w-full py-2.5 px-1 flex items-center justify-between text-sm font-medium text-[#181D1A] cursor-pointer"
          >
            <span className="flex items-center gap-2.5">
              <Grid2x2 className="w-4 h-4 text-[#2E7D5B]" />
              Categories
            </span>
            <ArrowRight className="w-4 h-4 text-[#6E7B73]" />
          </button>
          <button
            type="button"
            onClick={() => onNavigate('expired')}
            className="w-full py-2.5 px-1 flex items-center justify-between text-sm font-medium text-[#181D1A] cursor-pointer"
          >
            <span className="flex items-center gap-2.5">
              <AlertCircle className="w-4 h-4 text-[#DC2626]" />
              Expired Items
            </span>
            <ArrowRight className="w-4 h-4 text-[#6E7B73]" />
          </button>
          <button
            type="button"
            onClick={() => onNavigate('shopping')}
            className="w-full py-2.5 px-1 flex items-center justify-between text-sm font-medium text-[#181D1A] cursor-pointer"
          >
            <span className="flex items-center gap-2.5">
              <ShoppingCart className="w-4 h-4 text-[#2E7D5B]" />
              Shopping List
            </span>
            <ArrowRight className="w-4 h-4 text-[#6E7B73]" />
          </button>
        </div>
      </section>

      {/* Account Profile */}
      <section className="bg-white border border-[#E3E8E5] rounded-2xl p-6 space-y-5">
        <div>
          <h3 className="text-base font-semibold text-[#181D1A]">
            {isGuest ? 'Guest Profile' : 'Account Profile'}
          </h3>
          <p className="text-xs text-[#6E7B73] mt-0.5">
            {isGuest
              ? 'Guest mode — your items, reminders, and shopping lists are saved on this device.'
              : 'Your inventory and shopping lists are private to this account.'}
          </p>
        </div>

        <form onSubmit={handleNameSubmit} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="profile-name" className="block text-xs font-medium text-[#4B5650] mb-1.5">
                Display name
              </label>
              <input
                id="profile-name"
                type="text"
                maxLength={VALIDATION_LIMITS.USER_NAME_MAX}
                value={nameDraft}
                onChange={(e) => setNameDraft(e.target.value)}
                className="w-full px-3.5 py-2.5 text-sm rounded-xl border border-[#E3E8E5] bg-white text-[#181D1A] focus:border-[#2E7D5B]"
              />
            </div>

            <div>
              <label htmlFor="profile-email" className="block text-xs font-medium text-[#4B5650] mb-1.5">
                {isGuest ? 'Session' : 'Email address'}
              </label>
              <input
                id="profile-email"
                type="text"
                value={isGuest ? 'Guest (saved on this device)' : profile.email}
                disabled
                className="w-full px-3.5 py-2.5 text-sm rounded-xl border border-[#E3E8E5] bg-[#F8FAF9] text-[#6E7B73]"
              />
            </div>
          </div>

          {isGuest && (
            <div className="flex items-start gap-2.5 p-3.5 rounded-xl bg-[#F8FAF9] border border-[#E3E8E5] text-xs text-[#4B5650] leading-relaxed">
              <Info className="w-4 h-4 text-[#2E7D5B] shrink-0 mt-0.5" />
              <span>
                Exit Guest Mode anytime to sign in with Google or email for private cloud sync across
                devices. Your guest data remains stored on this browser unless cleared below.
              </span>
            </div>
          )}

          <div className="flex items-center justify-between pt-2">
            <button
              type="submit"
              disabled={savingName || nameDraft.trim() === profile.name}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[#2E7D5B] text-white text-sm font-medium hover:bg-[#246649] transition-colors cursor-pointer disabled:opacity-45"
            >
              <Save className="w-4 h-4" />
              {savingName ? 'Saving...' : 'Save Profile'}
            </button>

            <button
              type="button"
              onClick={() => void onLogout()}
              className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl text-sm font-medium text-[#DC2626] hover:bg-[#FEF2F2] transition-colors cursor-pointer"
            >
              <LogOut className="w-4 h-4" />
              {isGuest ? 'Exit Guest Mode' : 'Sign out'}
            </button>
          </div>
        </form>
      </section>

      {/* Reminder Schedule */}
      <section className="bg-white border border-[#E3E8E5] rounded-2xl p-6 space-y-5">
        <div>
          <h3 className="text-base font-semibold text-[#181D1A]">Expiry Reminders</h3>
          <p className="text-xs text-[#6E7B73] mt-0.5">
            Choose when ExpiryMate generates in-app and browser alerts for active items.
          </p>
        </div>

        <div className="divide-y divide-[#F1F4F2]">
          {reminderToggles.map((item) => {
            const enabled = prefs[item.key];
            return (
              <div key={item.key} className="py-3.5 flex items-center justify-between gap-4">
                <div>
                  <p className="text-sm font-medium text-[#181D1A]">{item.label}</p>
                  <p className="text-xs text-[#6E7B73] mt-0.5">{item.description}</p>
                </div>
                <button
                  type="button"
                  role="switch"
                  aria-checked={enabled}
                  disabled={savingPrefs}
                  onClick={() => void togglePref(item.key)}
                  className={`relative w-11 h-6 rounded-full transition-colors shrink-0 cursor-pointer ${
                    enabled ? 'bg-[#2E7D5B]' : 'bg-[#CFD7D2]'
                  }`}
                >
                  <span
                    className={`block w-5 h-5 rounded-full bg-white shadow-xs transition-transform ${
                      enabled ? 'translate-x-5.5' : 'translate-x-0.5'
                    }`}
                  />
                </button>
              </div>
            );
          })}
        </div>

        {/* Browser Notifications Permission & Honest Scope Disclosure */}
        <div className="pt-4 border-t border-[#E3E8E5] space-y-3">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-start gap-3">
              <div className="w-9 h-9 rounded-xl bg-[#F2F5F3] text-[#4B5650] flex items-center justify-center shrink-0">
                {browserPermission === 'granted' ? (
                  <Bell className="w-4 h-4 text-[#2E7D5B]" />
                ) : (
                  <BellOff className="w-4 h-4" />
                )}
              </div>
              <div>
                <p className="text-sm font-medium text-[#181D1A]">Browser Notifications</p>
                <p className="text-xs text-[#6E7B73] mt-0.5">
                  {browserPermission === 'unsupported'
                    ? 'Not supported in this browser environment.'
                    : browserPermission === 'granted'
                      ? 'Browser permission granted — alerts can appear while ExpiryMate is open.'
                      : browserPermission === 'denied'
                        ? 'Permission is currently blocked in your browser settings.'
                        : 'Allow browser alerts when reminders trigger while you use the app.'}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              {browserPermission === 'granted' ? (
                <>
                  <button
                    type="button"
                    onClick={handleTestBrowserNotification}
                    className="px-3 py-1.5 rounded-xl border border-[#E3E8E5] bg-white hover:bg-[#F2F5F3] text-xs font-medium text-[#181D1A] cursor-pointer whitespace-nowrap"
                  >
                    Test Alert
                  </button>
                  <button
                    type="button"
                    role="switch"
                    aria-checked={prefs.browserNotificationsEnabled}
                    disabled={savingPrefs}
                    onClick={() => void togglePref('browserNotificationsEnabled')}
                    className={`relative w-11 h-6 rounded-full transition-colors shrink-0 cursor-pointer ${
                      prefs.browserNotificationsEnabled ? 'bg-[#2E7D5B]' : 'bg-[#CFD7D2]'
                    }`}
                  >
                    <span
                      className={`block w-5 h-5 rounded-full bg-white shadow-xs transition-transform ${
                        prefs.browserNotificationsEnabled ? 'translate-x-5.5' : 'translate-x-0.5'
                      }`}
                    />
                  </button>
                </>
              ) : browserPermission === 'default' ? (
                <button
                  type="button"
                  onClick={() => void handleRequestBrowserPermission()}
                  className="px-3.5 py-2 rounded-xl bg-[#2E7D5B] text-white text-xs font-medium hover:bg-[#246649] transition-colors cursor-pointer whitespace-nowrap"
                >
                  Enable Permission
                </button>
              ) : null}
            </div>
          </div>

          <div className="flex items-start gap-2.5 p-3.5 rounded-xl bg-[#F8FAF9] border border-[#E3E8E5] text-xs text-[#4B5650] leading-relaxed">
            <Info className="w-4 h-4 text-[#6E7B73] shrink-0 mt-0.5" />
            <span>
              In-app reminders are always recorded in your workspace and checked when you open
              ExpiryMate. Browser notifications require explicit browser permission and only fire
              while the app is open; background push notifications when the tab is closed require
              a future scheduled push service.
            </span>
          </div>
        </div>
      </section>

      {/* Optional AI Features Master Toggle */}
      <section className="bg-white border border-[#E3E8E5] rounded-2xl p-6">
        <div className="flex items-start justify-between gap-4">
          <div className="flex items-start gap-3">
            <div className="w-9 h-9 rounded-xl bg-[#EDF6F1] text-[#2E7D5B] flex items-center justify-center shrink-0">
              <Wand2 className="w-4 h-4" />
            </div>
            <div>
              <h3 className="text-base font-semibold text-[#181D1A]">Optional Smart AI Helpers</h3>
              <p className="text-xs text-[#4B5650] mt-1 leading-relaxed max-w-lg">
                Enables optional Gemini-powered category suggestions when adding items, meal ideas
                for expiring food, and restock suggestions on your shopping list. ExpiryMate works
                completely without AI, and AI never creates or modifies your actual expiry dates.
              </p>
              {prefs.aiFeaturesEnabled && (
                <p className="text-xs text-[#2E7D5B] mt-2 inline-flex items-center gap-1.5 font-medium">
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  AI helpers are enabled
                </p>
              )}
            </div>
          </div>

          <button
            type="button"
            role="switch"
            aria-checked={prefs.aiFeaturesEnabled}
            disabled={savingPrefs}
            onClick={() => void togglePref('aiFeaturesEnabled')}
            className={`relative w-11 h-6 rounded-full transition-colors shrink-0 cursor-pointer ${
              prefs.aiFeaturesEnabled ? 'bg-[#2E7D5B]' : 'bg-[#CFD7D2]'
            }`}
          >
            <span
              className={`block w-5 h-5 rounded-full bg-white shadow-xs transition-transform ${
                prefs.aiFeaturesEnabled ? 'translate-x-5.5' : 'translate-x-0.5'
              }`}
            />
          </button>
        </div>
      </section>

      {/* Danger Zone — Permanent Account Deletion / Clear Guest Data */}
      <section className="bg-white border border-[#FECACA] rounded-2xl p-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h3 className="text-base font-semibold text-[#991B1B]">
              {isGuest ? 'Clear Guest Data' : 'Delete Account'}
            </h3>
            <p className="text-xs text-[#4B5650] mt-1 leading-relaxed max-w-lg">
              {isGuest
                ? 'Permanently erase your guest profile along with all tracked items, shopping lists, reminders, and preferences saved on this device. This action cannot be undone.'
                : 'Permanently delete your ExpiryMate account along with all tracked items, shopping lists, reminders, and saved preferences. This action cannot be undone.'}
            </p>
          </div>
          <button
            type="button"
            onClick={() => {
              setDeletePassword('');
              setDeleteConfirmText('');
              setDeleteError(null);
              setDeleteModalOpen(true);
            }}
            className="inline-flex items-center justify-center gap-2 px-4 py-2 rounded-xl border border-[#FECACA] bg-[#FEF2F2] text-sm font-medium text-[#DC2626] hover:bg-[#FEE2E2] transition-colors shrink-0 cursor-pointer whitespace-nowrap"
          >
            <Trash2 className="w-4 h-4" />
            {isGuest ? 'Clear Guest Data' : 'Delete Account'}
          </button>
        </div>
      </section>

      {/* Delete Account / Clear Guest Data Confirmation Modal */}
      {deleteModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#181D1A]/45 backdrop-blur-[2px]"
          role="dialog"
          aria-modal="true"
          aria-labelledby="delete-account-title"
          onClick={() => !deletingAccount && setDeleteModalOpen(false)}
        >
          <div
            className="w-full max-w-md bg-white border border-[#E3E8E5] rounded-2xl p-6 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-3 mb-3">
              <div className="flex items-center gap-3">
                <div className="w-9 h-9 rounded-xl bg-[#FEF2F2] text-[#DC2626] flex items-center justify-center shrink-0">
                  <AlertTriangle className="w-4 h-4" />
                </div>
                <h2 id="delete-account-title" className="text-base font-semibold text-[#181D1A]">
                  {isGuest ? 'Clear all guest data?' : 'Permanently delete account?'}
                </h2>
              </div>
              <button
                type="button"
                disabled={deletingAccount}
                onClick={() => setDeleteModalOpen(false)}
                aria-label="Close delete confirmation dialog"
                className="w-8 h-8 rounded-lg flex items-center justify-center text-[#6E7B73] hover:text-[#181D1A] hover:bg-[#F2F5F3] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <p className="text-sm text-[#4B5650] leading-relaxed mb-4">
              {isGuest ? (
                <>
                  This will permanently erase all of your pantry items, shopping lists, reminders,
                  and guest profile for <span className="font-medium text-[#181D1A]">{profile.name}</span>{' '}
                  stored on this device.
                </>
              ) : (
                <>
                  This will permanently erase all of your pantry items, shopping lists, reminders,
                  and account credentials for{' '}
                  <span className="font-medium text-[#181D1A]">{profile.email}</span>.
                </>
              )}
            </p>

            {deleteError && (
              <div
                role="alert"
                className="mb-4 flex items-start gap-2 p-3 rounded-xl bg-[#FEF2F2] border border-[#FECACA] text-xs text-[#991B1B]"
              >
                <AlertCircle className="w-4 h-4 mt-0.5 shrink-0" />
                <span>{deleteError}</span>
              </div>
            )}

            <form
              onSubmit={async (e) => {
                e.preventDefault();
                setDeleteError(null);

                if (deleteConfirmText.trim().toUpperCase() !== 'DELETE') {
                  setDeleteError('Type DELETE to confirm.');
                  return;
                }
                if (!isGuest && hasPasswordProvider && !deletePassword) {
                  setDeleteError('Please enter your current password to verify your identity.');
                  return;
                }

                setDeletingAccount(true);
                try {
                  await onDeleteAccount(!isGuest && hasPasswordProvider ? deletePassword : undefined);
                } catch (err) {
                  setDeleteError(mapAuthErrorMessage(err));
                  setDeletingAccount(false);
                }
              }}
              className="space-y-4"
            >
              {!isGuest &&
                (hasPasswordProvider ? (
                  <div>
                    <label
                      htmlFor="delete-account-password"
                      className="block text-xs font-medium text-[#4B5650] mb-1.5"
                    >
                      Current password
                    </label>
                    <input
                      id="delete-account-password"
                      type="password"
                      autoComplete="current-password"
                      value={deletePassword}
                      onChange={(e) => setDeletePassword(e.target.value)}
                      placeholder="Enter your password"
                      className="w-full px-3.5 py-2.5 text-sm rounded-xl border border-[#E3E8E5] bg-white text-[#181D1A] focus:border-[#DC2626]"
                    />
                  </div>
                ) : (
                  <p className="text-xs text-[#6E7B73] bg-[#F8FAF9] border border-[#E3E8E5] rounded-xl p-3">
                    A quick Google verification popup will appear to confirm your identity before your
                    account is deleted.
                  </p>
                ))}

              <div>
                <label
                  htmlFor="delete-confirm-input"
                  className="block text-xs font-medium text-[#4B5650] mb-1.5"
                >
                  Type <span className="font-mono font-semibold text-[#181D1A]">DELETE</span> to
                  confirm
                </label>
                <input
                  id="delete-confirm-input"
                  type="text"
                  value={deleteConfirmText}
                  onChange={(e) => setDeleteConfirmText(e.target.value)}
                  placeholder="DELETE"
                  autoComplete="off"
                  className="w-full px-3.5 py-2.5 text-sm font-mono rounded-xl border border-[#E3E8E5] bg-white text-[#181D1A] focus:border-[#DC2626]"
                />
              </div>

              <div className="flex items-center justify-end gap-2.5 pt-2">
                <button
                  type="button"
                  disabled={deletingAccount}
                  onClick={() => setDeleteModalOpen(false)}
                  className="px-4 py-2 rounded-xl border border-[#E3E8E5] bg-white text-sm font-medium text-[#4B5650] hover:bg-[#F2F5F3] cursor-pointer disabled:opacity-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={
                    deletingAccount ||
                    deleteConfirmText.trim().toUpperCase() !== 'DELETE' ||
                    (!isGuest && hasPasswordProvider && !deletePassword)
                  }
                  className="px-4 py-2 rounded-xl bg-[#DC2626] text-white text-sm font-medium hover:bg-[#B91C1C] transition-colors cursor-pointer disabled:opacity-45 whitespace-nowrap"
                >
                  {deletingAccount
                    ? isGuest
                      ? 'Clearing data...'
                      : 'Deleting account...'
                    : isGuest
                      ? 'Clear Permanently'
                      : 'Delete Permanently'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
