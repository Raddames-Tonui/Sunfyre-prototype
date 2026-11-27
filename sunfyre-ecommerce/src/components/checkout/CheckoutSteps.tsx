import React from 'react';
import './CheckoutSteps.css';

const STEPS = ['Your Order', 'Flight Details', 'Payment', 'Confirmation'];

export const CheckoutSteps: React.FC<{ current: number }> = ({ current }) => (
  <div className="checkout-steps">
    {STEPS.map((step, i) => (
      <React.Fragment key={step}>
        <div className={`checkout-step ${i < current ? 'checkout-step--done' : ''} ${i === current ? 'checkout-step--active' : ''}`}>
          <div className="checkout-step__circle">
            {i < current ? (
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3"><path d="M20 6 9 17l-5-5"/></svg>
            ) : (
              <span>{i + 1}</span>
            )}
          </div>
          <span className="checkout-step__label">{step}</span>
        </div>
        {i < STEPS.length - 1 && <div className={`checkout-step__line ${i < current ? 'checkout-step__line--done' : ''}`} />}
      </React.Fragment>
    ))}
  </div>
);
