/**
 * Компонент онбордингу — покрокова підказка для нових користувачів.
 * Показується при першому вході, коли пошта не налаштована.
 * Пояснює основні кроки роботи з системою.
 */

import React, { useState } from 'react';

const STEPS = [
  {
    icon: '👋',
    title: 'Ласкаво просимо до InvoiceGuard!',
    text: 'Інтелектуальна система автоматичної обробки вхідних листів-рахунків. Давайте налаштуємо систему за 3 кроки.',
  },
  {
    icon: '📧',
    title: 'Крок 1: Налаштуйте пошту',
    text: 'Перейдіть у Налаштування та вкажіть IMAP-параметри вашої поштової скриньки (Gmail, Outlook тощо). Для Gmail використовуйте App Password.',
  },
  {
    icon: '📩',
    title: 'Крок 2: Завантажте листи',
    text: 'На Дашборді натисніть «Завантажити пошту». Система автоматично визначить рахунки серед листів, проаналізує PDF-вкладення та витягне реквізити.',
  },
  {
    icon: '✅',
    title: 'Крок 3: Переглядайте та керуйте',
    text: 'У розділі «Рахунки» переглядайте результати, змінюйте статуси, фільтруйте за категоріями. Аналітика на Дашборді оновлюється автоматично.',
  },
];

function Onboarding({ onComplete }) {
  const [step, setStep] = useState(0);

  const isLast = step === STEPS.length - 1;
  const current = STEPS[step];

  return (
    <div className="modal-overlay">
      <div className="modal" style={{ textAlign: 'center', maxWidth: 480 }}>
        <div style={{ fontSize: '3rem', marginBottom: 16 }}>{current.icon}</div>
        <h2 style={{ marginBottom: 12 }}>{current.title}</h2>
        <p style={{ color: 'var(--text-secondary)', marginBottom: 24, lineHeight: 1.7 }}>
          {current.text}
        </p>

        {/* Індикатор кроків */}
        <div style={{ display: 'flex', justifyContent: 'center', gap: 8, marginBottom: 24 }}>
          {STEPS.map((_, i) => (
            <div
              key={i}
              style={{
                width: 10, height: 10, borderRadius: '50%',
                background: i === step ? '#1a237e' : '#e0e0e0',
                transition: 'background 0.3s',
              }}
            />
          ))}
        </div>

        <div style={{ display: 'flex', justifyContent: 'center', gap: 12 }}>
          {step > 0 && (
            <button className="btn btn-secondary" onClick={() => setStep(step - 1)}>
              Назад
            </button>
          )}
          {isLast ? (
            <button className="btn btn-primary" onClick={onComplete}>
              Почати роботу
            </button>
          ) : (
            <button className="btn btn-primary" onClick={() => setStep(step + 1)}>
              Далі
            </button>
          )}
          {!isLast && (
            <button
              className="btn btn-secondary"
              onClick={onComplete}
              style={{ fontSize: '0.82rem' }}
            >
              Пропустити
            </button>
          )}
        </div>
      </div>
    </div>
  );
}

export default Onboarding;
