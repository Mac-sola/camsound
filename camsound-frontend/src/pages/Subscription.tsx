import React, { useState, useEffect } from 'react';
import Layout from '../components/Layout';
import { useAuth } from '../context/AuthContext';
import { usePlatformSettings } from '../context/SettingsContext';
import { subscriptionsService } from '../services/api';
import { useNavigate } from 'react-router-dom';
import MoMoPaymentModal from '../components/MoMoPaymentModal';
import { useLanguage } from '../context/LanguageContext';
import SubscriptionPlansGrid, { type SubscriptionPlan } from '../components/SubscriptionPlansGrid';

const FAN_NAV = [
  { section: 'Discover' },
  { label: 'Home', icon: 'fa-home', view: 'discover' },
  { label: 'Browse', icon: 'fa-search', view: 'browse' },
  { label: 'Genres', icon: 'fa-tags', view: 'genres' },
  { label: 'Community', icon: 'fa-users', view: 'community' },
  { section: 'My Music' },
  { label: 'My Music', icon: 'fa-music', view: 'mymusic' },
  { label: 'Playlists', icon: 'fa-list', view: 'playlists' },
  { label: 'History', icon: 'fa-history', view: 'history' },
  { section: 'Following' },
  { label: 'Following', icon: 'fa-user-friends', view: 'following' },
  { label: 'Notifications', icon: 'fa-bell', view: 'notifications' },
  { section: 'Account' },
  { label: 'Profile', icon: 'fa-user', view: 'profile' },
  { label: 'Settings', icon: 'fa-cog', view: 'settings' },
  { label: 'Get Premium', icon: 'fa-crown', view: 'subscription' },
];

const Subscription: React.FC = () => {
  const { user, updateUser } = useAuth();
  const { settings } = usePlatformSettings();
  const navigate = useNavigate();
  const { t } = useLanguage();
  const [plans, setPlans] = useState<SubscriptionPlan[]>([]);
  const [plansLoading, setPlansLoading] = useState(true);
  const [plansError, setPlansError] = useState('');
  const [currentPlanName, setCurrentPlanName] = useState<string | null>(null);
  const [currentPlanTier, setCurrentPlanTier] = useState<string | null>(user?.subscriptionStatus || 'free');
  const [selectedPlan, setSelectedPlan] = useState<SubscriptionPlan | null>(null);
  const [isMoMoModalOpen, setIsMoMoModalOpen] = useState(false);

  useEffect(() => {
    let active = true;
    const fetchPlans = async () => {
      setPlansLoading(true);
      setPlansError('');
      try {
        const res = await subscriptionsService.getPlans();
        if (!res.data?.success) throw new Error(res.data?.message || 'Unable to load subscription plans.');
        if (active) setPlans(Array.isArray(res.data.data) ? res.data.data : []);
      } catch (error) {
        if (active) {
          setPlans([]);
          setPlansError(error instanceof Error ? error.message : 'Unable to load subscription plans.');
        }
      } finally {
        if (active) setPlansLoading(false);
      }
    };
    const fetchCurrentPlan = async () => {
      try {
        const res = await subscriptionsService.getMyActive();
        if (active && res.data?.success) {
          setCurrentPlanName(res.data.data?.subscription?.planName || null);
          setCurrentPlanTier(res.data.data?.tier || user?.subscriptionStatus || 'free');
        }
      } catch {
        if (active) setCurrentPlanTier(user?.subscriptionStatus || 'free');
      }
    };
    void fetchPlans();
    void fetchCurrentPlan();
    return () => { active = false; };
  }, [user?.subscriptionStatus]);

  const handleSelectPlan = (plan: SubscriptionPlan) => {
    if (plan.price === 0) {
      // Free plan
      return;
    }
    setSelectedPlan(plan);
    setIsMoMoModalOpen(true);
  };

  const handleSubscriptionSuccess = (data: { planName?: string }) => {
    const planName = data.planName || selectedPlan?.name || null;
    setCurrentPlanName(planName);
    setCurrentPlanTier(planName?.toLowerCase().includes('vip') || planName?.toLowerCase().includes('annual') ? 'vip' : 'premium');
    if (user) {
      const isVIP = planName?.toLowerCase().includes('vip') || planName?.toLowerCase().includes('annual');
      updateUser({
        ...user,
        subscriptionStatus: isVIP ? 'vip' : 'premium',
      });
    }
  };


  return (
    <Layout
      navItems={FAN_NAV}
      activeView="subscription"
      onNavClick={(view) => {
        if (view === 'subscription') return;
        navigate('/fan');
      }}
    >
      <div className="subscription-page-container" style={{ padding: '8px 4px 40px' }}>
        {/* Hero Section */}
        <div
          style={{
            background: 'var(--bg-green-section)',
            border: '1px solid var(--border-gold-subtle)',
            borderRadius: 16,
            padding: '36px 32px',
            marginBottom: 32,
            position: 'relative',
            overflow: 'hidden',
            boxShadow: 'var(--shadow-medium)',
          }}
        >
          <div style={{ position: 'relative', zIndex: 2 }}>
            <span
              style={{
                fontSize: '0.8rem',
                fontWeight: 700,
                textTransform: 'uppercase',
                letterSpacing: 1.5,
                color: 'var(--accent-color)',
                display: 'inline-block',
                marginBottom: 8,
              }}
            >
              {t('sub.elevate')}
            </span>
            <h1 style={{ fontSize: '2.2rem', margin: '0 0 10px', color: '#fff' }}>
              {settings.platformName || 'CamSound'} {t('sub.premium_plans')}
            </h1>
            <p style={{ color: 'rgba(255,255,255,0.85)', maxWidth: 620, margin: 0, fontSize: '1rem', lineHeight: 1.6 }}>
              {t('sub.hero_desc')}
            </p>

            <div style={{ marginTop: 20, display: 'flex', gap: 12, flexWrap: 'wrap', alignItems: 'center' }}>
              <span style={{ fontSize: '0.88rem', color: 'var(--text-light)', background: 'rgba(0,0,0,0.3)', padding: '6px 14px', borderRadius: 999 }}>
                {t('sub.current_status')}{' '}
                <strong style={{ color: user?.subscriptionStatus === 'premium' || user?.subscriptionStatus === 'vip' ? 'var(--accent-color)' : '#4ade80' }}>
                  {user?.subscriptionStatus?.toUpperCase() || 'FREE FAN'}
                </strong>
              </span>
              <span style={{ fontSize: '0.85rem', color: 'var(--text-muted)' }}>
                {t('sub.secure_checkout')}
              </span>
            </div>
          </div>
        </div>

        <SubscriptionPlansGrid
          plans={plans}
          currentPlanName={currentPlanName}
          currentPlanTier={currentPlanTier}
          loading={plansLoading}
          error={plansError}
          onSelect={handleSelectPlan}
          className="subscription-page-plans"
        />

        {/* FAQ Section */}
        <div className="section-card" style={{ padding: 28, borderRadius: 16 }}>
          <h3 style={{ margin: '0 0 20px', fontSize: '1.25rem', display: 'flex', alignItems: 'center', gap: 10 }}>
            <i className="fas fa-question-circle" style={{ color: 'var(--accent-color)' }} />
            {t('sub.faq_title')}
          </h3>

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 300px), 1fr))', gap: 20 }}>
            <div>
              <h4 style={{ fontSize: '0.98rem', color: '#fff', marginBottom: 6 }}>{t('sub.faq_q1')}</h4>
              <p style={{ color: 'var(--text-muted)', fontSize: '0.88rem', lineHeight: 1.6, margin: 0 }}>
                {t('sub.faq_a1')}
              </p>
            </div>

            <div>
              <h4 style={{ fontSize: '0.98rem', color: '#fff', marginBottom: 6 }}>{t('sub.faq_q2')}</h4>
              <p style={{ color: 'var(--text-muted)', fontSize: '0.88rem', lineHeight: 1.6, margin: 0 }}>
                {t('sub.faq_a2')}
              </p>
            </div>

            <div>
              <h4 style={{ fontSize: '0.98rem', color: '#fff', marginBottom: 6 }}>{t('sub.faq_q3')}</h4>
              <p style={{ color: 'var(--text-muted)', fontSize: '0.88rem', lineHeight: 1.6, margin: 0 }}>
                {t('sub.faq_a3')}
              </p>
            </div>
          </div>
        </div>
      </div>

      {/* MoMo Payment Modal */}
      {selectedPlan && (
        <MoMoPaymentModal
          isOpen={isMoMoModalOpen}
          onClose={() => setIsMoMoModalOpen(false)}
          mode="subscription"
          amount={selectedPlan.price}
          currency={selectedPlan.currency || 'XAF'}
          planName={selectedPlan.name}
          planPeriod={selectedPlan.period || '/month'}
          initialPhone={user?.phone || ''}
          onSuccess={handleSubscriptionSuccess}
        />
      )}
    </Layout>
  );
};

export default Subscription;
