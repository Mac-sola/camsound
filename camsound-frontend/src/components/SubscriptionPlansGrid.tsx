import React from 'react';
import { useLanguage } from '../context/LanguageContext';
import './SubscriptionPlansGrid.css';

export interface SubscriptionPlan {
  _id?: string;
  id?: string | number;
  name: string;
  price: number;
  currency?: string;
  period?: string;
  description?: string;
  features?: string[] | string;
  isPopular?: boolean;
  buttonText?: string;
}

interface SubscriptionPlansGridProps {
  plans: SubscriptionPlan[];
  onSelect: (plan: SubscriptionPlan) => void;
  currentPlanName?: string | null;
  currentPlanTier?: string | null;
  loading?: boolean;
  error?: string;
  className?: string;
}

const getFeatures = (features: SubscriptionPlan['features']): string[] => {
  if (Array.isArray(features)) return features.map(feature => String(feature).trim()).filter(Boolean);
  if (typeof features === 'string') return features.split(/[,\n]/).map(feature => feature.trim()).filter(Boolean);
  return [];
};

const SubscriptionPlansGrid: React.FC<SubscriptionPlansGridProps> = ({
  plans,
  onSelect,
  currentPlanName,
  currentPlanTier,
  loading = false,
  error,
  className = '',
}) => {
  const { t } = useLanguage();

  const tier = currentPlanTier?.toLowerCase();
  const tierMatches = currentPlanName
    ? []
    : plans.filter(plan => {
      const name = plan.name.toLowerCase();
      if (tier === 'free') return Number(plan.price) === 0;
      if (tier === 'vip') return name.includes('vip');
      if (tier === 'premium') return name.includes('premium') || name.includes('pro');
      return false;
    });
  const fallbackCurrentPlan = tier === 'free'
    ? tierMatches[0]
    : tierMatches.length === 1
      ? tierMatches[0]
      : undefined;

  const isCurrentPlan = (plan: SubscriptionPlan) => {
    const activeName = currentPlanName?.trim().toLowerCase();
    if (activeName) return activeName === plan.name.trim().toLowerCase();
    return plan === fallbackCurrentPlan;
  };

  if (loading) {
    return <p className="subscription-plans-message" role="status">{t('sub.loading_plans', 'Loading subscription plans...')}</p>;
  }

  if (error) {
    return <p className="subscription-plans-message subscription-plans-error" role="alert">{error}</p>;
  }

  if (!plans.length) {
    return <p className="subscription-plans-message">{t('sub.no_plans', 'No subscription plans are currently available.')}</p>;
  }

  return (
    <div className={`subscription-plans-grid ${className}`.trim()}>
      {plans.map((plan, index) => {
        const current = isCurrentPlan(plan);
        const features = getFeatures(plan.features);
        const price = Number(plan.price) || 0;
        const configuredButtonText = plan.buttonText?.trim();
        const buttonText = current
          ? t('sub.current_plan', 'Current Plan')
          : configuredButtonText && configuredButtonText.toLowerCase() !== 'choose plan'
            ? configuredButtonText
            : price === 0
              ? t('landing.get_started_free', 'Get started free')
              : `${t('sub.upgrade_plan', 'Upgrade to')} ${plan.name}`;

        return (
          <article
            key={plan._id || plan.id || `${plan.name}-${index}`}
            className={`subscription-plan-card${plan.isPopular ? ' is-popular' : ''}${current ? ' is-current' : ''}`}
          >
            {current && <span className="subscription-plan-badge current">{t('sub.active_badge', 'Active')}</span>}
            {plan.isPopular && <span className="subscription-plan-badge popular">{t('sub.most_popular', 'Most Popular')}</span>}

            <h3 className="subscription-plan-name">{plan.name}</h3>
            {plan.description && <p className="subscription-plan-description">{plan.description}</p>}

            <div className="subscription-plan-price">
              <span className="subscription-plan-currency">{plan.currency || 'XAF'}</span>
              <span className="subscription-plan-amount">{price.toLocaleString()}</span>
              {plan.period && <span className="subscription-plan-period">{plan.period}</span>}
            </div>

            <div className="subscription-plan-features">
              <h4>{t('sub.included_features', 'Included Features')}</h4>
              {features.length > 0 ? (
                <ul>
                  {features.map((feature, featureIndex) => (
                    <li key={`${feature}-${featureIndex}`}>
                      <i className="fas fa-check" aria-hidden="true" />
                      <span>{feature}</span>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="subscription-plan-no-features">{t('sub.no_features', 'No feature details available.')}</p>
              )}
            </div>

            <button
              type="button"
              className="subscription-plan-action"
              disabled={current}
              aria-current={current ? 'true' : undefined}
              onClick={() => onSelect(plan)}
            >
              {buttonText}
            </button>
          </article>
        );
      })}
    </div>
  );
};

export default SubscriptionPlansGrid;
